import type { GrenadeEquipmentId, GrenadeDefinition, TacticalEquipmentCatalog } from "./types";

const GRENADE_IDS: GrenadeEquipmentId[] = ["frag", "flash", "smoke", "decoy", "incendiary"];

export function parseTacticalCatalog(raw: unknown): TacticalEquipmentCatalog {
  const base = raw as TacticalEquipmentCatalog;
  const grenades = { ...base.grenades };
  for (const id of GRENADE_IDS) {
    if (!grenades[id]) {
      throw new Error(`Missing grenade definition: ${id}`);
    }
    grenades[id] = sanitizeGrenade(grenades[id]);
  }
  return {
    grenades,
    throwWindupSeconds: clamp(Number(base.throwWindupSeconds) || 0.38, 0.1, 1.2),
    projectileRadius: clamp(Number(base.projectileRadius) || 0.045, 0.02, 0.12),
    gravity: clamp(Number(base.gravity) || 18.5, 5, 40),
  };
}

function sanitizeGrenade(def: GrenadeDefinition): GrenadeDefinition {
  return {
    ...def,
    fuseSeconds: clamp(def.fuseSeconds, 0.5, 8),
    throwSpeed: clamp(def.throwSpeed, 8, 32),
    throwArc: clamp(def.throwArc, 0, 0.45),
    bounceRestitution: clamp(def.bounceRestitution, 0, 0.95),
    maxBounces: clamp(Math.round(def.maxBounces), 0, 12),
    radius: clamp(def.radius, 0.5, 16),
    buyPrice: clamp(Math.round(def.buyPrice), 0, 10_000),
    maxCarry: clamp(Math.round(def.maxCarry), 0, 4),
    defaultCarry: clamp(Math.round(def.defaultCarry), 0, 4),
  };
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) {
    return min;
  }
  return Math.max(min, Math.min(max, value));
}