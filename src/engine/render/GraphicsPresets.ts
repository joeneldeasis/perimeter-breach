import type { QualityLevel } from "../../shared/types";

export interface GraphicsPreset {
  id: QualityLevel;
  pixelRatio: number;
  anisotropy: number;
  shadows: boolean;
  shadowMapSize: number;
  shadowRadius: number;
  hdri: "1k" | "2k";
  ibl: boolean;
  ao: boolean;
  aoSamples: number;
  aoRadius: number;
  contactShadows: boolean;
  antialias: boolean;
  postAa: "none" | "smaa";
  bloom: number;
  fog: boolean;
  decals: boolean;
  envIntensity: number;
}

export const GRAPHICS_PRESETS: Record<QualityLevel, GraphicsPreset> = {
  low: {
    id: "low",
    pixelRatio: 1,
    anisotropy: 2,
    shadows: false,
    shadowMapSize: 512,
    shadowRadius: 1,
    hdri: "1k",
    ibl: true,
    ao: false,
    aoSamples: 0,
    aoRadius: 0.25,
    contactShadows: false,
    antialias: false,
    postAa: "none",
    bloom: 0,
    fog: true,
    decals: true,
    envIntensity: 0.85,
  },
  medium: {
    id: "medium",
    pixelRatio: 1.25,
    anisotropy: 4,
    shadows: true,
    shadowMapSize: 1024,
    shadowRadius: 2,
    hdri: "1k",
    ibl: true,
    ao: false,
    aoSamples: 0,
    aoRadius: 0.3,
    contactShadows: true,
    antialias: true,
    postAa: "none",
    bloom: 0,
    fog: true,
    decals: true,
    envIntensity: 0.9,
  },
  high: {
    id: "high",
    pixelRatio: 1.5,
    anisotropy: 8,
    shadows: true,
    shadowMapSize: 2048,
    shadowRadius: 3,
    hdri: "2k",
    ibl: true,
    ao: true,
    aoSamples: 8,
    aoRadius: 0.35,
    contactShadows: true,
    antialias: true,
    postAa: "smaa",
    bloom: 0,
    fog: true,
    decals: true,
    envIntensity: 0.95,
  },
  ultra: {
    id: "ultra",
    pixelRatio: 1.5,
    anisotropy: 8,
    shadows: true,
    shadowMapSize: 4096,
    shadowRadius: 4,
    hdri: "2k",
    ibl: true,
    ao: true,
    aoSamples: 16,
    aoRadius: 0.42,
    contactShadows: true,
    antialias: true,
    postAa: "smaa",
    bloom: 0.06,
    fog: true,
    decals: true,
    envIntensity: 1,
  },
};

export function graphicsPreset(quality: QualityLevel): GraphicsPreset {
  return GRAPHICS_PRESETS[quality] ?? GRAPHICS_PRESETS.medium;
}

export function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "low" || value === "medium" || value === "high" || value === "ultra";
}
