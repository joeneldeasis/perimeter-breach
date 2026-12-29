import type { Vec3 } from "./math";
import type { MatchHudState } from "./match";
import type { RoundHudState } from "./round";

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

export interface CombatHudState {
  health: number;
  armor: number;
  alive: boolean;
  spawnProtected: boolean;
  hitConfirm: boolean;
  headshot: boolean;
  killed: boolean;
  killFeed: KillFeedEntry[];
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
};

export interface FootstepEvent {
  position: Vec3;
  speed: number;
  stance: Stance;
  walking: boolean;
}
