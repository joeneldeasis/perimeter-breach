import { parseDamageProfile, type WeaponDamageProfile } from "../../shared/combat/damage";

export type WeaponKind = "pistol" | "rifle" | "smg" | "shotgun" | "sniper" | "melee";
export type FireMode = "semi" | "auto" | "burst" | "melee";

export interface WeaponSpread {
  base: number;
  crouch: number;
  walk: number;
  move: number;
  air: number;
}

export interface WeaponRecoil {
  pitch: number;
  yaw: number;
  recovery: number;
}

export interface WeaponDefinition {
  id: string;
  name: string;
  slot: number;
  kind: WeaponKind;
  fireMode: FireMode;
  magazineSize: number;
  reserveAmmo: number;
  fireRateRpm: number;
  reloadSeconds: number;
  equipSeconds: number;
  range: number;
  damage: number;
  combat: WeaponDamageProfile;
  spread: WeaponSpread;
  recoil: WeaponRecoil;
  sway: { amount: number; recovery: number };
  viewmodel: { fov: number; scale: number };
}

const KINDS: WeaponKind[] = ["pistol", "rifle", "smg", "shotgun", "sniper", "melee"];
const FIRE_MODES: FireMode[] = ["semi", "auto", "burst", "melee"];

export function parseWeaponDefinition(input: unknown): WeaponDefinition {
  if (!input || typeof input !== "object") {
    throw new Error("Weapon definition must be an object.");
  }
  const value = input as Partial<WeaponDefinition> & { combat?: Partial<WeaponDamageProfile> };
  if (!value.id || !value.name || !value.spread || !value.recoil || !value.sway || !value.viewmodel) {
    throw new Error("Weapon definition is missing required fields.");
  }
  const kind = value.kind ?? "pistol";
  const fireMode = value.fireMode ?? "semi";
  if (!KINDS.includes(kind)) {
    throw new Error(`Unsupported weapon kind: ${String(kind)}`);
  }
  if (!FIRE_MODES.includes(fireMode)) {
    throw new Error(`Unsupported fire mode: ${String(fireMode)}`);
  }
  return {
    id: value.id,
    name: value.name,
    slot: Number(value.slot) || 1,
    kind,
    fireMode,
    magazineSize: Math.max(1, Number(value.magazineSize) || 1),
    reserveAmmo: Math.max(0, Number(value.reserveAmmo) || 0),
    fireRateRpm: Math.max(1, Number(value.fireRateRpm) || 60),
    reloadSeconds: Math.max(0.1, Number(value.reloadSeconds) || 1),
    equipSeconds: Math.max(0.05, Number(value.equipSeconds) || 0.4),
    range: Math.max(1, Number(value.range) || 50),
    damage: Math.max(0, Number(value.damage) || 0),
    combat: parseDamageProfile(value.combat, Math.max(0, Number(value.damage) || 0)),
    spread: {
      base: Number(value.spread.base) || 0,
      crouch: Number(value.spread.crouch) || 0,
      walk: Number(value.spread.walk) || 0,
      move: Number(value.spread.move) || 0,
      air: Number(value.spread.air) || 0,
    },
    recoil: {
      pitch: Number(value.recoil.pitch) || 0,
      yaw: Number(value.recoil.yaw) || 0,
      recovery: Math.max(0.1, Number(value.recoil.recovery) || 1),
    },
    sway: {
      amount: Number(value.sway.amount) || 0,
      recovery: Math.max(0.1, Number(value.sway.recovery) || 1),
    },
    viewmodel: {
      fov: Math.max(30, Number(value.viewmodel.fov) || 58),
      scale: Math.max(0.1, Number(value.viewmodel.scale) || 1),
    },
  };
}

export function fireInterval(definition: WeaponDefinition): number {
  return 60 / definition.fireRateRpm;
}
