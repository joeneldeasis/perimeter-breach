import { Room, type Client } from "@colyseus/core";
import { applyDamage, createCombatant } from "../../../src/shared/combat/index.js";
import { resolveCharacterHit } from "../../../src/shared/combat/resolveShot.js";
import type { CombatantState } from "../../../src/shared/combat/types.js";
import { sanitizeRoundConfig } from "../../../src/shared/round/rules.js";
import type { RoundConfig } from "../../../src/shared/round/types.js";
import {
  createCompetitiveRoundSim,
  simHud,
  simOnCombatantDeath,
  simPrimeBotInteract,
  simPurchaseEquipment,
  simPurchaseWeapon,
  simRecordKill,
  simStartMatch,
  simSwitchTeam,
  simTick,
  type CompetitiveSimState,
  type RoundCombatant,
} from "../../../src/shared/round/sim.js";
import { MAX_INPUT_LEAD_TICKS, NET_TICK_RATE } from "../../../src/shared/net/config.js";
import { moveIntentFromFrame, type PlayerInputFrame } from "../../../src/shared/net/input.js";
import {
  parseBuyMessage,
  parseInputEnvelope,
  parseSwitchTeamMessage,
  parseTacticalThrowMessage,
  validateInputLead,
} from "../../../src/shared/net/messages.js";
import { sanitizeGuestId } from "../../../src/shared/lobby/validation.js";
import { ClientSecurityGate } from "../security/ClientSecurityGate.js";
import { admitConnection, clientIp, releaseConnection } from "../security/ConnectionPolicy.js";
import { exposePlayerList } from "../security/wireExposure.js";
import { logSecurity } from "../security/SecurityLog.js";
import {
  createPlayerInventory,
  type EquipmentId,
} from "../../../src/shared/round/competitive.js";
import { defaultOwnedWeapons } from "../../../src/shared/round/economy.js";
import { PhysicsWorld } from "../../../src/engine/physics/PhysicsWorld.js";
import { length2 } from "../../../src/shared/math.js";
import type { PlayerSnapshotWire } from "../../../src/shared/net/wire.js";
import { GameState } from "../schema/PerimeterBreachState.js";
import { createMoveAuthority, eyeHeight, tickMoveAuthority } from "../sim/moveAuthority.js";
import { loadWeaponCatalog } from "../sim/loadWeapons.js";
import { ServerWeaponAuthority } from "../sim/ServerWeaponAuthority.js";
import { loadRoundSites } from "../sim/loadRoundMap.js";
import { loadShopCatalog } from "../sim/loadShop.js";
import { TacticalEquipmentSystem } from "../../../src/engine/equipment/TacticalEquipmentSystem.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ThrowRequest } from "../../../src/shared/equipment/index.js";
import { sanitizeCreateOptions } from "../../../src/shared/lobby/validation.js";
import { RoomLobbyHost } from "../lobby/RoomLobbyHost.js";

interface RoomOptions extends Partial<RoundConfig> {
  roomName?: string;
  maxPlayers?: number;
  preferredTeam?: RoundConfig["preferredTeam"];
  displayName?: string;
  guestId?: string;
  password?: string;
  visibility?: "public" | "private";
}

interface ConnectedPlayer {
  wire: PlayerSnapshotWire;
  combatant: CombatantState;
  move: ReturnType<typeof createMoveAuthority>;
  weapons: ServerWeaponAuthority;
  inputQueue: PlayerInputFrame[];
  rttMs: number;
  name: string;
}

export class CompetitiveRoundRoom extends Room {
  maxClients = 10;
  private physics: PhysicsWorld | null = null;
  private catalog = loadWeaponCatalog();
  private players = new Map<string, ConnectedPlayer>();
  private sim: CompetitiveSimState | null = null;
  private roundConfig: RoundConfig = sanitizeRoundConfig(null);
  private weaponIds = ["kestrel", "needle"];
  private readonly tactical = new TacticalEquipmentSystem();
  private lobbyHost: RoomLobbyHost | null = null;
  private readonly security = new ClientSecurityGate();

  async onAuth(
    client: Client,
    options: RoomOptions,
    context: import("@colyseus/core").AuthContext,
  ): Promise<{ guestId: string; ip: string }> {
    const ip = clientIp(context.req ?? undefined);
    if (!admitConnection(ip, this.roomId)) {
      throw new Error("Connection denied.");
    }
    const guestId = sanitizeGuestId(options.guestId) ?? client.sessionId;
    return { guestId, ip };
  }

  async onCreate(options: RoomOptions = {}) {
    const created = sanitizeCreateOptions(
      {
        roomName: options.roomName,
        mapId: options.mapId,
        weaponIds: options.weaponIds,
        maxPlayers: options.maxPlayers,
        displayName: options.displayName,
        guestId: options.guestId,
        password: options.password,
        visibility: options.visibility,
        roomType: "competitive",
        kind: "tdm",
        killLimit: options.roundsToWin ?? 13,
        preferredTeam:
          options.preferredTeam === "attack" || options.preferredTeam === "defend"
            ? options.preferredTeam
            : "any",
      },
      "Operator",
    );
    this.roundConfig = sanitizeRoundConfig({
      ...options,
      mapId: created.mapId,
      weaponIds: created.weaponIds,
      roundsToWin: created.killLimit,
    });
    this.weaponIds = this.roundConfig.weaponIds;
    this.maxClients = created.maxPlayers;
    const shop = loadShopCatalog();
    const sites = loadRoundSites(this.roundConfig.mapId);
    this.sim = createCompetitiveRoundSim(this.roundConfig, sites, shop);

    this.setState(new GameState());
    this.state.mapId = this.roundConfig.mapId;
    this.state.kind = "tdm";
    this.state.phase = "lobby";
    this.state.killLimit = this.roundConfig.roundsToWin;

    this.lobbyHost = new RoomLobbyHost(
      this,
      {
        roomName: created.roomName,
        mapId: created.mapId,
        kind: "tdm",
        maxPlayers: created.maxPlayers,
        visibility: created.visibility,
        password: created.password,
        roomType: "competitive",
        durationSeconds: created.durationSeconds,
        killLimit: this.roundConfig.roundsToWin,
        startInLobby: true,
      },
      () => this.beginMatchFromLobby(),
      (patch) => {
        this.setMetadata({ ...(this.metadata ?? {}), ...patch });
      },
    );

    this.physics = await PhysicsWorld.create();
    const equipmentRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const tacticalCatalog = JSON.parse(
      readFileSync(join(equipmentRoot, "public/equipment/tactical.json"), "utf8"),
    );
    this.tactical.loadCatalog(tacticalCatalog);
    this.tactical.setAuthoritative(true);
    this.setSimulationInterval((dt) => this.tickSimulation(dt / 1000), 1000 / NET_TICK_RATE);

    this.onMessage("input", (client, payload: unknown) => {
      const parsed = parseInputEnvelope(payload);
      if (!parsed || !this.sim) {
        if (!parsed) {
          logSecurity({
            kind: "schema_reject",
            sessionId: client.sessionId,
            roomId: this.roomId,
            detail: "input",
          });
        }
        return;
      }
      const player = this.players.get(client.sessionId);
      if (!player) {
        return;
      }
      if (!validateInputLead(parsed.frame, player.wire.lastProcessedSeq)) {
        return;
      }
      if (
        !this.security.acceptInput(
          client.sessionId,
          parsed.frame,
          player.wire.lastProcessedSeq,
          player.inputQueue.length,
        )
      ) {
        this.maybeKick(client);
        return;
      }
      this.sim.localInteract.set(client.sessionId, parsed.frame.interact);
      player.inputQueue.push(parsed.frame);
      player.rttMs = Math.max(0, Date.now() - parsed.clientTimeMs);
    });

    this.onMessage("buy", (client, payload: unknown) => {
      if (!this.sim) {
        return;
      }
      const parsed = parseBuyMessage(payload);
      if (!parsed || !this.security.acceptBuy(client.sessionId)) {
        logSecurity({
          kind: "schema_reject",
          sessionId: client.sessionId,
          roomId: this.roomId,
          detail: "buy",
        });
        this.maybeKick(client);
        return;
      }
      if (parsed.weaponId) {
        simPurchaseWeapon(this.sim, client.sessionId, parsed.weaponId);
      }
      if (parsed.equipmentId) {
        simPurchaseEquipment(this.sim, client.sessionId, parsed.equipmentId);
      }
      this.broadcastRoundState();
    });

    this.onMessage("tactical_throw", (client, payload: unknown) => {
      const parsed = parseTacticalThrowMessage(payload, client.sessionId);
      if (!parsed || !this.security.acceptTactical(client.sessionId)) {
        logSecurity({
          kind: "schema_reject",
          sessionId: client.sessionId,
          roomId: this.roomId,
          detail: "tactical_throw",
        });
        this.maybeKick(client);
        return;
      }
      const throwReq: ThrowRequest = {
        type: parsed.type,
        origin: parsed.origin,
        direction: parsed.direction,
        ownerId: client.sessionId,
        seq: parsed.seq,
      };
      const combatants = [...this.players.values()].map((player) => player.combatant);
      this.tactical.applyServerThrow(throwReq, combatants);
      for (const player of this.players.values()) {
        player.wire.health = player.combatant.health;
        player.wire.alive = player.combatant.alive;
      }
    });

    this.onMessage("switch_team", (client, payload: unknown) => {
      if (!this.sim) {
        return;
      }
      if (!parseSwitchTeamMessage(payload)) {
        logSecurity({
          kind: "schema_reject",
          sessionId: client.sessionId,
          roomId: this.roomId,
          detail: "switch_team",
        });
        return;
      }
      const next = simSwitchTeam(this.sim, client.sessionId);
      if (next && (next === "attack" || next === "defend")) {
        const player = this.players.get(client.sessionId);
        if (player) {
          player.combatant.team = next;
          player.wire.team = next;
        }
        this.broadcastRoundState();
      }
    });

    this.setMetadata({
      roomName: created.roomName,
      mapId: this.roundConfig.mapId,
      mode: "competitive",
      visibility: created.visibility,
      passwordProtected: Boolean(created.password),
      roomType: "competitive",
      clients: 0,
      maxClients: this.maxClients,
    });
  }

  adminKick(sessionId: string): void {
    const target = this.clients.find((client) => client.sessionId === sessionId);
    if (target) {
      target.leave(4001);
    }
  }

  onJoin(client: Client, options: RoomOptions & { name?: string }): void {
    const auth = client.auth as { guestId?: string } | undefined;
    this.security.register(client, auth?.guestId ?? client.sessionId);
    if (!this.sim) {
      return;
    }
    try {
      this.lobbyHost?.assertJoin(client, {
        displayName: options.displayName ?? options.name,
        guestId: options.guestId,
        password: options.password,
        preferredTeam: options.preferredTeam,
      });
    } catch (error) {
      throw error;
    }

    if (this.lobbyHost?.lobbyActive) {
      setImmediate(() => {
        client.send("welcome", {
          sessionId: client.sessionId,
          tickRate: NET_TICK_RATE,
          serverTimeMs: Date.now(),
        });
        client.send("lobby", this.lobbyHost?.wireState());
      });
      return;
    }

    const member = this.lobbyHost
      ?.wireState()
      .players.find((player) => player.sessionId === client.sessionId);
    const name = member?.name ?? options.name ?? `Operator-${this.players.size + 1}`;
    const preferred =
      options.preferredTeam === "attack" || options.preferredTeam === "defend"
        ? options.preferredTeam
        : member?.team;
    const team = this.pickTeam(preferred);
    this.spawnCompetitivePlayer(client, name, team);
  }

  private pickTeam(preferred?: "attack" | "defend" | "any"): "attack" | "defend" {
    if (!this.sim) {
      return "attack";
    }
    const attackCount = [...this.sim.teams.values()].filter((team) => team === "attack").length;
    const defendCount = [...this.sim.teams.values()].filter((team) => team === "defend").length;
    if (preferred === "attack" || preferred === "defend") {
      return preferred;
    }
    return attackCount <= defendCount ? "attack" : "defend";
  }

  private beginMatchFromLobby(): void {
    if (!this.sim || !this.lobbyHost) {
      return;
    }
    const wire = this.lobbyHost.wireState();
    this.roundConfig = sanitizeRoundConfig({
      ...this.roundConfig,
      mapId: wire.config.mapId,
      roundsToWin: wire.config.killLimit,
    });
    this.state.mapId = this.roundConfig.mapId;
    this.state.killLimit = this.roundConfig.roundsToWin;
    simStartMatch(this.sim);
    this.syncSchemaPhase();
    for (const client of this.clients) {
      const member = wire.players.find((player) => player.sessionId === client.sessionId);
      if (!member) {
        continue;
      }
      this.spawnCompetitivePlayer(client, member.name, this.pickTeam(member.team));
    }
  }

  private spawnCompetitivePlayer(client: Client, name: string, team: "attack" | "defend"): void {
    if (!this.sim) {
      return;
    }
    const spawn = { x: (this.players.size % 4) * 2 - 3, y: 0, z: 8 + (this.players.size % 3) * 2 };
    const wire: PlayerSnapshotWire = {
      sessionId: client.sessionId,
      name,
      team,
      x: spawn.x,
      y: spawn.y,
      z: spawn.z,
      vx: 0,
      vy: 0,
      vz: 0,
      yaw: Math.PI,
      pitch: 0,
      health: 100,
      alive: true,
      weaponId: "kestrel",
      magazine: 0,
      reserve: 0,
      lastProcessedSeq: 0,
      serverTimeMs: Date.now(),
      rttMs: 0,
      kills: 0,
      deaths: 0,
    };
    const combatant = createCombatant({
      id: client.sessionId,
      name: name.slice(0, 24),
      team,
      pose: { position: spawn, yaw: Math.PI, stance: "stand" },
    });
    const move = createMoveAuthority(spawn, Math.PI);
    const weapons = new ServerWeaponAuthority(this.catalog, this.weaponIds);
    weapons.onShot((shot) => this.resolveAuthoritativeShot(client.sessionId, shot));

    this.players.set(client.sessionId, {
      wire,
      combatant,
      move,
      weapons,
      inputQueue: [],
      rttMs: 0,
      name: name.slice(0, 24),
    });

    this.sim.teams.set(client.sessionId, team);
    this.sim.money.set(client.sessionId, this.roundConfig.economy.startMoney);
    const shop = loadShopCatalog();
    this.sim.inventory.set(client.sessionId, createPlayerInventory(defaultOwnedWeapons(shop)));
    this.sim.roundKills.set(client.sessionId, 0);
    this.sim.lossStreak.set(client.sessionId, 0);
    this.sim.teamSwitchRemaining.set(client.sessionId, this.roundConfig.teamSwitchAllowance);
    this.sim.localInteract.set(client.sessionId, false);

    setImmediate(() => {
      client.send("welcome", { sessionId: client.sessionId, tickRate: NET_TICK_RATE, serverTimeMs: Date.now() });
      this.broadcastSnapshots();
      this.broadcastRoundState();
    });
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    const auth = client.auth as { ip?: string } | undefined;
    if (auth?.ip) {
      releaseConnection(auth.ip, this.roomId);
    }
    this.security.remove(client.sessionId);
    if (!consented) {
      try {
        await this.allowReconnection(client, 30);
        return;
      } catch {
        // fall through to removal
      }
    }
    this.lobbyHost?.leave(client.sessionId);
    this.players.delete(client.sessionId);
    this.sim?.teams.delete(client.sessionId);
    this.broadcastSnapshots();
    this.broadcastRoundState();
  }

  private maybeKick(client: Client): void {
    if (this.security.shouldKick(client.sessionId)) {
      client.leave(4002);
    }
  }

  private tickSimulation(dt: number): void {
    if (!this.physics || !this.sim) {
      return;
    }
    for (const client of this.clients) {
      if (this.security.sessionExpired(client.sessionId)) {
        client.leave(4003);
        continue;
      }
      this.maybeKick(client);
    }
    if (this.state.phase === "lobby") {
      this.physics.step();
      return;
    }
    const combatants = this.buildCombatants();
    if (this.sim.phase === "live") {
      simPrimeBotInteract(this.sim, combatants);
      for (const player of this.players.values()) {
        this.simulatePlayer(player, dt);
      }
      simTick(this.sim, dt, combatants);
    } else {
      simTick(this.sim, dt, combatants);
    }
    const combatantsState = [...this.players.values()].map((player) => player.combatant);
    this.tactical.tick(
      dt,
      this.physics,
      "server",
      { x: 0, y: 0, z: 0 },
      0,
      0,
      { select: null, throwPressed: false },
      combatantsState,
    );
    for (const player of this.players.values()) {
      player.wire.health = player.combatant.health;
      player.wire.alive = player.combatant.alive;
    }
    this.physics.step();
    this.syncSchemaPhase();
    this.broadcastSnapshots();
    this.broadcastRoundState();
    this.broadcast("world_effects", { effects: this.tactical.worldEffectList() });
    this.broadcast("tactical_projectiles", { list: this.tactical.projectilePositions() });
  }

  private simulatePlayer(player: ConnectedPlayer, dt: number): void {
    if (!this.physics || !this.sim || this.sim.phase !== "live" || !player.combatant.alive) {
      return;
    }
    const frame = player.inputQueue.shift();
    if (!frame) {
      return;
    }
    if (frame.seq <= player.wire.lastProcessedSeq) {
      return;
    }
    const intent = moveIntentFromFrame(frame);
    const authorizedPos = {
      x: player.wire.x,
      y: player.wire.y,
      z: player.wire.z,
    };
    tickMoveAuthority(player.move, intent, frame.yaw, frame.pitch, dt, player.weapons.movementMultiplier());
    if (!this.security.validateMovement(player.wire.sessionId, player.move.position, dt)) {
      player.move.position.x = authorizedPos.x;
      player.move.position.y = authorizedPos.y;
      player.move.position.z = authorizedPos.z;
      player.move.move.velocity.x = player.wire.vx;
      player.move.move.velocity.y = player.wire.vy;
      player.move.move.velocity.z = player.wire.vz;
    }
    const stance = player.move.move.stance;
    const snapshot = {
      position: player.move.position,
      velocity: player.move.move.velocity,
      yaw: frame.yaw,
      pitch: frame.pitch,
      grounded: player.move.move.grounded,
      stance,
      eyeHeight: eyeHeight(stance),
      speed: length2(player.move.move.velocity.x, player.move.move.velocity.z),
      bobX: 0,
      bobY: 0,
      footsteps: 0,
    };
    const eye = {
      x: player.move.position.x,
      y: player.move.position.y + snapshot.eyeHeight,
      z: player.move.position.z,
    };
    player.weapons.tick(
      dt,
      frame,
      snapshot,
      eye,
      this.physics,
      undefined,
      frame.walk,
    );
    player.wire.lastProcessedSeq = frame.seq;
    player.wire.x = player.move.position.x;
    player.wire.y = player.move.position.y;
    player.wire.z = player.move.position.z;
    player.wire.vx = player.move.move.velocity.x;
    player.wire.vy = player.move.move.velocity.y;
    player.wire.vz = player.move.move.velocity.z;
    player.wire.yaw = frame.yaw;
    player.wire.pitch = frame.pitch;
    player.wire.serverTimeMs = Date.now();
    player.combatant.pose.position = { ...player.move.position };
    player.combatant.pose.yaw = frame.yaw;
    player.wire.health = player.combatant.health;
    player.wire.alive = player.combatant.alive;
    const hud = player.weapons.hud();
    if (hud) {
      player.wire.weaponId = hud.id;
      player.wire.magazine = hud.magazine;
      player.wire.reserve = hud.reserve;
    }
  }

  private resolveAuthoritativeShot(
    shooterSessionId: string,
    shot: import("../../../src/engine/weapons/WeaponSystem.js").ShotEvent,
  ): void {
    if (!this.sim || this.sim.phase !== "live") {
      return;
    }
    const shooter = this.players.get(shooterSessionId);
    if (!shooter || !shooter.combatant.alive) {
      return;
    }
    const definition = this.catalog.get(shot.weaponId);
    if (!definition) {
      return;
    }
    const maxRps = definition.fireRateRpm / 60 + 1;
    if (!this.security.recordShot(shooterSessionId, Math.ceil(maxRps))) {
      return;
    }
    const victims: CombatantState[] = [];
    for (const other of this.players.values()) {
      if (other.combatant.id === shooterSessionId || !other.combatant.alive) {
        continue;
      }
      victims.push(other.combatant);
    }
    const hit = resolveCharacterHit(
      shot.origin,
      shot.direction,
      definition.range,
      shot.hit?.distance ?? null,
      shooterSessionId,
      victims,
    );
    if (!hit) {
      return;
    }
    const victimPlayer = this.players.get(hit.combatantId);
    if (!victimPlayer) {
      return;
    }
    const result = applyDamage({
      attacker: shooter.combatant,
      victim: victimPlayer.combatant,
      weaponId: shot.weaponId,
      profile: definition.combat,
      zone: hit.zone,
      distance: hit.distance,
      friendlyFire: false,
    });
    victimPlayer.combatant = result.victim;
    victimPlayer.wire.health = result.victim.health;
    victimPlayer.wire.alive = result.victim.alive;
    if (result.event.killed) {
      simRecordKill(this.sim, {
        attackerId: shooterSessionId,
        attackerName: shooter.name,
        victimId: hit.combatantId,
        victimName: victimPlayer.name,
        weaponId: shot.weaponId,
        headshot: result.event.headshot,
        time: 0,
      });
      simOnCombatantDeath(this.sim, hit.combatantId, victimPlayer.move.position);
    }
  }

  private buildCombatants(): RoundCombatant[] {
    return [...this.players.values()].map((player) => ({
      id: player.combatant.id,
      name: player.name,
      team: player.combatant.team,
      alive: player.combatant.alive,
      position: { ...player.move.position },
    }));
  }

  private broadcastSnapshots(): void {
    const players = [...this.players.values()].map((player) => {
      player.wire.rttMs = player.rttMs;
      return { ...player.wire };
    });
    for (const client of this.clients) {
      client.send("players", {
        players: exposePlayerList(players, client.sessionId),
      });
    }
  }

  private broadcastRoundState(): void {
    if (!this.sim) {
      return;
    }
    const base = {
      phase: this.sim.phase,
      charge: {
        ...this.sim.charge,
        carrierId: null as string | null,
      },
      attackRounds: this.sim.attackRounds,
      defendRounds: this.sim.defendRounds,
      roundNumber: this.sim.roundNumber,
    };
    for (const client of this.clients) {
      const hud = simHud(this.sim, client.sessionId, {
        spectator: this.sim.phase === "live" && !(this.players.get(client.sessionId)?.combatant.alive ?? false),
      });
      client.send("round", {
        ...base,
        charge: this.sim.charge,
        hudByPlayer: { [client.sessionId]: hud },
      });
    }
  }

  private syncSchemaPhase(): void {
    if (!this.sim) {
      return;
    }
    this.state.phase =
      this.sim.phase === "match-ended" ? "ended" : this.sim.phase === "live" ? "live" : "countdown";
    this.state.countdown = this.sim.freezeLeft;
    this.state.timeLeft = this.sim.roundTimeLeft;
  }

  onDispose(): void {
    this.physics?.dispose();
  }
}
