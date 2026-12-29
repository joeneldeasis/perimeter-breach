import { Room, type Client } from "@colyseus/core";
import { applyDamage, createCombatant } from "../../../src/shared/combat/index.js";
import { resolveCharacterHit } from "../../../src/shared/combat/resolveShot.js";
import type { CombatantState } from "../../../src/shared/combat/types.js";
import { COUNTDOWN_SECONDS } from "../../../src/shared/match/index.js";
import {
  MAX_INPUT_LEAD_TICKS,
  NET_TICK_DT,
  NET_TICK_RATE,
} from "../../../src/shared/net/config.js";
import { moveIntentFromFrame, sanitizeInputFrame } from "../../../src/shared/net/input.js";
import { PoseHistory } from "../../../src/shared/net/poseHistory.js";
import { PhysicsWorld } from "../../../src/engine/physics/PhysicsWorld.js";
import { length2 } from "../../../src/shared/math.js";
import type { PlayerSnapshotWire } from "../../../src/shared/net/wire.js";
import { GameState } from "../schema/BreachlineState.js";
import { createMoveAuthority, eyeHeight, tickMoveAuthority } from "../sim/moveAuthority.js";
import { loadWeaponCatalog } from "../sim/loadWeapons.js";
import { ServerWeaponAuthority } from "../sim/ServerWeaponAuthority.js";
import { TacticalEquipmentSystem } from "../../../src/engine/equipment/TacticalEquipmentSystem.js";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { ThrowRequest } from "../../../src/shared/equipment/index.js";

interface RoomOptions {
  roomName?: string;
  mapId?: string;
  kind?: "ffa" | "tdm";
  durationSeconds?: number;
  killLimit?: number;
  weaponIds?: string[];
  maxPlayers?: number;
}

interface ConnectedPlayer {
  wire: PlayerSnapshotWire;
  combatant: CombatantState;
  move: ReturnType<typeof createMoveAuthority>;
  weapons: ServerWeaponAuthority;
  history: PoseHistory;
  inputQueue: Array<ReturnType<typeof sanitizeInputFrame> & object>;
  rttMs: number;
  name: string;
}

export class DeathmatchRoom extends Room {
  maxClients = 16;
  private physics: PhysicsWorld | null = null;
  private catalog = loadWeaponCatalog();
  private players = new Map<string, ConnectedPlayer>();
  private weaponIds = ["kestrel", "needle"];
  private durationSeconds = 180;
  private killLimit = 30;
  private simAccumulator = 0;
  private serverElapsed = 0;
  private countdownLeft = COUNTDOWN_SECONDS;
  private timeLeft = 0;
  private kills = new Map<string, number>();
  private deaths = new Map<string, number>();
  private readonly tactical = new TacticalEquipmentSystem();

  async onCreate(options: RoomOptions = {}) {
    this.setState(new GameState());
    this.weaponIds = options.weaponIds ?? this.weaponIds;
    this.durationSeconds = options.durationSeconds ?? this.durationSeconds;
    this.killLimit = options.killLimit ?? this.killLimit;
    this.maxClients = options.maxPlayers ?? this.maxClients;
    this.state.mapId = options.mapId ?? "relay";
    this.state.kind = options.kind ?? "tdm";
    this.state.killLimit = this.killLimit;
    this.state.phase = "countdown";
    this.state.countdown = this.countdownLeft;
    this.timeLeft = this.durationSeconds;

    this.physics = await PhysicsWorld.create();
    const equipmentRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const tacticalCatalog = JSON.parse(
      readFileSync(join(equipmentRoot, "public/equipment/tactical.json"), "utf8"),
    );
    this.tactical.loadCatalog(tacticalCatalog);
    this.tactical.setAuthoritative(true);
    this.setSimulationInterval((dt) => this.tickSimulation(dt / 1000), 1000 / NET_TICK_RATE);

    this.onMessage("input", (client, payload: unknown) => {
      const frame = sanitizeInputFrame((payload as { frame?: Partial<import("../../../src/shared/net/input.js").PlayerInputFrame> })?.frame ?? {});
      if (!frame) {
        return;
      }
      const player = this.players.get(client.sessionId);
      if (!player) {
        return;
      }
      const lead = frame.seq - player.wire.lastProcessedSeq;
      if (lead > MAX_INPUT_LEAD_TICKS + 32) {
        return;
      }
      player.inputQueue.push(frame);
      if (typeof (payload as { clientTimeMs?: number }).clientTimeMs === "number") {
        const now = Date.now();
        player.rttMs = Math.max(0, now - (payload as { clientTimeMs: number }).clientTimeMs);
      }
    });

    this.onMessage("tactical_throw", (client, payload: ThrowRequest) => {
      if (!payload || payload.ownerId !== client.sessionId) {
        return;
      }
      const combatants = [...this.players.values()].map((player) => player.combatant);
      this.tactical.applyServerThrow(payload, combatants);
      for (const player of this.players.values()) {
        if (player.combatant.id === payload.ownerId) {
          continue;
        }
        player.wire.health = player.combatant.health;
        player.wire.alive = player.combatant.alive;
      }
    });

    this.setMetadata({
      roomName: options.roomName ?? "default",
      mapId: this.state.mapId,
      kind: this.state.kind,
      weaponIds: this.weaponIds,
    });
  }

  onJoin(client: Client, options: { name?: string }): void {
    const team = this.state.kind === "tdm" && this.players.size % 2 === 1 ? "defend" : "attack";
    const spawn = { x: (this.players.size % 4) * 2 - 3, y: 0, z: 10 + (this.players.size % 3) * 2 };
    const wire: PlayerSnapshotWire = {
      sessionId: client.sessionId,
      name: options.name?.slice(0, 24) || `Operator-${this.players.size + 1}`,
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
      name: wire.name,
      team,
      pose: { position: spawn, yaw: Math.PI, stance: "stand" },
    });
    const move = createMoveAuthority(spawn, Math.PI);
    const weapons = new ServerWeaponAuthority(this.catalog, this.weaponIds);
    weapons.onShot((shot) => this.resolveAuthoritativeShot(client.sessionId, shot));

    const player: ConnectedPlayer = {
      wire,
      combatant,
      move,
      weapons,
      history: new PoseHistory(),
      inputQueue: [],
      rttMs: 0,
      name: wire.name,
    };
    this.players.set(client.sessionId, player);
    this.kills.set(client.sessionId, 0);
    this.deaths.set(client.sessionId, 0);
    this.syncWeaponHud(player);

    if (this.clients.length >= 2 && this.state.phase === "countdown") {
      this.countdownLeft = COUNTDOWN_SECONDS;
      this.state.countdown = this.countdownLeft;
    }
    setImmediate(() => {
      client.send("welcome", {
        sessionId: client.sessionId,
        tickRate: NET_TICK_RATE,
        serverTimeMs: Date.now(),
      });
      this.broadcastPlayerSnapshots();
    });
  }

  async onLeave(client: Client, consented: boolean): Promise<void> {
    if (!consented) {
      try {
        await this.allowReconnection(client, 30);
        return;
      } catch {
        // fall through to removal
      }
    }
    this.players.delete(client.sessionId);
    this.broadcastPlayerSnapshots();
  }

  onDispose(): void {
    this.physics?.dispose();
  }

  private tickSimulation(dt: number): void {
    if (!this.physics) {
      return;
    }
    this.serverElapsed += dt;
    this.simAccumulator += dt;

    if (this.state.phase === "countdown") {
      this.countdownLeft -= dt;
      this.state.countdown = Math.max(0, this.countdownLeft);
      if (this.countdownLeft <= 0) {
        this.state.phase = "live";
        this.timeLeft = this.durationSeconds;
        this.state.timeLeft = this.timeLeft;
      }
      this.physics.step();
      this.broadcastPlayerSnapshots();
      return;
    }

    if (this.state.phase === "live") {
      this.timeLeft -= dt;
      this.state.timeLeft = Math.max(0, this.timeLeft);
      if (this.timeLeft <= 0) {
        this.state.phase = "ended";
      }
    }

    for (const player of this.players.values()) {
      this.simulatePlayer(player, dt);
    }
    const combatants = [...this.players.values()].map((player) => player.combatant);
    this.tactical.tick(
      dt,
      this.physics,
      "server",
      { x: 0, y: 0, z: 0 },
      0,
      0,
      { select: null, throwPressed: false },
      combatants,
    );
    for (const player of this.players.values()) {
      player.wire.health = player.combatant.health;
      player.wire.alive = player.combatant.alive;
    }
    this.physics.step();
    this.broadcastPlayerSnapshots();
    this.broadcast("world_effects", { effects: this.tactical.worldEffectList() });
    this.broadcast("tactical_projectiles", { list: this.tactical.projectilePositions() });
  }

  private broadcastPlayerSnapshots(): void {
    const players = [...this.players.values()].map((player) => {
      player.wire.kills = this.kills.get(player.wire.sessionId) ?? 0;
      player.wire.deaths = this.deaths.get(player.wire.sessionId) ?? 0;
      player.wire.rttMs = player.rttMs;
      return { ...player.wire };
    });
    this.broadcast("players", { players });
  }

  private simulatePlayer(player: ConnectedPlayer, dt: number): void {
    if (!this.physics || this.state.phase !== "live" || !player.combatant.alive) {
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
    const speedScale = player.weapons.movementMultiplier();
    tickMoveAuthority(player.move, intent, frame.yaw, frame.pitch, dt, speedScale);

    const stance = player.move.move.stance;
    const speed = length2(player.move.move.velocity.x, player.move.move.velocity.z);
    const snapshot = {
      position: player.move.position,
      velocity: player.move.move.velocity,
      yaw: frame.yaw,
      pitch: frame.pitch,
      grounded: player.move.move.grounded,
      stance,
      eyeHeight: eyeHeight(stance),
      speed,
      bobX: 0,
      bobY: 0,
      footsteps: 0,
    };
    const eye = {
      x: player.move.position.x,
      y: player.move.position.y + snapshot.eyeHeight,
      z: player.move.position.z,
    };

    player.weapons.tick(dt, frame, snapshot, eye, this.physics, undefined, frame.walk);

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
    player.combatant.pose.stance = stance;

    const now = this.serverElapsed;
    player.history.record(now, player.move.position, frame.yaw);
    this.syncWeaponHud(player);
    player.wire.health = player.combatant.health;
    player.wire.alive = player.combatant.alive;
  }

  private syncWeaponHud(player: ConnectedPlayer): void {
    const hud = player.weapons.hud();
    if (!hud) {
      return;
    }
    player.wire.weaponId = hud.id;
    player.wire.magazine = hud.magazine;
    player.wire.reserve = hud.reserve;
  }

  private resolveAuthoritativeShot(
    shooterSessionId: string,
    shot: import("../../../src/engine/weapons/WeaponSystem.js").ShotEvent,
  ): void {
    const shooter = this.players.get(shooterSessionId);
    if (!shooter || !shooter.combatant.alive) {
      return;
    }
    const definition = this.catalog.get(shot.weaponId);
    if (!definition) {
      return;
    }

    const lagSeconds = Math.min(0.2, shooter.rttMs / 1000 / 2);
    const rewindTime = this.serverElapsed - lagSeconds;
    const victims: CombatantState[] = [];
    for (const other of this.players.values()) {
      if (other.combatant.id === shooterSessionId || !other.combatant.alive) {
        continue;
      }
      const rewound = other.history.boundedRewind(rewindTime, this.serverElapsed);
      const pose = rewound
        ? { position: rewound.position, yaw: rewound.yaw, stance: other.combatant.pose.stance }
        : other.combatant.pose;
      victims.push({
        ...other.combatant,
        pose,
      });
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
      friendlyFire: this.state.kind === "ffa",
    });
    victimPlayer.combatant = result.victim;
    victimPlayer.wire.health = result.victim.health;
    victimPlayer.wire.alive = result.victim.alive;

    if (result.event.killed) {
      const k = (this.kills.get(shooterSessionId) ?? 0) + 1;
      this.kills.set(shooterSessionId, k);
      const d = (this.deaths.get(hit.combatantId) ?? 0) + 1;
      this.deaths.set(hit.combatantId, d);
      this.broadcast("kill", {
        attackerId: shooterSessionId,
        victimId: hit.combatantId,
        weaponId: shot.weaponId,
        headshot: result.event.headshot,
      });
      if (k >= this.killLimit) {
        this.state.phase = "ended";
      }
      victimPlayer.combatant = createCombatant({
        id: hit.combatantId,
        name: victimPlayer.name,
        team: victimPlayer.combatant.team,
        pose: {
          position: { ...victimPlayer.move.position },
          yaw: victimPlayer.wire.yaw,
          stance: "stand",
        },
      });
      victimPlayer.wire.health = victimPlayer.combatant.health;
      victimPlayer.wire.alive = true;
    }
  }
}