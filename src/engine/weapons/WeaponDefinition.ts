import { parseDamageProfile, type WeaponDamageProfile } from "../../shared/combat/damage";

export type WeaponKind = "pistol" | "rifle" | "smg" | "shotgun" | "sniper" | "melee";
export type FireMode = "semi" | "auto" | "burst" | "melee";
export type WeaponCategory =
  | "standard_pistol"
  | "heavy_pistol"
  | "assault_rifle"
  | "carbine"
  | "submachine_gun"
  | "shotgun"
  | "sniper_rifle"
  | "melee";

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

export interface WeaponShotgunConfig {
  pellets: number;
  spread: number;
}

export interface WeaponBurstConfig {
  count: number;
}

export interface WeaponMeleeConfig {
  range: number;
  damage: number;
}

export interface WeaponMovementConfig {
  speedMultiplier: number;
  aimSpeedMultiplier: number;
}

export interface WeaponAimConfig {
  enabled: boolean;
  fov: number;
  spreadMultiplier: number;
}

export type WeaponAudioProfile = "pistol" | "heavy_pistol" | "rifle" | "carbine" | "smg" | "shotgun" | "sniper" | "melee";

export interface WeaponAudioConfig {
  profile: WeaponAudioProfile;
  fireToneHz: number;
  fireNoiseGain: number;
}

export type WeaponAnimationProfile = "pistol" | "rifle" | "shotgun" | "sniper" | "melee";

export interface WeaponAnimationConfig {
  profile: WeaponAnimationProfile;
}

export interface WeaponDefinition {
  id: string;
  name: string;
  slot: number;
  kind: WeaponKind;
  category: WeaponCategory;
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
  burst: WeaponBurstConfig;
  shotgun: WeaponShotgunConfig | null;
  melee: WeaponMeleeConfig | null;
  movement: WeaponMovementConfig;
  aim: WeaponAimConfig | null;
  audio: WeaponAudioConfig;
  animation: WeaponAnimationConfig;
  droppable: boolean;
}

const KINDS: WeaponKind[] = ["pistol", "rifle", "smg", "shotgun", "sniper", "melee"];
const FIRE_MODES: FireMode[] = ["semi", "auto", "burst", "melee"];
const CATEGORIES: WeaponCategory[] = [
  "standard_pistol",
  "heavy_pistol",
  "assault_rifle",
  "carbine",
  "submachine_gun",
  "shotgun",
  "sniper_rifle",
  "melee",
];
const AUDIO_PROFILES: WeaponAudioProfile[] = [
  "pistol",
  "heavy_pistol",
  "rifle",
  "carbine",
  "smg",
  "shotgun",
  "sniper",
  "melee",
];
const ANIMATION_PROFILES: WeaponAnimationProfile[] = ["pistol", "rifle", "shotgun", "sniper", "melee"];

function categoryForKind(kind: WeaponKind, explicit?: WeaponCategory): WeaponCategory {
  if (explicit && CATEGORIES.includes(explicit)) {
    return explicit;
  }
  switch (kind) {
    case "rifle":
      return "assault_rifle";
    case "smg":
      return "submachine_gun";
    case "shotgun":
      return "shotgun";
    case "sniper":
      return "sniper_rifle";
    case "melee":
      return "melee";
    default:
      return "standard_pistol";
  }
}

function defaultAudioProfile(category: WeaponCategory): WeaponAudioProfile {
  if (category === "heavy_pistol") {
    return "heavy_pistol";
  }
  if (category === "carbine") {
    return "carbine";
  }
  if (category === "assault_rifle") {
    return "rifle";
  }
  if (category === "submachine_gun") {
    return "smg";
  }
  if (category === "shotgun") {
    return "shotgun";
  }
  if (category === "sniper_rifle") {
    return "sniper";
  }
  if (category === "melee") {
    return "melee";
  }
  return "pistol";
}

function defaultAnimationProfile(kind: WeaponKind): WeaponAnimationProfile {
  if (kind === "rifle" || kind === "smg") {
    return "rifle";
  }
  if (kind === "shotgun") {
    return "shotgun";
  }
  if (kind === "sniper") {
    return "sniper";
  }
  if (kind === "melee") {
    return "melee";
  }
  return "pistol";
}

export function parseWeaponDefinition(input: unknown): WeaponDefinition {
  if (!input || typeof input !== "object") {
    throw new Error("Weapon definition must be an object.");
  }
  const value = input as Partial<WeaponDefinition> & {
    combat?: Partial<WeaponDamageProfile>;
    burst?: Partial<WeaponBurstConfig>;
    shotgun?: Partial<WeaponShotgunConfig>;
    melee?: Partial<WeaponMeleeConfig>;
    movement?: Partial<WeaponMovementConfig>;
    aim?: Partial<WeaponAimConfig>;
    audio?: Partial<WeaponAudioConfig>;
    animation?: Partial<WeaponAnimationConfig>;
  };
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
  const category = categoryForKind(kind, value.category);
  const audioProfile =
    value.audio?.profile && AUDIO_PROFILES.includes(value.audio.profile)
      ? value.audio.profile
      : defaultAudioProfile(category);
  const animationProfile =
    value.animation?.profile && ANIMATION_PROFILES.includes(value.animation.profile)
      ? value.animation.profile
      : defaultAnimationProfile(kind);

  const shotgun =
    value.shotgun && fireMode !== "melee"
      ? {
          pellets: Math.max(1, Number(value.shotgun.pellets) || 8),
          spread: Math.max(0, Number(value.shotgun.spread) || 0.04),
        }
      : null;

  const melee =
    fireMode === "melee"
      ? {
          range: Math.max(0.5, Number(value.melee?.range) || Number(value.range) || 2),
          damage: Math.max(1, Number(value.melee?.damage) || Number(value.damage) || 40),
        }
      : null;

  let aim: WeaponAimConfig | null = null;
  if (kind === "sniper") {
    aim = {
      enabled: true,
      fov: Math.max(20, Number(value.aim?.fov) || 26),
      spreadMultiplier: Math.max(0.05, Number(value.aim?.spreadMultiplier) || 0.08),
    };
  } else if (value.aim?.enabled) {
    aim = {
      enabled: true,
      fov: Math.max(24, Number(value.aim.fov) || 50),
      spreadMultiplier: Math.max(0.05, Number(value.aim.spreadMultiplier) || 0.45),
    };
  }

  return {
    id: value.id,
    name: value.name,
    slot: Number(value.slot) || 1,
    kind,
    category,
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
    burst: {
      count: Math.max(2, Number(value.burst?.count) || 3),
    },
    shotgun,
    melee,
    movement: {
      speedMultiplier: Math.max(0.35, Number(value.movement?.speedMultiplier) || 1),
      aimSpeedMultiplier: Math.max(0.25, Number(value.movement?.aimSpeedMultiplier) || 0.7),
    },
    aim,
    audio: {
      profile: audioProfile,
      fireToneHz: Math.max(40, Number(value.audio?.fireToneHz) || 140),
      fireNoiseGain: Math.max(0.1, Number(value.audio?.fireNoiseGain) || 0.5),
    },
    animation: { profile: animationProfile },
    droppable: value.droppable !== false,
  };
}

export function fireInterval(definition: WeaponDefinition): number {
  return 60 / definition.fireRateRpm;
}

export function movementSpeedMultiplier(definition: WeaponDefinition, aiming: boolean): number {
  const base = definition.movement.speedMultiplier;
  if (aiming && definition.aim?.enabled) {
    return base * definition.movement.aimSpeedMultiplier;
  }
  return base;
}

export function aimFov(definition: WeaponDefinition, defaultFov: number): number {
  return definition.aim?.enabled ? definition.aim.fov : defaultFov;
}