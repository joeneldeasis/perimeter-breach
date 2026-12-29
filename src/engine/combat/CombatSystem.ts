import {
  applyDamage,
  createCombatant,
  DEFAULT_DAMAGE_PROFILE,
  resolveCharacterHit,
  type CombatantState,
  type DamageEvent,
  type KillEvent,
  type WeaponDamageProfile,
} from "../../shared/combat";
import type { CombatHudState } from "../../shared/types";
import type { Vec3 } from "../../shared/math";
import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { castHitscan } from "../weapons/Hitscan";
import type { ShotEvent } from "../weapons/WeaponSystem";
import type { WeaponDefinition } from "../weapons/WeaponDefinition";
import {
  movingTargetPosition,
  practiceTargetsForSpawn,
  shootingRangeTargetsForSpawn,
  type PracticeTargetDef,
} from "./PracticeTargets";

const RESPAWN_SECONDS = 3;
const TARGET_RESPAWN_SECONDS = 2.4;
const SPAWN_PROTECTION_SECONDS = 6;
const MATCH_SPAWN_PROTECTION_SECONDS = 2.5;
const SENTRY_INTERVAL = 1.55;
const HIT_CONFIRM_SECONDS = 0.18;

export interface CombatShotResult {
  damage: DamageEvent | null;
  hitPoint: Vec3 | null;
}

export type CombatMode = "practice" | "bots";

export class CombatSystem {
  friendlyFire = false;
  freeForAll = false;
  combatEnabled = true;
  respawnsEnabled = true;
  readonly mode: CombatMode;
  private spawnProtectionSeconds = SPAWN_PROTECTION_SECONDS;
  private local: CombatantState;
  private targets = new Map<string, CombatantState>();
  private targetDefs = new Map<string, PracticeTargetDef>();
  private weapons = new Map<string, WeaponDefinition>();
  private killFeed: KillEvent[] = [];
  private damageLog: DamageEvent[] = [];
  private respawnTimer = 0;
  private targetRespawn = new Map<string, number>();
  private sentryCooldown = 2.4;
  private elapsed = 0;
  private hitConfirmTimer = 0;
  private lastHitHeadshot = false;
  private lastHitKill = false;
  private deathPosition: Vec3 | null = null;
  private pendingRespawn = false;
  private spawn: { position: Vec3; yaw: number };
  private onKill: ((event: KillEvent) => void) | null = null;
  private onDamage: ((event: DamageEvent) => void) | null = null;
  private damageIndicator: { angle: number; strength: number; timer: number } | null = null;

  constructor(spawn: { position: Vec3; yaw: number }, mode: CombatMode = "practice") {
    this.spawn = spawn;
    this.mode = mode;
    this.local = createCombatant({
      id: "local",
      name: "You",
      team: "attack",
      pose: { position: spawn.position, yaw: spawn.yaw, stance: "stand" },
      spawnProtection: SPAWN_PROTECTION_SECONDS,
    });
    if (mode === "practice") {
      this.spawnTargets(spawn.position, spawn.yaw);
    } else {
      this.spawnProtectionSeconds = MATCH_SPAWN_PROTECTION_SECONDS;
      this.local.spawnProtection = MATCH_SPAWN_PROTECTION_SECONDS;
    }
  }

  setFreeForAll(enabled: boolean): void {
    this.freeForAll = enabled;
  }

  setCombatEnabled(enabled: boolean): void {
    this.combatEnabled = enabled;
  }

  setRespawnsEnabled(enabled: boolean): void {
    this.respawnsEnabled = enabled;
  }

  setLocalSpawn(spawn: { position: Vec3; yaw: number }): void {
    this.spawn = spawn;
  }

  clearTargets(): void {
    this.targets.clear();
    this.targetDefs.clear();
    this.targetRespawn.clear();
  }

  loadPracticeLayout(layout: "default" | "shooting-range", spawn: Vec3, yaw: number): void {
    if (this.mode !== "practice") {
      return;
    }
    this.clearTargets();
    const defs =
      layout === "shooting-range"
        ? shootingRangeTargetsForSpawn(spawn, yaw)
        : practiceTargetsForSpawn(spawn, yaw);
    for (const def of defs) {
      this.targetDefs.set(def.id, def);
      this.targets.set(
        def.id,
        createCombatant({
          id: def.id,
          name: def.name,
          team: def.team,
          pose: { position: def.origin, yaw: def.yaw, stance: "stand" },
        }),
      );
    }
  }

  resetLocal(): void {
    this.local = createCombatant({
      id: "local",
      name: "You",
      team: this.local.team === "defend" || this.local.team === "attack" ? this.local.team : "attack",
      pose: { position: this.spawn.position, yaw: this.spawn.yaw, stance: "stand" },
      spawnProtection: this.spawnProtectionSeconds,
    });
    this.pendingRespawn = true;
    this.deathPosition = null;
    this.respawnTimer = 0;
    this.killFeed = [];
    this.damageLog = [];
  }

  setLocalTeam(team: CombatantState["team"]): void {
    if (team === "attack" || team === "defend") {
      this.local = { ...this.local, team };
    }
  }

  setLocalArmor(armor: number): void {
    this.local = { ...this.local, armor: Math.max(0, armor) };
  }

  setFriendlyFire(enabled: boolean): void {
    this.friendlyFire = enabled;
  }

  setWeapons(definitions: WeaponDefinition[]): void {
    this.weapons = new Map(definitions.map((definition) => [definition.id, definition]));
  }

  onKillEvent(listener: (event: KillEvent) => void): void {
    this.onKill = listener;
  }

  onDamageEvent(listener: (event: DamageEvent) => void): void {
    this.onDamage = listener;
  }

  applyServerAuthoritativeVitals(health: number, alive: boolean): void {
    this.local.health = Math.max(0, health);
    this.local.alive = alive;
  }

  pushServerKill(
    event: {
      attackerId: string;
      attackerName: string;
      victimId: string;
      victimName: string;
      weaponId: string;
      headshot: boolean;
    },
    localSessionId: string | null,
  ): void {
    this.killFeed.push({
      attackerId: event.attackerId,
      attackerName: event.attackerName,
      victimId: event.victimId,
      victimName: event.victimName,
      weaponId: event.weaponId,
      headshot: event.headshot,
      time: this.elapsed,
    });
    if (!localSessionId) {
      return;
    }
    const localAttacker = event.attackerId === localSessionId;
    const localVictim = event.victimId === localSessionId;
    if (localAttacker) {
      this.lastHitKill = true;
      this.lastHitHeadshot = event.headshot;
      this.hitConfirmTimer = HIT_CONFIRM_SECONDS;
    }
    if (localVictim) {
      this.lastHitKill = false;
    }
  }

  syncLocalPose(position: Vec3, yaw: number, stance: CombatantState["pose"]["stance"]): void {
    this.local.pose = { position, yaw, stance };
  }

  localAlive(): boolean {
    return this.local.alive;
  }

  deathView(): { position: Vec3; yaw: number } | null {
    if (this.local.alive || !this.deathPosition) {
      return null;
    }
    return { position: this.deathPosition, yaw: this.local.pose.yaw };
  }

  combatants(): CombatantState[] {
    return [this.local, ...this.targets.values()];
  }

  syncNetworkPlayers(
    players: Array<{
      sessionId: string;
      name: string;
      team: CombatantState["team"];
      position: Vec3;
      yaw: number;
      stance: CombatantState["pose"]["stance"];
      alive: boolean;
    }>,
  ): void {
    const active = new Set<string>();
    for (const entry of players) {
      const id = `net:${entry.sessionId}`;
      active.add(id);
      if (!this.targets.has(id)) {
        this.addCombatant({
          id,
          name: entry.name,
          team: entry.team,
          pose: { position: entry.position, yaw: entry.yaw, stance: entry.stance },
        });
      }
      const combatant = this.targets.get(id);
      if (!combatant) {
        continue;
      }
      combatant.alive = entry.alive;
      combatant.pose.position = entry.position;
      combatant.pose.yaw = entry.yaw;
      combatant.pose.stance = entry.stance;
    }
    for (const id of [...this.targets.keys()]) {
      if (id.startsWith("net:") && !active.has(id)) {
        this.targets.delete(id);
      }
    }
  }

  addCombatant(options: {
    id: string;
    name: string;
    team: CombatantState["team"];
    pose: CombatantState["pose"];
    spawnProtection?: number;
  }): void {
    this.targets.set(options.id, createCombatant(options));
  }

  setCombatantPose(id: string, position: Vec3, yaw: number, stance: CombatantState["pose"]["stance"]): void {
    const combatant = this.find(id);
    if (!combatant || !combatant.alive) {
      return;
    }
    this.replace({
      ...combatant,
      pose: { ...combatant.pose, position, yaw, stance },
    });
  }

  respawnCombatant(id: string, pose: CombatantState["pose"], spawnProtection = 2.5): void {
    const current = this.find(id);
    if (!current) {
      return;
    }
    this.replace(
      createCombatant({
        id: current.id,
        name: current.name,
        team: current.team,
        pose,
        spawnProtection,
      }),
    );
    this.targetRespawn.delete(id);
  }

  fireAs(
    attackerId: string,
    origin: Vec3,
    direction: Vec3,
    weaponId: string,
    physics: PhysicsWorld,
  ): CombatShotResult {
    const attacker = this.find(attackerId);
    if (!attacker?.alive) {
      return { damage: null, hitPoint: null };
    }
    const definition = this.weapons.get(weaponId);
    const range = definition?.range ?? 80;
    const world = castHitscan(physics, origin, direction, range);
    return this.resolveShot({
      attackerId,
      weaponId,
      profile: definition?.combat ?? DEFAULT_DAMAGE_PROFILE,
      origin,
      direction,
      range,
      worldDistance: world?.distance ?? null,
    });
  }

  applyAnimation(id: string, crouch: number, jump: number, death: number): void {
    const combatant = this.find(id);
    if (!combatant) {
      return;
    }
    this.replace({
      ...combatant,
      pose: { ...combatant.pose, crouch, jump, death },
    });
  }

  hud(): CombatHudState {
    return {
      health: Math.ceil(this.local.health),
      armor: Math.ceil(this.local.armor),
      alive: this.local.alive,
      spawnProtected: this.local.spawnProtection > 0,
      hitConfirm: this.hitConfirmTimer > 0,
      headshot: this.lastHitHeadshot,
      killed: this.lastHitKill,
      damageIndicator: this.damageIndicator
        ? {
            angle: this.damageIndicator.angle,
            strength: Math.max(0, Math.min(1, this.damageIndicator.timer / 0.75)),
          }
        : null,
      killFeed: this.killFeed.slice(-5).map((entry) => ({
        attackerName: entry.attackerName,
        victimName: entry.victimName,
        weaponId: entry.weaponId,
        headshot: entry.headshot,
      })),
    };
  }

  recentDamage(): DamageEvent[] {
    return this.damageLog.slice();
  }

  resolvePlayerShot(shot: ShotEvent): CombatShotResult {
    const definition = this.weapons.get(shot.weaponId);
    const profile = definition?.combat ?? DEFAULT_DAMAGE_PROFILE;
    return this.resolveShot({
      attackerId: this.local.id,
      weaponId: shot.weaponId,
      profile,
      origin: shot.origin,
      direction: shot.direction,
      range: definition?.range ?? 80,
      worldDistance: shot.hit?.distance ?? null,
    });
  }

  tick(dt: number, physics: PhysicsWorld, playerEye: Vec3, playerCollider?: RAPIER.Collider): void {
    this.elapsed += dt;
    this.hitConfirmTimer = Math.max(0, this.hitConfirmTimer - dt);
    if (this.damageIndicator) {
      this.damageIndicator.timer -= dt;
      if (this.damageIndicator.timer <= 0) {
        this.damageIndicator = null;
      }
    }
    this.local.spawnProtection = Math.max(0, this.local.spawnProtection - dt);
    for (const combatant of this.targets.values()) {
      combatant.spawnProtection = Math.max(0, combatant.spawnProtection - dt);
    }

    for (const [id, timer] of this.targetRespawn) {
      const next = timer - dt;
      if (next <= 0) {
        this.respawnTarget(id);
        this.targetRespawn.delete(id);
      } else {
        this.targetRespawn.set(id, next);
      }
    }

    for (const def of this.targetDefs.values()) {
      const target = this.targets.get(def.id);
      if (!target?.alive) {
        continue;
      }
      target.pose.position = movingTargetPosition(def, this.elapsed);
    }

    if (!this.local.alive) {
      if (!this.combatEnabled || !this.respawnsEnabled) {
        return;
      }
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.respawnLocal();
      }
      return;
    }

    if (this.mode === "practice") {
      this.sentryCooldown -= dt;
      if (this.sentryCooldown <= 0) {
        this.sentryCooldown = SENTRY_INTERVAL;
        this.fireSentry(physics, playerEye, playerCollider);
      }
    }
  }

  consumeRespawn(): { position: Vec3; yaw: number } | null {
    if (!this.pendingRespawn) {
      return null;
    }
    this.pendingRespawn = false;
    this.deathPosition = null;
    return { position: this.spawn.position, yaw: this.spawn.yaw };
  }

  private resolveShot(options: {
    attackerId: string;
    weaponId: string;
    profile: WeaponDamageProfile;
    origin: Vec3;
    direction: Vec3;
    range: number;
    worldDistance: number | null;
  }): CombatShotResult {
    const attacker = this.find(options.attackerId);
    if (!attacker || !this.combatEnabled) {
      return { damage: null, hitPoint: null };
    }
    const hit = resolveCharacterHit(
      options.origin,
      options.direction,
      options.range,
      options.worldDistance,
      options.attackerId,
      this.combatants(),
    );
    if (!hit) {
      return { damage: null, hitPoint: null };
    }
    const victim = this.find(hit.combatantId);
    if (!victim) {
      return { damage: null, hitPoint: hit.point };
    }
    const result = applyDamage({
      attacker,
      victim,
      weaponId: options.weaponId,
      profile: options.profile,
      zone: hit.zone,
      distance: hit.distance,
      friendlyFire: this.friendlyFire || this.freeForAll,
    });
    this.replace(result.victim);
    this.damageLog.push(result.event);
    this.onDamage?.(result.event);

    if (attacker.id === this.local.id && result.event.healthDamage > 0) {
      this.hitConfirmTimer = HIT_CONFIRM_SECONDS;
      this.lastHitHeadshot = result.event.headshot;
      this.lastHitKill = result.event.killed;
    }
    if (result.victim.id === this.local.id && result.event.healthDamage > 0) {
      const source = attacker.pose.position;
      const dx = source.x - this.local.pose.position.x;
      const dz = source.z - this.local.pose.position.z;
      const world = Math.atan2(dx, dz);
      const angle = world - this.local.pose.yaw;
      const strength = Math.min(1, result.event.healthDamage / 48);
      this.damageIndicator = { angle, strength, timer: 0.75 };
    }

    if (result.event.killed) {
      const kill: KillEvent = {
        attackerId: result.event.attackerId,
        attackerName: result.event.attackerName,
        victimId: result.event.victimId,
        victimName: result.event.victimName,
        weaponId: result.event.weaponId,
        headshot: result.event.headshot,
        time: this.elapsed,
      };
      this.killFeed.push(kill);
      this.onKill?.(kill);
      if (result.victim.id === this.local.id) {
        this.deathPosition = { ...result.victim.pose.position };
        this.respawnTimer = RESPAWN_SECONDS;
      } else if (this.mode === "practice") {
        this.targetRespawn.set(result.victim.id, TARGET_RESPAWN_SECONDS);
      }
    }

    return { damage: result.event, hitPoint: hit.point };
  }

  private fireSentry(physics: PhysicsWorld, playerEye: Vec3, playerCollider?: RAPIER.Collider): void {
    const sentry = this.targets.get("dummy-sentry");
    if (!sentry?.alive || !this.local.alive) {
      return;
    }
    const origin = {
      x: sentry.pose.position.x,
      y: sentry.pose.position.y + 1.55,
      z: sentry.pose.position.z,
    };
    const dx = playerEye.x - origin.x;
    const dy = playerEye.y - origin.y;
    const dz = playerEye.z - origin.z;
    const length = Math.hypot(dx, dy, dz) || 1;
    const direction = { x: dx / length, y: dy / length, z: dz / length };
    const world = castHitscan(physics, origin, direction, 40, playerCollider);
    this.resolveShot({
      attackerId: sentry.id,
      weaponId: "needle",
      profile: this.weapons.get("needle")?.combat ?? DEFAULT_DAMAGE_PROFILE,
      origin,
      direction,
      range: 40,
      worldDistance: world?.distance ?? null,
    });
  }

  private spawnTargets(spawn: Vec3, yaw: number): void {
    for (const def of practiceTargetsForSpawn(spawn, yaw)) {
      this.targetDefs.set(def.id, def);
      this.targets.set(
        def.id,
        createCombatant({
          id: def.id,
          name: def.name,
          team: def.team,
          pose: { position: def.origin, yaw: def.yaw, stance: "stand" },
        }),
      );
    }
  }

  private respawnTarget(id: string): void {
    const def = this.targetDefs.get(id);
    const current = this.targets.get(id);
    if (!def || !current) {
      return;
    }
    this.targets.set(
      id,
      createCombatant({
        id: def.id,
        name: def.name,
        team: def.team,
        pose: { position: movingTargetPosition(def, this.elapsed), yaw: def.yaw, stance: "stand" },
      }),
    );
  }

  private respawnLocal(): void {
    this.local = createCombatant({
      id: "local",
      name: "You",
      team: "attack",
      pose: { position: this.spawn.position, yaw: this.spawn.yaw, stance: "stand" },
      spawnProtection: this.spawnProtectionSeconds,
    });
    this.pendingRespawn = true;
  }

  private find(id: string): CombatantState | null {
    if (this.local.id === id) {
      return this.local;
    }
    return this.targets.get(id) ?? null;
  }

  private replace(combatant: CombatantState): void {
    if (combatant.id === this.local.id) {
      this.local = combatant;
      return;
    }
    this.targets.set(combatant.id, combatant);
  }
}

export function eyeFromPose(position: Vec3, eyeHeight: number): Vec3 {
  return { x: position.x, y: position.y + eyeHeight, z: position.z };
}
