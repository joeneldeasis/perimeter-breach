import type { Client, Room } from "@colyseus/core";
import type { LobbyConfigWire, LobbyPlayerWire, LobbyTeamPreference, LobbyWireState } from "../../../src/shared/lobby/types.js";
import { sanitizeDisplayName, sanitizeGuestId, sanitizePassword } from "../../../src/shared/lobby/validation.js";
import { generateInviteCode, hashPassword, verifyPassword } from "./password.js";
import { registerInvite } from "./inviteRegistry.js";
import { ClientRateLimiter } from "./rateLimit.js";

export interface LobbyHostOptions {
  roomName: string;
  mapId: string;
  kind: "ffa" | "tdm";
  maxPlayers: number;
  visibility: "public" | "private";
  password?: string;
  roomType: "deathmatch" | "competitive";
  durationSeconds: number;
  killLimit: number;
  startInLobby?: boolean;
}

interface LobbyMember {
  sessionId: string;
  name: string;
  guestId: string;
  ready: boolean;
  team: LobbyTeamPreference;
  pingMs: number;
}

export class RoomLobbyHost {
  private readonly members = new Map<string, LobbyMember>();
  private hostId: string | null = null;
  private readonly passwordHash: string | null;
  private readonly inviteCode: string;
  private readonly rate = new ClientRateLimiter(45, 30);
  private inLobby: boolean;

  constructor(
    private readonly room: Room,
    private readonly options: LobbyHostOptions,
    private readonly onStart: () => void,
    private readonly syncMetadata: (patch: Record<string, unknown>) => void,
  ) {
    this.passwordHash = options.password ? hashPassword(options.password) : null;
    this.inviteCode = generateInviteCode();
    this.inLobby = options.startInLobby !== false;
    registerInvite(this.inviteCode, {
      roomId: room.roomId,
      roomName: options.roomName,
      roomType: options.roomType,
    });
    this.syncMetadata({
      roomName: options.roomName,
      mapId: options.mapId,
      kind: options.kind,
      visibility: options.visibility,
      passwordProtected: Boolean(this.passwordHash),
      roomType: options.roomType,
      inviteCode: this.inviteCode,
      clients: 0,
      maxClients: options.maxPlayers,
    });
    this.bindMessages();
  }

  get lobbyActive(): boolean {
    return this.inLobby;
  }

  assertJoin(client: Client, joinOptions: Record<string, unknown>): void {
    const password = sanitizePassword(joinOptions.password);
    if (!verifyPassword(password ?? "", this.passwordHash)) {
      throw new Error("Invalid room password.");
    }
    const guestId = sanitizeGuestId(joinOptions.guestId);
    if (!guestId) {
      throw new Error("Invalid guest session.");
    }
    const displayName = sanitizeDisplayName(joinOptions.displayName, `Operator-${this.members.size + 1}`);
    if (this.members.has(client.sessionId)) {
      return;
    }
    if (!this.hostId) {
      this.hostId = client.sessionId;
    }
    const preferred =
      joinOptions.preferredTeam === "attack" || joinOptions.preferredTeam === "defend"
        ? joinOptions.preferredTeam
        : "any";
    this.members.set(client.sessionId, {
      sessionId: client.sessionId,
      name: displayName,
      guestId,
      ready: false,
      team: preferred,
      pingMs: 0,
    });
    this.pushMetadata();
    this.broadcast();
  }

  leave(sessionId: string): void {
    this.members.delete(sessionId);
    this.rate.remove(sessionId);
    if (this.hostId === sessionId) {
      this.hostId = this.members.keys().next().value ?? null;
    }
    this.pushMetadata();
    this.broadcast();
  }

  updatePing(sessionId: string, pingMs: number): void {
    const member = this.members.get(sessionId);
    if (!member) {
      return;
    }
    member.pingMs = pingMs;
  }

  wireState(): LobbyWireState {
    const players: LobbyPlayerWire[] = [...this.members.values()].map((member) => ({
      ...member,
      host: member.sessionId === this.hostId,
    }));
    const config: LobbyConfigWire = {
      mapId: this.options.mapId,
      kind: this.options.kind,
      maxPlayers: this.options.maxPlayers,
      visibility: this.options.visibility,
      passwordProtected: Boolean(this.passwordHash),
      roomType: this.options.roomType,
      durationSeconds: this.options.durationSeconds,
      killLimit: this.options.killLimit,
    };
    const readyCount = players.filter((player) => player.ready).length;
    const canStart =
      Boolean(this.hostId) &&
      readyCount >= Math.min(2, players.length) &&
      players.length >= 1 &&
      (players.length === 1 || readyCount === players.length);
    return {
      phase: this.inLobby ? "lobby" : "countdown",
      players,
      config,
      hostId: this.hostId ?? "",
      canStart,
      inviteCode: this.inLobby ? this.inviteCode : null,
    };
  }

  preferredTeam(sessionId: string): LobbyTeamPreference {
    return this.members.get(sessionId)?.team ?? "any";
  }

  private bindMessages(): void {
    this.room.onMessage("lobby:ready", (client, payload: { ready?: boolean }) => {
      if (!this.guard(client)) {
        return;
      }
      const member = this.members.get(client.sessionId);
      if (!member) {
        return;
      }
      member.ready = Boolean(payload?.ready);
      this.broadcast();
    });

    this.room.onMessage("lobby:team", (client, payload: { team?: LobbyTeamPreference }) => {
      if (!this.guard(client)) {
        return;
      }
      const member = this.members.get(client.sessionId);
      if (!member) {
        return;
      }
      if (payload.team === "attack" || payload.team === "defend" || payload.team === "any") {
        member.team = payload.team;
        this.broadcast();
      }
    });

    this.room.onMessage("lobby:config", (client, payload: Partial<LobbyHostOptions>) => {
      if (!this.guard(client) || client.sessionId !== this.hostId || !this.inLobby) {
        return;
      }
      if (typeof payload.mapId === "string") {
        this.options.mapId = payload.mapId.slice(0, 24);
      }
      if (payload.kind === "ffa" || payload.kind === "tdm") {
        this.options.kind = payload.kind;
      }
      if (typeof payload.maxPlayers === "number") {
        this.options.maxPlayers = Math.min(16, Math.max(2, Math.floor(payload.maxPlayers)));
        this.room.maxClients = this.options.maxPlayers;
      }
      if (typeof payload.durationSeconds === "number") {
        this.options.durationSeconds = Math.min(900, Math.max(60, Math.floor(payload.durationSeconds)));
      }
      if (typeof payload.killLimit === "number") {
        this.options.killLimit = Math.min(100, Math.max(5, Math.floor(payload.killLimit)));
      }
      this.pushMetadata();
      this.broadcast();
    });

    this.room.onMessage("lobby:start", (client) => {
      if (!this.guard(client) || client.sessionId !== this.hostId || !this.inLobby) {
        return;
      }
      const state = this.wireState();
      if (!state.canStart) {
        return;
      }
      this.inLobby = false;
      this.broadcast();
      this.onStart();
    });

    this.room.onMessage("lobby:ping", (client, payload: { rttMs?: number }) => {
      if (!this.guard(client)) {
        return;
      }
      const rtt = payload?.rttMs;
      if (typeof rtt === "number" && Number.isFinite(rtt)) {
        this.updatePing(client.sessionId, Math.max(0, Math.min(2000, Math.floor(rtt))));
        this.broadcast();
      }
    });

    this.room.onMessage("lobby:kick", (client, payload: { targetId?: string }) => {
      if (!this.guard(client) || client.sessionId !== this.hostId) {
        return;
      }
      const targetId = payload?.targetId;
      if (!targetId || targetId === client.sessionId) {
        return;
      }
      const target = this.room.clients.find((entry) => entry.sessionId === targetId);
      if (target) {
        target.leave(4000);
      }
    });
  }

  private guard(client: Client): boolean {
    if (!this.inLobby) {
      return false;
    }
    return this.rate.allow(client.sessionId, 1);
  }

  private broadcast(): void {
    this.room.broadcast("lobby", this.wireState());
  }

  private pushMetadata(): void {
    this.syncMetadata({
      clients: this.members.size,
      mapId: this.options.mapId,
      kind: this.options.kind,
      maxClients: this.options.maxPlayers,
    });
  }
}