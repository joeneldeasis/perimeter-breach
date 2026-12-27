import type { Vec3 } from "../math";
import type { Stance } from "../types";

export type HitZone = "head" | "torso" | "arm" | "leg";
export type CombatTeam = "attack" | "defend" | "range";

export interface WeaponDamageProfile {
  base: number;
  armorPenetration: number;
  falloffStart: number;
  falloffEnd: number;
  minFalloff: number;
  zones: Record<HitZone, number>;
}

export interface Hitbox {
  zone: HitZone;
  center: Vec3;
  half: Vec3;
}

export interface CombatPose {
  position: Vec3;
  yaw: number;
  stance: Stance;
  crouch?: number;
  jump?: number;
  death?: number;
}

export interface CombatantState {
  id: string;
  name: string;
  team: CombatTeam;
  health: number;
  maxHealth: number;
  armor: number;
  maxArmor: number;
  alive: boolean;
  spawnProtection: number;
  pose: CombatPose;
}

export interface RayHit {
  distance: number;
  point: Vec3;
  zone: HitZone;
  combatantId: string;
}

export interface DamageEvent {
  attackerId: string;
  attackerName: string;
  victimId: string;
  victimName: string;
  weaponId: string;
  zone: HitZone;
  distance: number;
  healthDamage: number;
  armorDamage: number;
  remainingHealth: number;
  remainingArmor: number;
  killed: boolean;
  headshot: boolean;
  blockedByProtection: boolean;
  blockedByFriendlyFire: boolean;
}

export interface KillEvent {
  attackerId: string;
  attackerName: string;
  victimId: string;
  victimName: string;
  weaponId: string;
  headshot: boolean;
  time: number;
}
