import type { Vec3 } from "../math";

export type AudioBusId = "master" | "weapons" | "footsteps" | "environment" | "ui" | "announcements";

export interface AudioBusVolumes {
  master: number;
  weapons: number;
  footsteps: number;
  environment: number;
  ui: number;
  announcements: number;
}

export type FootstepSurface = "plaster" | "concrete" | "sand" | "wood" | "metal" | "trim" | "site" | "grate";

export interface AcousticProfile {
  indoor: boolean;
  /** 0 = clear, 1 = heavily muffled */
  occlusion: number;
}

export interface ListenerState {
  position: Vec3;
  forward: Vec3;
  up: Vec3;
  indoor: boolean;
}

export interface SpatialPlayOptions {
  position: Vec3;
  /** When true, blends toward non-spatial (first-person). */
  local?: boolean;
  volume?: number;
  refDistance?: number;
  maxDistance?: number;
  playbackRate?: number;
}