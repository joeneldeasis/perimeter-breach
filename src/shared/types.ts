import type { KeyBindings } from "./keybindings";
import type { Vec3 } from "./math";
import type { MatchHudState } from "./match";
import type { RoundHudState } from "./round";
import type { TacticalHudState } from "./equipment/types";
import type { CombatTeam } from "./combat";
import type { LobbyWireState } from "./lobby/types";
import type { PerfHudMetrics } from "./perf";

export type QualityLevel = "low" | "medium" | "high" | "ultra";
export type BotDifficulty = "easy" | "normal" | "hard" | "expert";
export type Stance = "stand" | "crouch";
export type RendererBackend = "webgpu" | "webgl2" | "unknown";
export type RendererPreference = "auto" | "webgpu" | "webgl2";

export interface GameSettings {
  sensitivity: number;
  invertY: boolean;
  fov: number;
  quality: QualityLevel;
  exposure: number;
  rendererBackend: RendererPreference;
  forceWebGL: boolean;
  shadows: boolean;
  showPerf: boolean;
  headBob: boolean;
  friendlyFire: boolean;
  developmentMode: boolean;
  botDifficulty: BotDifficulty;
  masterVolume: number;
  /** @deprecated Maps to weapons bus when `volumeWeapons` is unset. */
  effectsVolume: number;
  volumeWeapons: number;
  volumeFootsteps: number;
  volumeEnvironment: number;
  volumeUi: number;
  volumeAnnouncements: number;
  hudShowFps: boolean;
  hudShowLatency: boolean;
  /** 0 disables flash grenade whiteout; 1 is full effect. */
  flashIntensity: number;
  /** Master toggle for screen-space grenade FX (flash/smoke vignette). */
  screenEffects: boolean;
  /** Scales preset render distance (fog + camera far). */
  renderDistanceScale: number;
  /** Lower render resolution when frame time spikes (quality presets gate min scale). */
  dynamicResolution: boolean;
  /** Ultra-only subtle bloom; ignored on lower presets. */
  bloom: boolean;
  keybindings: KeyBindings;
}

export interface MoveIntent {
  forward: number;
  strafe: number;
  jump: boolean;
  crouch: boolean;
  walk: boolean;
}

export interface PlayerSnapshot {
  position: Vec3;
  velocity: Vec3;
  yaw: number;
  pitch: number;
  grounded: boolean;
  stance: Stance;
  eyeHeight: number;
  speed: number;
  bobX: number;
  bobY: number;
  footsteps: number;
}

export interface WeaponHudState {
  id: string;
  name: string;
  magazine: number;
  reserve: number;
  reloading: boolean;
}

export interface KillFeedEntry {
  attackerName: string;
  victimName: string;
  weaponId: string;
  headshot: boolean;
}

export interface DamageIndicatorState {
  /** Radians relative to view forward (positive = damage from the right). */
  angle: number;
  /** 0–1 fade strength. */
  strength: number;
}

export interface CombatHudState {
  health: number;
  armor: number;
  alive: boolean;
  spawnProtected: boolean;
  hitConfirm: boolean;
  headshot: boolean;
  killed: boolean;
  killFeed: KillFeedEntry[];
  damageIndicator: DamageIndicatorState | null;
}

export interface RadarBlip {
  x: number;
  z: number;
  team: CombatTeam;
  alive: boolean;
  local: boolean;
}

export interface RadarState {
  yaw: number;
  range: number;
  blips: RadarBlip[];
}

export interface BotHudState {
  active: number;
  total: number;
  difficulty: BotDifficulty;
}

export interface HudState {
  fps: number;
  frameMs: number;
  cpuFrameMs: number;
  cpuSimMs: number;
  cpuRenderMs: number;
  gpuMs: number | null;
  drawCalls: number;
  triangles: number;
  pixelRatio: number;
  backend: RendererBackend;
  fallbackReason: string | null;
  snapshot: PlayerSnapshot;
  mapName: string;
  tick: number;
  webgpu: boolean;
  webgl2: boolean;
  weapon: WeaponHudState | null;
  combat: CombatHudState | null;
  bots: BotHudState | null;
  match: MatchHudState | null;
  round: RoundHudState | null;
  scoreboard: boolean;
  radar: RadarState | null;
  pingMs: number;
  tactical: TacticalHudState | null;
  flashOverlay: number;
  lobby: LobbyWireState | null;
  perf: PerfHudMetrics | null;
}

export const DEFAULT_SETTINGS: GameSettings = {
  sensitivity: 1,
  invertY: false,
  fov: 90,
  quality: "medium",
  exposure: 1,
  rendererBackend: "auto",
  forceWebGL: false,
  shadows: true,
  showPerf: false,
  headBob: true,
  friendlyFire: false,
  developmentMode: false,
  botDifficulty: "normal",
  masterVolume: 0.85,
  effectsVolume: 0.9,
  volumeWeapons: 0.9,
  volumeFootsteps: 0.75,
  volumeEnvironment: 0.55,
  volumeUi: 0.7,
  volumeAnnouncements: 0.8,
  hudShowFps: true,
  hudShowLatency: true,
  flashIntensity: 0.85,
  screenEffects: true,
  renderDistanceScale: 1,
  dynamicResolution: true,
  bloom: true,
  keybindings: {
    forward: "KeyW",
    back: "KeyS",
    left: "KeyA",
    right: "KeyD",
    jump: "Space",
    crouch: "ControlLeft",
    walk: "ShiftLeft",
    reload: "KeyR",
    interact: "KeyE",
    primary: "Digit1",
    secondary: "Digit2",
    melee: "Digit3",
    drop: "KeyG",
    scoreboard: "Tab",
    pause: "Escape",
    buy: "KeyB",
    throwTactical: "KeyV",
    tacticalFrag: "Digit4",
    tacticalFlash: "Digit5",
    tacticalSmoke: "Digit6",
    tacticalDecoy: "Digit7",
    tacticalIncendiary: "Digit8",
  },
};

export interface FootstepEvent {
  position: Vec3;
  speed: number;
  stance: Stance;
  walking: boolean;
}
