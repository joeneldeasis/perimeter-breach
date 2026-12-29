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
import { moveIntentFromFrame, sanitizeInputFrame } from "../../../src/shared/net/input.js";
import {
  createPlayerInventory,
  type EquipmentId,
} from "../../../src/shared/round/competitive.js";
import { defaultOwnedWeapons } from "../../../src/shared/round/economy.js";
import { PhysicsWorld } from "../../../src/engine/physics/PhysicsWorld.js";
import { length2 } from "../../../src/shared/math.js";
import type { PlayerSnapshotWire } from "../../../src/shared/net/wire.js";
import { GameState } from "../schema/BreachlineState.js";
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

interface RoomOptions extends Partial<RoundConfig> {
  roomName?: string;
  maxPlayers?: number;
  preferredTeam?: RoundConfig["preferredTeam"];
}

interface ConnectedPlayer {
  wire: PlayerSnapshotWire;
  combatant: CombatantState;
  move: ReturnType<typeof createMoveAuthority>;
  weapons: ServerWeaponAuthority;
  inputQueue: Array<ReturnType<typeof sanitizeInputFrame> & object>;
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

  async onCreate(options: RoomOptions = {}) {
    this.roundConfig = sanitizeRoundConfig(options);
    this.weaponIds = this.roundConfig.weaponIds;
    this.maxClients = options.maxPlayers ?? 10;
    const shop = loadShopCatalog();
    const sites = loadRoundSites(this.roundConfig.mapId);
    this.sim = createCompetitiveRoundSim(this.roundConfig, sites, shop);

    this.setState(new GameState());
    this.state.mapId = this.roundConfig.mapId;
    this.state.kind = "tdm";
    this.state.phase = "countdown";
    this.state.killLimit = this.roundConfig.roundsToWin;

    this.physics = await PhysicsWorld.create();
    const equipmentRoot = join(dirname(fileURLToPath(import.meta.url)), "../../..");
    const tacticalCatalog = JSON.parse(
      readFileSync(join(equipmentRoot, "public/equipment/tactical.json"), "utf8"),
    );
    this.tactical.loadCatalog(tacticalCatalog);
    this.tactical.setAuthoritative(true);
    this.setSimulationInterval((dt) => this.tickSimulation(dt / 1000), 1000 / NET_TICK_RATE);

    this.onMessage("input", (client, payload: unknown) => {
      const frame = sanitizeInputFrame(
        (payload as { frame?: Partial<import("../../../src/shared/net/input.js").PlayerInputFrame> })?.frame ??
          {},
      );
      if (!frame || !this.sim) {
        return;
      }
      const player = this.players.get(client.sessionId);
      if (!player) {
        return;
      }
      this.sim.localInteract.set(client.sessionId, frame.interact);
      const lead = frame.seq - player.wire.lastProcessedSeq;
      if (lead > MAX_INPUT_LEAD_TICKS + 32) {
        return;
      }
      player.inputQueue.push(frame);
      if (typeof (payload as { clientTimeMs?: number }).clientTimeMs === "number") {
        player.rttMs = Math.max(0, Date.now() - (payload as { clientTimeMs: number }).clientTimeMs);
      }
    });

    this.onMessage("buy", (client, payload: { weaponId?: string; equipmentId?: EquipmentId }) => {
      if (!this.sim) {
        return;
      }
      if (payload.weaponId) {
        simPurchaseWeapon(this.sim, client.sessionId, payload.weaponId);
      }
      if (payload.equipmentId) {
        simPurchaseEquipment(this.sim, client.sessionId, payload.equipmentId);
      }
      this.broadcastRoundState();
    });

    this.onMessage("tactical_throw", (client, payload: ThrowRequest) => {
      if (!payload || payload.ownerId !== client.sessionId) {
        return;
      }
      const combatants = [...this.players.values()].map((player) => player.combatant);
      this.tactical.applyServerThrow(payload, combatants);
      for (const player of this.players.values()) {
        player.wire.health = player.combatant.health;
        player.wire.alive = player.combatant.alive;
      }
    });

    this.onMessage("switch_team", (client) => {
      if (!this.sim) {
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
      roomName: options.roomName ?? "competitive",
      mapId: this.roundConfig.mapId,
      mode: "competitive",
    });

    simStartMatch(this.sim);
    this.syncSchemaPhase();
  }

  onJoin(client: Client, options: { name?: string; preferredTeam?: RoomOptions["preferredTeam"] }): void {
    if (!this.sim) {
      return;
    }
    const attackCount = [...this.sim.teams.values()].filter((team) => team === "attack").length;
    const defendCount = [...this.sim.teams.values()].filter((team) => team === "defend").length;
    let team: "attack" | "defend" =
      options.preferredTeam === "attack" || options.preferredTeam === "defend"
        ? options.preferredTeam
        : attackCount <= defendCount
          ? "attack"
          : "defend";
    const spawn = { x: (this.players.size % 4) * 2 - 3, y: 0, z: 8 + (this.players.size % 3) * 2 };
    const name = options.name?.slice(0, 24) || `Operator-${this.players.size + 1}`;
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
      name,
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
      name,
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

  onLeave(client: Client): void {
    this.players.delete(client.sessionId);
    this.sim?.teams.delete(client.sessionId);
    this.broadcastSnapshots();
    this.broadcastRoundState();
  }

  private tickSimulation(dt: number): void {
    if (!this.physics || !this.sim) {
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
    tickMoveAuthority(player.move, intent, frame.yaw, frame.pitch, dt, player.weapons.movementMultiplier());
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
    this.broadcast("players", { players });
  }

  private broadcastRoundState(): void {
    if (!this.sim) {
      return;
    }
    const hudByPlayer: Record<string, ReturnType<typeof simHud>> = {};
    for (const id of this.sim.teams.keys()) {
      hudByPlayer[id] = simHud(this.sim, id, {
        spectator: this.sim.phase === "live" && !(this.players.get(id)?.combatant.alive ?? false),
      });
    }
    this.broadcast("round", {
      phase: this.sim.phase,
      charge: this.sim.charge,
      attackRounds: this.sim.attackRounds,
      defendRounds: this.sim.defendRounds,
      roundNumber: this.sim.roundNumber,
      hudByPlayer,
    });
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
