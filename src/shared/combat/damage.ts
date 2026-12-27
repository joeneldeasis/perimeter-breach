import { clamp } from "../math";
import type { CombatantState, DamageEvent, HitZone, WeaponDamageProfile } from "./types";

export type { WeaponDamageProfile };

export const DEFAULT_DAMAGE_PROFILE: WeaponDamageProfile = {
  base: 30,
  armorPenetration: 0.7,
  falloffStart: 16,
  falloffEnd: 48,
  minFalloff: 0.55,
  zones: { head: 4, torso: 1, arm: 0.75, leg: 0.7 },
};

export function parseDamageProfile(
  input: Partial<WeaponDamageProfile> | undefined,
  fallbackBase: number,
): WeaponDamageProfile {
  const zones = input?.zones;
  return {
    base: Math.max(0, Number(input?.base ?? fallbackBase) || 0),
    armorPenetration: clamp(Number(input?.armorPenetration ?? DEFAULT_DAMAGE_PROFILE.armorPenetration), 0, 1),
    falloffStart: Math.max(0, Number(input?.falloffStart ?? DEFAULT_DAMAGE_PROFILE.falloffStart) || 0),
    falloffEnd: Math.max(0.1, Number(input?.falloffEnd ?? DEFAULT_DAMAGE_PROFILE.falloffEnd) || 0.1),
    minFalloff: clamp(Number(input?.minFalloff ?? DEFAULT_DAMAGE_PROFILE.minFalloff), 0, 1),
    zones: {
      head: Math.max(0, Number(zones?.head ?? DEFAULT_DAMAGE_PROFILE.zones.head) || 0),
      torso: Math.max(0, Number(zones?.torso ?? DEFAULT_DAMAGE_PROFILE.zones.torso) || 0),
      arm: Math.max(0, Number(zones?.arm ?? DEFAULT_DAMAGE_PROFILE.zones.arm) || 0),
      leg: Math.max(0, Number(zones?.leg ?? DEFAULT_DAMAGE_PROFILE.zones.leg) || 0),
    },
  };
}

export function falloffMultiplier(profile: WeaponDamageProfile, distance: number): number {
  if (distance <= profile.falloffStart) {
    return 1;
  }
  if (distance >= profile.falloffEnd) {
    return profile.minFalloff;
  }
  const t = (distance - profile.falloffStart) / (profile.falloffEnd - profile.falloffStart);
  return 1 + (profile.minFalloff - 1) * t;
}

export function computeHitDamage(
  profile: WeaponDamageProfile,
  zone: HitZone,
  distance: number,
): number {
  return profile.base * profile.zones[zone] * falloffMultiplier(profile, distance);
}

export function applyDamage(options: {
  attacker: CombatantState;
  victim: CombatantState;
  weaponId: string;
  profile: WeaponDamageProfile;
  zone: HitZone;
  distance: number;
  friendlyFire: boolean;
}): { victim: CombatantState; event: DamageEvent } {
  const { attacker, victim, weaponId, profile, zone, distance, friendlyFire } = options;
  const blockedByFriendlyFire =
    attacker.id !== victim.id && attacker.team === victim.team && !friendlyFire;
  const blockedByProtection = victim.spawnProtection > 0;
  const raw = computeHitDamage(profile, zone, distance);

  if (!victim.alive || blockedByFriendlyFire || blockedByProtection || attacker.id === victim.id) {
    return {
      victim,
      event: {
        attackerId: attacker.id,
        attackerName: attacker.name,
        victimId: victim.id,
        victimName: victim.name,
        weaponId,
        zone,
        distance,
        healthDamage: 0,
        armorDamage: 0,
        remainingHealth: victim.health,
        remainingArmor: victim.armor,
        killed: false,
        headshot: zone === "head",
        blockedByProtection,
        blockedByFriendlyFire,
      },
    };
  }

  let healthDamage = raw;
  let armorDamage = 0;
  if (victim.armor > 0) {
    healthDamage = raw * profile.armorPenetration;
    armorDamage = Math.min(victim.armor, raw * (1 - profile.armorPenetration));
  }

  const nextArmor = Math.max(0, victim.armor - armorDamage);
  const nextHealth = Math.max(0, victim.health - healthDamage);
  const killed = nextHealth <= 0;
  return {
    victim: {
      ...victim,
      armor: nextArmor,
      health: nextHealth,
      alive: !killed,
    },
    event: {
      attackerId: attacker.id,
      attackerName: attacker.name,
      victimId: victim.id,
      victimName: victim.name,
      weaponId,
      zone,
      distance,
      healthDamage,
      armorDamage,
      remainingHealth: nextHealth,
      remainingArmor: nextArmor,
      killed,
      headshot: zone === "head",
      blockedByProtection: false,
      blockedByFriendlyFire: false,
    },
  };
}

export function createCombatant(options: {
  id: string;
  name: string;
  team: CombatantState["team"];
  pose: CombatantState["pose"];
  health?: number;
  armor?: number;
  spawnProtection?: number;
}): CombatantState {
  const health = options.health ?? 100;
  const armor = options.armor ?? 100;
  return {
    id: options.id,
    name: options.name,
    team: options.team,
    health,
    maxHealth: health,
    armor,
    maxArmor: armor,
    alive: true,
    spawnProtection: options.spawnProtection ?? 0,
    pose: options.pose,
  };
}
