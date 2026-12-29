import { Client, type Room } from "colyseus.js";
import { GameState } from "../../shared/colyseus/GameState";
import type { OnlineMatchConfig } from "../../shared/net/config";
import { DEFAULT_COLYSEUS_URL } from "../../shared/net/defaultColyseusUrl";
import type { PlayerInputFrame } from "../../shared/net/input";
import { RemoteInterpolationBuffer } from "../../shared/net/interpolation";
import {
  reconcilePose,
  shouldReconcile,
  type AuthoritativePose,
  type PredictedPose,
} from "../../shared/net/reconciliation";
import type { PlayerSnapshotMessage, PlayerSnapshotWire } from "../../shared/net/wire";
import type { ActiveWorldEffect, ThrowRequest } from "../../shared/equipment";
import type { TacticalIntent } from "../equipment/TacticalEquipmentSystem";
import type { LobbyTeamPreference, LobbyWireState } from "../../shared/lobby/types";

export interface NetworkDebugSim {
  latencyMs: number;
  jitterMs: number;
  dropRate: number;
}

export interface OnlineHudSync {
  pingMs: number;
  lastAckSeq: number;
  sessionId: string | null;
  connected: boolean;
}

export interface ServerKillWire {
  attackerId: string;
  victimId: string;
  weaponId: string;
  headshot: boolean;
  attackerName: string;
  victimName: string;
}

export class OnlineSession {
  private client: Client | null = null;
  private room: Room<GameState> | null = null;
  private seq = 0;
  private localSessionId: string | null = null;
  private readonly remoteBuffers = new Map<string, RemoteInterpolationBuffer>();
  private readonly playerWire = new Map<string, PlayerSnapshotWire>();
  private pingMs = 0;
  private debug: NetworkDebugSim = { latencyMs: 0, jitterMs: 0, dropRate: 0 };
  private savedServerUrl = "";
  private savedConfig: OnlineMatchConfig | null = null;
  private reconnectionToken: string | null = null;
  private readonly pendingInputTimers = new Set<number>();
  private killHandlers = new Set<(event: ServerKillWire) => void>();
  private disconnectHandlers = new Set<() => void>();
  private worldEffectHandlers = new Set<(effects: ActiveWorldEffect[]) => void>();
  private projectileHandlers = new Set<(list: Array<{ id: number; x: number; y: number; z: number }>) => void>();
  private lobbyState: LobbyWireState | null = null;
  private lobbyHandlers = new Set<(state: LobbyWireState) => void>();
  private lobbyPingTimer: number | null = null;
  private bytesSent = 0;

  readonly mode = "online" as const;

  get connected(): boolean {
    return this.room !== null && this.room.connection.isOpen;
  }

  setDebugSim(sim: Partial<NetworkDebugSim>): void {
    this.debug = { ...this.debug, ...sim };
  }

  networkBytesSent(): number {
    return this.bytesSent;
  }

  consumeNetworkBytesSent(): number {
    const value = this.bytesSent;
    this.bytesSent = 0;
    return value;
  }

  hudSync(): OnlineHudSync {
    return {
      pingMs: this.pingMs,
      lastAckSeq: this.localWire()?.lastProcessedSeq ?? 0,
      sessionId: this.localSessionId,
      connected: this.connected,
    };
  }

  onServerKill(handler: (event: ServerKillWire) => void): () => void {
    this.killHandlers.add(handler);
    return () => this.killHandlers.delete(handler);
  }

  onWorldEffects(handler: (effects: ActiveWorldEffect[]) => void): () => void {
    this.worldEffectHandlers.add(handler);
    return () => this.worldEffectHandlers.delete(handler);
  }

  onTacticalProjectiles(
    handler: (list: Array<{ id: number; x: number; y: number; z: number }>) => void,
  ): () => void {
    this.projectileHandlers.add(handler);
    return () => this.projectileHandlers.delete(handler);
  }

  sendTacticalIntent(intent: TacticalIntent): void {
    if (!this.room) {
      return;
    }
    this.room.send("tactical", intent);
  }

  sendTacticalThrow(request: ThrowRequest): void {
    if (!this.room) {
      return;
    }
    this.room.send("tactical_throw", request);
  }

  onDisconnect(handler: () => void): () => void {
    this.disconnectHandlers.add(handler);
    return () => this.disconnectHandlers.delete(handler);
  }

  onLobby(handler: (state: LobbyWireState) => void): () => void {
    this.lobbyHandlers.add(handler);
    return () => this.lobbyHandlers.delete(handler);
  }

  lobbyWire(): LobbyWireState | null {
    return this.lobbyState;
  }

  sendLobbyReady(ready: boolean): void {
    this.room?.send("lobby:ready", { ready });
  }

  sendLobbyTeam(team: LobbyTeamPreference): void {
    this.room?.send("lobby:team", { team });
  }

  sendLobbyConfig(patch: Partial<LobbyWireState["config"]>): void {
    this.room?.send("lobby:config", patch);
  }

  sendLobbyStart(): void {
    this.room?.send("lobby:start", {});
  }

  sendLobbyKick(targetId: string): void {
    this.room?.send("lobby:kick", { targetId });
  }

  matchHud(): {
    phase: string;
    countdown: number;
    timeLeft: number;
    killLimit: number;
    kind: "ffa" | "tdm";
  } | null {
    const state = this.room?.state;
    if (!state) {
      return null;
    }
    const kind = state.kind === "ffa" ? "ffa" : "tdm";
    return {
      phase: state.phase,
      countdown: state.countdown,
      timeLeft: state.timeLeft,
      killLimit: state.killLimit,
      kind,
    };
  }

  private attachRoomHandlers(): void {
    if (!this.room) {
      return;
    }
    this.room.onMessage("welcome", (payload: { serverTimeMs: number }) => {
      this.pingMs = Math.max(0, Date.now() - payload.serverTimeMs);
    });
    this.room.onMessage("kill", (payload: Omit<ServerKillWire, "attackerName" | "victimName">) => {
      const enriched: ServerKillWire = {
        ...payload,
        attackerName: this.playerWire.get(payload.attackerId)?.name ?? payload.attackerId,
        victimName: this.playerWire.get(payload.victimId)?.name ?? payload.victimId,
      };
      for (const handler of this.killHandlers) {
        handler(enriched);
      }
    });
    this.room.onMessage("world_effects", (payload: { effects: ActiveWorldEffect[] }) => {
      for (const handler of this.worldEffectHandlers) {
        handler(payload.effects ?? []);
      }
    });
    this.room.onMessage("tactical_projectiles", (payload: { list: Array<{ id: number; x: number; y: number; z: number }> }) => {
      for (const handler of this.projectileHandlers) {
        handler(payload.list ?? []);
      }
    });
    this.room.onMessage("lobby", (payload: LobbyWireState) => {
      this.lobbyState = payload;
      for (const handler of this.lobbyHandlers) {
        handler(payload);
      }
      if (payload.phase !== "lobby" && payload.phase !== "countdown") {
        this.stopLobbyPing();
      }
    });
    this.room.onMessage("players", (payload: PlayerSnapshotMessage) => {
      for (const player of payload.players) {
        this.playerWire.set(player.sessionId, player);
      }
      this.trackLatency();
    });
    this.room.onStateChange(() => this.trackLatency());
    this.room.onLeave((code) => {
      if (code !== 1000) {
        for (const handler of this.disconnectHandlers) {
          handler();
        }
      }
    });
  }

  async connect(serverUrl: string, config: OnlineMatchConfig): Promise<void> {
    await this.disconnect();
    this.savedServerUrl = serverUrl || DEFAULT_COLYSEUS_URL;
    this.savedConfig = config;
    this.client = new Client(this.savedServerUrl);
    const joinOptions = {
      roomName: config.roomName,
      mapId: config.mapId,
      kind: config.kind,
      durationSeconds: config.durationSeconds,
      killLimit: config.killLimit,
      weaponIds: config.weaponIds,
      maxPlayers: config.maxPlayers,
      displayName: config.displayName,
      guestId: config.guestId,
      password: config.password,
      visibility: config.visibility,
      preferredTeam: config.preferredTeam,
      name: config.displayName,
    };
    const roomType = config.roomType === "competitive" ? "competitive" : "deathmatch";
    this.room = config.createRoom
      ? await this.client.create<GameState>(roomType, joinOptions, GameState)
      : await this.client.joinOrCreate<GameState>(roomType, joinOptions, GameState);
    this.localSessionId = this.room.sessionId;
    this.reconnectionToken = this.room.reconnectionToken;
    this.lobbyState = null;
    this.attachRoomHandlers();
    this.startLobbyPing();
  }

  async tryReconnect(): Promise<boolean> {
    if (!this.client || !this.reconnectionToken) {
      return false;
    }
    try {
      this.room = await this.client.reconnect<GameState>(this.reconnectionToken, GameState);
      this.localSessionId = this.room.sessionId;
      this.reconnectionToken = this.room.reconnectionToken;
      this.attachRoomHandlers();
      return this.room.connection.isOpen;
    } catch {
      if (this.savedConfig) {
        try {
          await this.connect(this.savedServerUrl, this.savedConfig);
          return this.connected;
        } catch {
          return false;
        }
      }
      return false;
    }
  }

  async disconnect(): Promise<void> {
    this.stopLobbyPing();
    for (const id of this.pendingInputTimers) {
      window.clearTimeout(id);
    }
    this.pendingInputTimers.clear();
    this.lobbyState = null;
    this.remoteBuffers.clear();
    this.playerWire.clear();
    this.seq = 0;
    this.localSessionId = null;
    this.reconnectionToken = null;
    if (this.room) {
      await this.room.leave(true);
    }
    this.room = null;
    this.client = null;
  }

  queueInput(frame: Omit<PlayerInputFrame, "seq" | "clientTimeMs">): void {
    const full: PlayerInputFrame = {
      ...frame,
      seq: ++this.seq,
      clientTimeMs: Date.now(),
    };
    const send = (): void => {
      if (!this.room) {
        return;
      }
      const payload = JSON.stringify({ frame: full, clientTimeMs: full.clientTimeMs });
      this.bytesSent += payload.length;
      this.room.send("input", { frame: full, clientTimeMs: full.clientTimeMs });
    };
    if (this.debug.dropRate > 0 && Math.random() < this.debug.dropRate) {
      return;
    }
    const delay =
      this.debug.latencyMs +
      (this.debug.jitterMs > 0 ? (Math.random() * 2 - 1) * this.debug.jitterMs : 0);
    if (delay > 0) {
      const timerId = window.setTimeout(() => {
        this.pendingInputTimers.delete(timerId);
        send();
      }, Math.max(0, delay));
      this.pendingInputTimers.add(timerId);
    } else {
      send();
    }
  }

  localWire(): PlayerSnapshotWire | null {
    if (!this.localSessionId) {
      return null;
    }
    return this.playerWire.get(this.localSessionId) ?? null;
  }

  authoritativeLocalPose(): AuthoritativePose | null {
    const player = this.localWire();
    if (!player) {
      return null;
    }
    return {
      position: { x: player.x, y: player.y, z: player.z },
      velocity: { x: player.vx, y: player.vy, z: player.vz },
      yaw: player.yaw,
      pitch: player.pitch,
      lastProcessedSeq: player.lastProcessedSeq,
    };
  }

  reconcilePredicted(predicted: PredictedPose): PredictedPose {
    const auth = this.authoritativeLocalPose();
    if (!auth) {
      return predicted;
    }
    if (!shouldReconcile(predicted.position, auth.position)) {
      return predicted;
    }
    return reconcilePose(predicted, auth);
  }

  remotePlayerEntities(nowMs: number): Array<{
    sessionId: string;
    name: string;
    team: "attack" | "defend";
    position: { x: number; y: number; z: number };
    yaw: number;
    stance: "stand" | "crouch";
    alive: boolean;
  }> {
    const list: Array<{
      sessionId: string;
      name: string;
      team: "attack" | "defend";
      position: { x: number; y: number; z: number };
      yaw: number;
      stance: "stand" | "crouch";
      alive: boolean;
    }> = [];
    for (const player of this.playerWire.values()) {
      if (player.sessionId === this.localSessionId) {
        continue;
      }
      let buffer = this.remoteBuffers.get(player.sessionId);
      if (!buffer) {
        buffer = new RemoteInterpolationBuffer();
        this.remoteBuffers.set(player.sessionId, buffer);
      }
      buffer.push({
        timeMs: nowMs,
        position: { x: player.x, y: player.y, z: player.z },
        yaw: player.yaw,
        pitch: player.pitch,
        stance: "stand",
        alive: player.alive,
      });
      const sample = buffer.sample(nowMs);
      if (!sample) {
        continue;
      }
      list.push({
        sessionId: player.sessionId,
        name: player.name,
        team: player.team,
        position: sample.position,
        yaw: sample.yaw,
        stance: sample.stance,
        alive: sample.alive,
      });
    }
    return list;
  }

  matchPhase(): string | null {
    if (this.lobbyState?.phase === "lobby") {
      return "lobby";
    }
    return this.room?.state.phase ?? null;
  }

  private startLobbyPing(): void {
    this.stopLobbyPing();
    this.lobbyPingTimer = window.setInterval(() => {
      if (!this.room || this.lobbyState?.phase !== "lobby") {
        return;
      }
      const sent = Date.now();
      this.room.send("lobby:ping", { rttMs: this.pingMs || Math.max(1, Date.now() - sent) });
    }, 2500);
  }

  private stopLobbyPing(): void {
    if (this.lobbyPingTimer !== null) {
      window.clearInterval(this.lobbyPingTimer);
      this.lobbyPingTimer = null;
    }
  }

  scoreboardEntries(localSessionId: string | null): Array<{
    id: string;
    name: string;
    team: "attack" | "defend";
    kills: number;
    deaths: number;
  }> {
    const rows = [...this.playerWire.values()].map((player) => ({
      id: player.sessionId === localSessionId ? "local" : player.sessionId,
      name: player.name,
      team: player.team,
      kills: player.kills ?? 0,
      deaths: player.deaths ?? 0,
    }));
    return rows.sort((a, b) => b.kills - a.kills || a.deaths - b.deaths);
  }

  private trackLatency(): void {
    const local = this.localWire();
    if (local && typeof local.rttMs === "number" && local.rttMs >= 0) {
      this.pingMs = local.rttMs;
    }
  }
}