import {
  applyAimError,
  chooseBehavior,
  DIFFICULTY,
  inFieldOfView,
  selectTarget,
  shouldReload,
  type BotDifficulty,
} from "../../shared/ai";
import type { CombatantState } from "../../shared/combat";
import type { Vec3 } from "../../shared/math";
import type { CombatSystem } from "../combat/CombatSystem";
import { navNearestWalkable, navWorldCenter, type NavMesh } from "../maps/NavMesh";
import { disposePathfindWorker, requestNavPath } from "./PathfindWorkerBridge";
import type { MapSpawn } from "../maps/mapDocument";
import { pickSpawn, teamForBot, type MatchKind } from "../../shared/match";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import type { WeaponDefinition } from "../weapons/WeaponDefinition";
import type { BotState } from "./Bot";
import { hasLineOfSight } from "./LineOfSight";
import { CombatantSpatialIndex } from "./CombatantSpatialIndex";

export const BOT_COUNT = 10;
export const THINK_BUDGET = 3;
export const PATH_BUDGET = 1;
const MOVE_SPEED = 3.6;
const RESPAWN_SECONDS = 3.2;
const EYE = 1.55;
const REPATH_DISTANCE = 1.6;

export class AiRuntime {
  agentCount = 0;
  lastThinkCount = 0;
  losRays = 0;
  pathfinds = 0;
  private bots: BotState[] = [];
  private combat: CombatSystem | null = null;
  private physics: PhysicsWorld | null = null;
  private navmesh: NavMesh | null = null;
  private weapons = new Map<string, WeaponDefinition>();
  private difficulty: BotDifficulty = "normal";
  private thinkCursor = 0;
  private teamMemory = new Map<string, { position: Vec3; age: number }>();
  private firing = new Set<string>();
  private reloading = new Set<string>();
  private frozen = false;
  private respawnsEnabled = true;
  private pathBudget = PATH_BUDGET;
  private freeForAll = false;
  private matchKind: MatchKind = "tdm";
  private spawns: MapSpawn[] = [];
  private readonly spatial = new CombatantSpatialIndex();

  get activeCount(): number {
    return this.bots.filter((bot) => bot.alive).length;
  }

  firingIds(): Set<string> {
    return this.firing;
  }

  reloadingIds(): Set<string> {
    return this.reloading;
  }

  aimingIds(): Set<string> {
    const aiming = new Set<string>();
    for (const bot of this.bots) {
      if (bot.alive && bot.engagedId) {
        aiming.add(bot.id);
      }
    }
    return aiming;
  }

  botsSnapshot(): BotState[] {
    return this.bots.map((bot) => ({ ...bot, position: { ...bot.position } }));
  }

  start(options: {
    combat: CombatSystem;
    physics: PhysicsWorld;
    navmesh: NavMesh;
    spawns: MapSpawn[];
    weapons: WeaponDefinition[];
    difficulty: BotDifficulty;
    count?: number;
    kind?: MatchKind;
  }): void {
    this.combat = options.combat;
    this.physics = options.physics;
    this.navmesh = options.navmesh;
    this.weapons = new Map(options.weapons.map((weapon) => [weapon.id, weapon]));
    this.difficulty = options.difficulty;
    this.matchKind = options.kind ?? "tdm";
    this.freeForAll = this.matchKind === "ffa";
    this.spawns = options.spawns;
    this.bots = [];
    this.teamMemory.clear();
    this.thinkCursor = 0;
    this.frozen = false;
    const count = Math.max(0, Math.min(16, options.count ?? BOT_COUNT));
    const occupied: Array<{ x: number; z: number }> = [];

    for (let i = 0; i < count; i += 1) {
      const team = teamForBot(i, count, this.matchKind);
      const spawn = pickSpawn(options.spawns, this.matchKind, team, occupied);
      occupied.push({ x: spawn.position[0], z: spawn.position[2] });
      const offset = ((i % 5) - 2) * 0.85;
      const position = this.clampToNav({
        x: spawn.position[0] + offset,
        y: spawn.position[1],
        z: spawn.position[2] + (team === "attack" ? -0.8 : 0.8),
      });
      const weapon = options.weapons[i % Math.max(1, options.weapons.length)] ?? options.weapons[0];
      const bot: BotState = {
        id: `bot-${i + 1}`,
        name: `${team === "attack" ? "Vesper" : "Aegis"} ${i + 1}`,
        team,
        position,
        yaw: spawn.yaw,
        health: 100,
        alive: true,
        magazine: weapon?.magazineSize ?? 12,
        reserve: weapon?.reserveAmmo ?? 36,
        magazineSize: weapon?.magazineSize ?? 12,
        reloadSeconds: weapon?.reloadSeconds ?? 1.7,
        reloadTimer: 0,
        fireCooldown: 0.55 + (i % 4) * 0.12,
        reactionTimer: 0,
        engagedId: null,
        behavior: "patrol",
        targetId: null,
        lastKnown: null,
        path: [],
        pathIndex: 0,
        goal: null,
        stuckTimer: 0,
        lastPosition: { ...position },
        respawnTimer: 0,
        hurtTimer: 0,
        spawn: { ...position },
        spawnYaw: spawn.yaw,
        weaponId: weapon?.id ?? "needle",
        range: weapon?.range ?? 80,
      };
      this.bots.push(bot);
      this.combat.addCombatant({
        id: bot.id,
        name: bot.name,
        team: bot.team,
        pose: { position: bot.position, yaw: bot.yaw, stance: "stand" },
        spawnProtection: 2.5,
      });
    }
    this.agentCount = this.bots.length;
  }

  setDifficulty(difficulty: BotDifficulty): void {
    this.difficulty = difficulty;
  }

  setFrozen(frozen: boolean): void {
    this.frozen = frozen;
  }

  setRespawnsEnabled(enabled: boolean): void {
    this.respawnsEnabled = enabled;
  }

  respawnAll(): void {
    for (const bot of this.bots) {
      bot.respawnTimer = 0;
      this.respawn(bot);
    }
  }

  update(dt: number): void {
    this.lastThinkCount = 0;
    this.losRays = 0;
    this.pathfinds = 0;
    this.pathBudget = PATH_BUDGET;
    if (!this.combat || !this.physics || !this.navmesh || this.bots.length === 0) {
      return;
    }
    this.firing.clear();
    this.reloading.clear();
    for (const memory of this.teamMemory.values()) {
      memory.age += dt;
    }

    const combatants = this.combat.combatants();
    for (const bot of this.bots) {
      this.syncFromCombat(bot, combatants);
      bot.fireCooldown = Math.max(0, bot.fireCooldown - dt);
      bot.hurtTimer = Math.max(0, bot.hurtTimer - dt);
      if (bot.reactionTimer > 0) {
        bot.reactionTimer = Math.max(0, bot.reactionTimer - dt);
      }
      if (!bot.alive) {
        if (!this.frozen && this.respawnsEnabled) {
          bot.respawnTimer -= dt;
          if (bot.respawnTimer <= 0) {
            this.respawn(bot);
          }
        }
        continue;
      }
      if (bot.reloadTimer > 0) {
        bot.reloadTimer -= dt;
        this.reloading.add(bot.id);
        if (bot.reloadTimer <= 0) {
          const taken = Math.min(bot.magazineSize - bot.magazine, bot.reserve);
          bot.magazine += taken;
          bot.reserve -= taken;
        }
      }
    }

    this.spatial.rebuild(combatants);

    if (!this.frozen) {
      for (let n = 0; n < THINK_BUDGET; n += 1) {
        const bot = this.bots[this.thinkCursor % this.bots.length];
        this.thinkCursor += 1;
        if (bot?.alive) {
          this.think(bot);
          this.lastThinkCount += 1;
        }
      }
    }

    for (const bot of this.bots) {
      if (!bot.alive) {
        continue;
      }
      if (!this.frozen) {
        this.act(bot, dt, combatants);
      }
      this.combat.setCombatantPose(bot.id, bot.position, bot.yaw, "stand");
    }
  }

  dispose(): void {
    disposePathfindWorker();
    this.bots = [];
    this.agentCount = 0;
    this.lastThinkCount = 0;
    this.losRays = 0;
    this.pathfinds = 0;
    this.combat = null;
    this.physics = null;
    this.navmesh = null;
    this.firing.clear();
    this.reloading.clear();
  }

  private think(bot: BotState): void {
    if (!this.physics || !this.navmesh) {
      return;
    }
    const profile = DIFFICULTY[this.difficulty];
    const candidates = this.spatial.nearby(bot.position.x, bot.position.z, profile.viewDistance + 2);
    const visible = candidates.map((combatant) => {
      const eye = eyeOf(bot.position);
      const targetEye = eyeOf(combatant.pose.position);
      const inFov = inFieldOfView(bot.yaw, bot.position, combatant.pose.position, profile.fovDegrees);
      const los =
        combatant.alive &&
        combatant.id !== bot.id &&
        inFov &&
        (this.losRays += 1, hasLineOfSight(this.physics!, eye, targetEye, profile.viewDistance));
      return {
        id: combatant.id,
        team: combatant.team,
        alive: combatant.alive,
        position: combatant.pose.position,
        visible: los,
      };
    });

    const targetId = selectTarget(bot.id, bot.team, bot.position, visible, this.freeForAll);
    const target = visible.find((entry) => entry.id === targetId) ?? null;
    if (target?.visible) {
      if (bot.engagedId !== target.id) {
        bot.reactionTimer = profile.reactionSeconds;
        bot.engagedId = target.id;
      }
      bot.targetId = target.id;
      bot.lastKnown = { ...target.position };
      this.teamMemory.set(bot.team, { position: { ...target.position }, age: 0 });
    } else {
      bot.engagedId = null;
      if (target) {
        bot.targetId = target.id;
      }
    }

    const memory = this.teamMemory.get(bot.team);
    const allyContact = Boolean(memory && memory.age < 2.5);
    if (!bot.lastKnown && allyContact && memory) {
      bot.lastKnown = { ...memory.position };
    }

    bot.behavior = chooseBehavior({
      alive: bot.alive,
      health: bot.health,
      magazine: bot.magazine,
      reserve: bot.reserve,
      reloading: bot.reloadTimer > 0,
      hasLos: Boolean(target?.visible),
      hasTarget: Boolean(targetId),
      hasLastKnown: Boolean(bot.lastKnown),
      recentlyHurt: bot.hurtTimer > 0,
      allyContact,
    });

    if (bot.behavior === "patrol") {
      if (!bot.goal || this.pathFinished(bot)) {
        this.repath(bot, this.randomPatrolPoint());
      }
    } else if ((bot.behavior === "pursue" || bot.behavior === "engage") && bot.lastKnown) {
      this.repathIfNeeded(bot, bot.lastKnown);
    } else if (bot.behavior === "retreat") {
      this.repathIfNeeded(bot, bot.spawn);
    } else if (bot.behavior === "cover" && bot.lastKnown) {
      this.repathIfNeeded(bot, this.coverPoint(bot, bot.lastKnown));
    } else if (bot.behavior === "reload" && bot.lastKnown) {
      this.repathIfNeeded(bot, this.coverPoint(bot, bot.lastKnown));
    }
  }

  private act(bot: BotState, dt: number, combatants: CombatantState[]): void {
    if (!this.combat || !this.physics) {
      return;
    }
    const profile = DIFFICULTY[this.difficulty];
    const inCombat = bot.behavior === "engage" || bot.behavior === "cover";
    if (shouldReload(bot.magazine, bot.magazineSize, bot.reserve, inCombat) && bot.reloadTimer <= 0) {
      bot.reloadTimer = bot.reloadSeconds;
      bot.behavior = "reload";
    }

    const target = bot.targetId ? combatants.find((entry) => entry.id === bot.targetId) : null;
    if (target?.alive && (bot.behavior === "engage" || bot.behavior === "cover" || bot.behavior === "pursue")) {
      const dx = target.pose.position.x - bot.position.x;
      const dz = target.pose.position.z - bot.position.z;
      bot.yaw = Math.atan2(-dx, -dz);
    }

    if (bot.behavior === "engage") {
      this.combatMove(bot, dt);
    } else {
      this.followPath(bot, dt);
    }

    this.clampBot(bot);
    this.recoverIfStuck(bot, dt);

    if (
      bot.behavior === "engage" &&
      target?.alive &&
      bot.magazine > 0 &&
      bot.reloadTimer <= 0 &&
      bot.reactionTimer <= 0 &&
      bot.fireCooldown <= 0 &&
      bot.engagedId === target.id
    ) {
      const origin = eyeOf(bot.position);
      const aim = eyeOf(target.pose.position);
      this.losRays += 1;
      if (!hasLineOfSight(this.physics, origin, aim, Math.min(profile.viewDistance, bot.range))) {
        return;
      }
      const dx = aim.x - origin.x;
      const dy = aim.y - origin.y;
      const dz = aim.z - origin.z;
      const length = Math.hypot(dx, dy, dz) || 1;
      const direction = applyAimError({ x: dx / length, y: dy / length, z: dz / length }, profile.aimError);
      this.combat.fireAs(bot.id, origin, direction, bot.weaponId, this.physics);
      bot.magazine -= 1;
      bot.fireCooldown = profile.fireInterval;
      this.firing.add(bot.id);
    }
  }

  private followPath(bot: BotState, dt: number): void {
    const waypoint = bot.path[bot.pathIndex];
    if (!waypoint) {
      return;
    }
    const dx = waypoint.x - bot.position.x;
    const dz = waypoint.z - bot.position.z;
    const dist = Math.hypot(dx, dz);
    if (dist < 0.28) {
      bot.pathIndex += 1;
      return;
    }
    bot.yaw = Math.atan2(-dx, -dz);
    const step = Math.min(dist, MOVE_SPEED * dt);
    bot.position.x += (dx / dist) * step;
    bot.position.z += (dz / dist) * step;
    bot.position.y = waypoint.y;
  }

  private combatMove(bot: BotState, dt: number): void {
    const strafe = Math.sin((bot.fireCooldown + bot.position.x) * 7) * 1.8 * dt;
    const rightX = Math.cos(bot.yaw);
    const rightZ = -Math.sin(bot.yaw);
    bot.position.x += rightX * strafe;
    bot.position.z += rightZ * strafe;
    if (bot.lastKnown) {
      const dist = Math.hypot(bot.lastKnown.x - bot.position.x, bot.lastKnown.z - bot.position.z);
      if (dist > 14) {
        this.followPath(bot, dt);
      } else if (dist < 5) {
        bot.position.x -= Math.sin(bot.yaw) * 1.1 * dt;
        bot.position.z -= Math.cos(bot.yaw) * 1.1 * dt;
      }
    }
  }

  private recoverIfStuck(bot: BotState, dt: number): void {
    const moved = Math.hypot(bot.position.x - bot.lastPosition.x, bot.position.z - bot.lastPosition.z);
    if (moved < 0.015 && bot.behavior !== "engage") {
      bot.stuckTimer += dt;
    } else {
      bot.stuckTimer = 0;
    }
    bot.lastPosition = { ...bot.position };
    if (bot.stuckTimer > 0.9) {
      bot.stuckTimer = 0;
      bot.path = [];
      bot.goal = null;
      bot.position.x += (Math.random() - 0.5) * 0.7;
      bot.position.z += (Math.random() - 0.5) * 0.7;
      this.clampBot(bot);
      this.repath(bot, this.randomPatrolPoint());
    }
  }

  private repathIfNeeded(bot: BotState, goal: Vec3): void {
    if (
      bot.goal &&
      Math.hypot(bot.goal.x - goal.x, bot.goal.z - goal.z) < REPATH_DISTANCE &&
      !this.pathFinished(bot)
    ) {
      return;
    }
    this.repath(bot, goal);
  }

  private repath(bot: BotState, goal: Vec3): void {
    if (!this.navmesh) {
      return;
    }
    if (this.pathBudget <= 0) {
      bot.goal = null;
      return;
    }
    this.pathBudget -= 1;
    this.pathfinds += 1;
    bot.goal = { ...goal };
    const botId = bot.id;
    const from = { x: bot.position.x, z: bot.position.z };
    const to = { x: goal.x, z: goal.z };
    requestNavPath(this.navmesh, from, to, (path) => {
      const live = this.bots.find((entry) => entry.id === botId);
      if (!live) {
        return;
      }
      live.path = path;
      live.pathIndex = 0;
    });
  }

  private pathFinished(bot: BotState): boolean {
    return bot.path.length === 0 || bot.pathIndex >= bot.path.length;
  }

  private coverPoint(bot: BotState, threat: Vec3): Vec3 {
    if (!this.navmesh || !this.physics) {
      return bot.position;
    }
    let best = bot.position;
    let bestScore = -Infinity;
    for (let i = 0; i < 10; i += 1) {
      const angle = (i / 10) * Math.PI * 2;
      const sample = this.clampToNav({
        x: bot.position.x + Math.cos(angle) * 3.4,
        y: bot.position.y,
        z: bot.position.z + Math.sin(angle) * 3.4,
      });
      this.losRays += 1;
      const hidden = !hasLineOfSight(this.physics, eyeOf(sample), eyeOf(threat), 40);
      const score =
        (hidden ? 12 : 0) -
        Math.hypot(sample.x - threat.x, sample.z - threat.z) * 0.02 -
        Math.hypot(sample.x - bot.spawn.x, sample.z - bot.spawn.z) * 0.03;
      if (score > bestScore) {
        bestScore = score;
        best = sample;
      }
    }
    return best;
  }

  private randomPatrolPoint(): Vec3 {
    if (!this.navmesh) {
      return { x: 0, y: 0, z: 0 };
    }
    for (let i = 0; i < 16; i += 1) {
      const index = Math.floor(Math.random() * this.navmesh.walkable.length);
      if (this.navmesh.walkable[index]) {
        return navWorldCenter(this.navmesh, index);
      }
    }
    return { x: 0, y: 0, z: 0 };
  }

  private clampBot(bot: BotState): void {
    bot.position = this.clampToNav(bot.position);
  }

  private clampToNav(position: Vec3): Vec3 {
    if (!this.navmesh) {
      return position;
    }
    const index = navNearestWalkable(this.navmesh, position.x, position.z);
    if (index < 0) {
      return position;
    }
    const world = navWorldCenter(this.navmesh, index);
    const dist = Math.hypot(world.x - position.x, world.z - position.z);
    if (dist <= this.navmesh.cellSize * 0.85) {
      return { x: position.x, y: world.y, z: position.z };
    }
    return { x: world.x, y: world.y, z: world.z };
  }

  private syncFromCombat(bot: BotState, combatants: CombatantState[]): void {
    const combatant = combatants.find((entry) => entry.id === bot.id);
    if (!combatant) {
      return;
    }
    if (combatant.alive && combatant.health < bot.health) {
      bot.hurtTimer = 1.4;
    }
    bot.health = combatant.health;
    if (bot.alive && !combatant.alive) {
      bot.alive = false;
      bot.respawnTimer = RESPAWN_SECONDS;
      bot.behavior = "dead";
      bot.engagedId = null;
    }
  }

  private respawn(bot: BotState): void {
    if (!this.combat) {
      return;
    }
    const weapon = this.weapons.get(bot.weaponId);
    const occupied = this.bots
      .filter((entry) => entry.alive && entry.id !== bot.id)
      .map((entry) => ({ x: entry.position.x, z: entry.position.z }));
    const spawn = this.spawns.length > 0 ? pickSpawn(this.spawns, this.matchKind, bot.team, occupied) : null;
    if (spawn) {
      bot.spawn = this.clampToNav({
        x: spawn.position[0],
        y: spawn.position[1],
        z: spawn.position[2],
      });
      bot.spawnYaw = spawn.yaw;
    }
    bot.alive = true;
    bot.health = 100;
    bot.position = { ...bot.spawn };
    bot.yaw = bot.spawnYaw;
    bot.magazine = bot.magazineSize;
    bot.reserve = weapon?.reserveAmmo ?? bot.reserve;
    bot.path = [];
    bot.goal = null;
    bot.targetId = null;
    bot.lastKnown = null;
    bot.engagedId = null;
    bot.behavior = "patrol";
    bot.reloadTimer = 0;
    this.combat.respawnCombatant(bot.id, {
      position: bot.spawn,
      yaw: bot.spawnYaw,
      stance: "stand",
    });
  }
}

function eyeOf(position: Vec3): Vec3 {
  return { x: position.x, y: position.y + EYE, z: position.z };
}
