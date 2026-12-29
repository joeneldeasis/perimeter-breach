import type RAPIER from "@dimforge/rapier3d-compat";
import type { CombatantState } from "../../shared/combat";
import { applyDamage, DEFAULT_DAMAGE_PROFILE } from "../../shared/combat";
import {
  canThrow,
  consumeGrenade,
  createProjectile,
  defaultTacticalInventory,
  detonateGrenade,
  integrateProjectile,
  parseTacticalCatalog,
  projectileDetonated,
  tickWorldEffects,
  type ActiveWorldEffect,
  type GrenadeEquipmentId,
  type TacticalEquipmentCatalog,
  type TacticalHudState,
  type TacticalInventory,
  type ThrowRequest,
} from "../../shared/equipment";
import { length3, yawPitchToForward } from "../../shared/math";
import { castHitscan } from "../weapons/Hitscan";
import type { PhysicsWorld } from "../physics/PhysicsWorld";

export interface TacticalIntent {
  select: GrenadeEquipmentId | null;
  throwPressed: boolean;
}

export type TacticalSoundKind = "throw" | "bounce" | "detonate" | "decoy";

interface LiveProjectile {
  id: number;
  type: GrenadeEquipmentId;
  ownerId: string;
  state: ReturnType<typeof createProjectile> extends infer S ? S : never;
}

export class TacticalEquipmentSystem {
  private catalog: TacticalEquipmentCatalog | null = null;
  private inventory: TacticalInventory = defaultTacticalInventory({
    grenades: {},
    throwWindupSeconds: 0.38,
    projectileRadius: 0.045,
    gravity: 18.5,
  } as TacticalEquipmentCatalog);
  private windup = 0;
  private pendingThrow: { type: GrenadeEquipmentId; ownerId: string; yaw: number; pitch: number } | null =
    null;
  private projectiles: LiveProjectile[] = [];
  private worldEffects: ActiveWorldEffect[] = [];
  private flashStrength = 0;
  private readonly projectileMeshes = new Map<number, { x: number; y: number; z: number }>();
  private nextId = 1;
  private soundListener: ((kind: TacticalSoundKind) => void) | null = null;
  private throwListener: ((request: ThrowRequest) => void) | null = null;
  private authoritative = true;
  private localViewerId = "local";
  private decoyAudioCooldown = 0;

  onThrowRequest(listener: (request: ThrowRequest) => void): () => void {
    this.throwListener = listener;
    return () => {
      if (this.throwListener === listener) {
        this.throwListener = null;
      }
    };
  }

  onSound(listener: (kind: TacticalSoundKind) => void): () => void {
    this.soundListener = listener;
    return () => {
      if (this.soundListener === listener) {
        this.soundListener = null;
      }
    };
  }

  loadCatalog(raw: unknown): void {
    this.catalog = parseTacticalCatalog(raw);
    this.inventory = defaultTacticalInventory(this.catalog);
  }

  equipmentCatalog(): TacticalEquipmentCatalog | null {
    return this.catalog;
  }

  setInventory(inventory: TacticalInventory): void {
    this.inventory = inventory;
  }

  inventoryState(): TacticalInventory {
    return this.inventory;
  }

  setAuthoritative(authoritative: boolean): void {
    this.authoritative = authoritative;
  }

  setLocalViewerId(id: string): void {
    this.localViewerId = id;
  }

  select(type: GrenadeEquipmentId): void {
    this.inventory = { ...this.inventory, selected: type };
  }

  hud(): TacticalHudState | null {
    if (!this.catalog) {
      return null;
    }
    return {
      selected: this.inventory.selected,
      counts: { ...this.inventory.counts },
      throwing: this.windup > 0,
      throwProgress:
        this.windup > 0 ? 1 - this.windup / this.catalog.throwWindupSeconds : 0,
    };
  }

  flashOverlayStrength(): number {
    return this.flashStrength;
  }

  worldEffectList(): ActiveWorldEffect[] {
    return this.worldEffects;
  }

  projectilePositions(): Array<{ id: number; x: number; y: number; z: number }> {
    return [...this.projectileMeshes.entries()].map(([id, position]) => ({ id, ...position }));
  }

  tick(
    dt: number,
    physics: PhysicsWorld,
    ownerId: string,
    eye: { x: number; y: number; z: number },
    yaw: number,
    pitch: number,
    intent: TacticalIntent,
    combatants: CombatantState[],
    excludeCollider?: RAPIER.Collider,
  ): void {
    if (!this.catalog) {
      return;
    }
    if (intent.select) {
      this.select(intent.select);
    }
    if (intent.throwPressed && canThrow(this.inventory, this.inventory.selected) && this.windup <= 0) {
      this.windup = this.catalog.throwWindupSeconds;
      this.pendingThrow = { type: this.inventory.selected, ownerId, yaw, pitch };
    }
    if (this.windup > 0) {
      this.windup -= dt;
      if (this.windup <= 0 && this.pendingThrow) {
        if (this.authoritative) {
          this.spawnThrow(this.pendingThrow, eye);
        } else {
          const dir = yawPitchToForward(this.pendingThrow.yaw, this.pendingThrow.pitch);
          const origin = {
            x: eye.x + dir.x * 0.35,
            y: eye.y + dir.y * 0.35,
            z: eye.z + dir.z * 0.35,
          };
          this.throwListener?.({
            type: this.pendingThrow.type,
            origin,
            direction: dir,
            ownerId: this.pendingThrow.ownerId,
            seq: Date.now(),
          });
        }
        this.inventory = consumeGrenade(this.inventory, this.pendingThrow.type);
        this.soundListener?.("throw");
        this.pendingThrow = null;
      }
    }

    if (!this.authoritative) {
      this.worldEffects = tickWorldEffects(this.worldEffects, dt);
      this.tickDecoyAudio(dt);
      if (this.flashStrength > 0) {
        this.flashStrength = Math.max(0, this.flashStrength - dt * 1.8);
      }
      return;
    }

    const defOf = (type: GrenadeEquipmentId) => this.catalog!.grenades[type];
    for (let i = this.projectiles.length - 1; i >= 0; i -= 1) {
      const projectile = this.projectiles[i];
      const def = defOf(projectile.type);
      const next = integrateProjectile(
        projectile.state,
        dt,
        this.catalog.gravity,
        (from, to) => {
          const dir = {
            x: to.x - from.x,
            y: to.y - from.y,
            z: to.z - from.z,
          };
          const dist = length3(dir);
          if (dist < 0.0001) {
            return null;
          }
          const nd = { x: dir.x / dist, y: dir.y / dist, z: dir.z / dist };
          const hit = castHitscan(physics, from, nd, dist, excludeCollider);
          if (!hit) {
            return null;
          }
          return { point: hit.point, normal: hit.normal, distance: hit.distance };
        },
        def.bounceRestitution,
      );
      projectile.state = next;
      this.projectileMeshes.set(projectile.id, { ...next.position });
      if (projectileDetonated(next)) {
        this.resolveDetonation(projectile.type, next.position, projectile.ownerId, combatants);
        this.projectiles.splice(i, 1);
        this.projectileMeshes.delete(projectile.id);
      }
    }

    this.worldEffects = tickWorldEffects(this.worldEffects, dt);
    this.applyAreaEffects(dt, combatants);

    if (this.flashStrength > 0) {
      this.flashStrength = Math.max(0, this.flashStrength - dt * 1.8);
    }
  }

  syncWorldEffects(effects: ActiveWorldEffect[]): void {
    if (!this.authoritative) {
      const prev = new Set(this.worldEffects.map((effect) => effect.id));
      for (const effect of effects) {
        if (!prev.has(effect.id) && effect.kind === "flash") {
          this.flashStrength = Math.max(this.flashStrength, 0.55);
        }
      }
      this.worldEffects = effects.map((effect) => ({ ...effect }));
    }
  }

  syncProjectilePositions(list: Array<{ id: number; x: number; y: number; z: number }>): void {
    if (this.authoritative) {
      return;
    }
    this.projectileMeshes.clear();
    for (const entry of list) {
      this.projectileMeshes.set(entry.id, { x: entry.x, y: entry.y, z: entry.z });
    }
  }

  applyServerThrow(request: ThrowRequest, _combatants: CombatantState[]): void {
    if (!this.catalog) {
      return;
    }
    const def = this.catalog.grenades[request.type];
    const state = createProjectile(
      request.origin,
      request.direction,
      def.throwSpeed,
      def.throwArc,
      def.fuseSeconds,
      def.maxBounces,
    );
    const id = this.nextId++;
    this.projectiles.push({ id, type: request.type, ownerId: request.ownerId, state });
    this.projectileMeshes.set(id, { ...request.origin });
  }

  private spawnThrow(
    pending: { type: GrenadeEquipmentId; ownerId: string; yaw: number; pitch: number },
    eye: { x: number; y: number; z: number },
  ): void {
    if (!this.catalog) {
      return;
    }
    const def = this.catalog.grenades[pending.type];
    const dir = yawPitchToForward(pending.yaw, pending.pitch);
    const origin = { x: eye.x + dir.x * 0.35, y: eye.y + dir.y * 0.35, z: eye.z + dir.z * 0.35 };
    const state = createProjectile(
      origin,
      dir,
      def.throwSpeed,
      def.throwArc,
      def.fuseSeconds,
      def.maxBounces,
    );
    const id = this.nextId++;
    this.projectiles.push({ id, type: pending.type, ownerId: pending.ownerId, state });
    this.projectileMeshes.set(id, { ...origin });
  }

  private resolveDetonation(
    type: GrenadeEquipmentId,
    position: { x: number; y: number; z: number },
    ownerId: string,
    combatants: CombatantState[],
  ): void {
    if (!this.catalog) {
      return;
    }
    this.soundListener?.("detonate");
    const result = detonateGrenade(
      type,
      position,
      ownerId,
      this.catalog,
      combatants,
      (id) => {
        const combatant = combatants.find((entry) => entry.id === id);
        if (!combatant) {
          return null;
        }
        return yawPitchToForward(combatant.pose.yaw, 0);
      },
    );
    this.worldEffects.push(...result.effects);
    if (this.authoritative) {
      const attacker = combatants.find((entry) => entry.id === ownerId) ?? combatants[0];
      for (const damage of result.damages) {
        const victim = combatants.find((entry) => entry.id === damage.victimId);
        if (!victim || !attacker) {
          continue;
        }
        const applied = applyDamage({
          attacker,
          victim,
          weaponId: `grenade-${type}`,
          profile: { ...DEFAULT_DAMAGE_PROFILE, base: damage.amount },
          zone: "torso",
          distance: 0,
          friendlyFire: false,
        });
        Object.assign(victim, applied.victim);
      }
    }
    for (const flash of result.flashTargets) {
      if (flash.victimId === this.localViewerId) {
        this.flashStrength = Math.max(this.flashStrength, flash.strength);
      }
    }
  }

  private tickDecoyAudio(dt: number): void {
    this.decoyAudioCooldown = Math.max(0, this.decoyAudioCooldown - dt);
    if (this.decoyAudioCooldown > 0) {
      return;
    }
    const decoy = this.worldEffects.some((effect) => effect.kind === "decoy");
    if (!decoy) {
      return;
    }
    this.decoyAudioCooldown = 0.38;
    this.soundListener?.("decoy");
  }

  private applyAreaEffects(dt: number, combatants: CombatantState[]): void {
    if (!this.catalog || !this.authoritative) {
      return;
    }
    for (const effect of this.worldEffects) {
      if (effect.kind !== "incendiary_zone") {
        continue;
      }
      const def = this.catalog.grenades.incendiary;
      const dps = def.burnDps ?? 0;
      for (const combatant of combatants) {
        if (!combatant.alive) {
          continue;
        }
        const dx = combatant.pose.position.x - effect.position.x;
        const dy = combatant.pose.position.y - effect.position.y;
        const dz = combatant.pose.position.z - effect.position.z;
        if (Math.hypot(dx, dy, dz) > effect.radius) {
          continue;
        }
        combatant.health = Math.max(0, combatant.health - dps * dt);
        if (combatant.health <= 0) {
          combatant.alive = false;
        }
      }
    }
  }
}