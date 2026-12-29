/** Tactical consumables and wearable gear (fictional in-universe names). */
export type GrenadeEquipmentId = "frag" | "flash" | "smoke" | "decoy" | "incendiary";

export type WearableEquipmentId = "armor" | "defuse_kit";

export type TacticalEquipmentId = GrenadeEquipmentId | WearableEquipmentId;

export interface GrenadeDefinition {
  id: GrenadeEquipmentId;
  name: string;
  fuseSeconds: number;
  /** Throw speed (m/s). */
  throwSpeed: number;
  /** Arc bias added to pitch (radians). */
  throwArc: number;
  bounceRestitution: number;
  maxBounces: number;
  radius: number;
  /** Fragmentation max damage at center. */
  damage?: number;
  /** Flash blind duration (seconds). */
  flashDuration?: number;
  /** Flash view cone half-angle (radians). */
  flashCone?: number;
  smokeDuration?: number;
  /** Incendiary DPS inside radius. */
  burnDps?: number;
  burnDuration?: number;
  buyPrice: number;
  maxCarry: number;
  defaultCarry: number;
}

export interface TacticalEquipmentCatalog {
  grenades: Record<GrenadeEquipmentId, GrenadeDefinition>;
  throwWindupSeconds: number;
  projectileRadius: number;
  gravity: number;
}

export interface TacticalInventory {
  counts: Record<GrenadeEquipmentId, number>;
  selected: GrenadeEquipmentId;
  armor: boolean;
  defuseKit: boolean;
}

export interface ActiveWorldEffect {
  id: string;
  kind: GrenadeEquipmentId | "incendiary_zone";
  position: { x: number; y: number; z: number };
  radius: number;
  timeLeft: number;
  ownerId: string;
}

export interface ThrowRequest {
  type: GrenadeEquipmentId;
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  ownerId: string;
  seq: number;
}

export interface TacticalHudState {
  selected: GrenadeEquipmentId;
  counts: Record<GrenadeEquipmentId, number>;
  throwing: boolean;
  throwProgress: number;
}