import type { QualityLevel } from "../../shared/types";

export interface ColorGradeSettings {
  saturation: number;
  vibrance: number;
  exposureBias: number;
}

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
  /** Perspective camera far plane (meters). */
  renderDistance: number;
  /** Exp fog density scaler — higher = thicker haze at distance. */
  fogDensity: number;
  dynamicResolution: boolean;
  dynamicMinScale: number;
  dynamicTargetFrameMs: number;
  impactDecals: number;
  impactParticles: number;
  muzzleFlare: boolean;
  colorGrade: ColorGradeSettings;
  aoMapIntensity: number;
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
    renderDistance: 140,
    fogDensity: 0.9,
    dynamicResolution: true,
    dynamicMinScale: 0.72,
    dynamicTargetFrameMs: 18,
    impactDecals: 24,
    impactParticles: 0,
    muzzleFlare: false,
    colorGrade: { saturation: 0.94, vibrance: 0.04, exposureBias: -0.02 },
    aoMapIntensity: 0.65,
  },
  medium: {
    id: "medium",
    /** Tuned for 1080p on Radeon 680M class iGPUs (Phase 17). */
    pixelRatio: 1,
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
    renderDistance: 170,
    fogDensity: 0.78,
    dynamicResolution: true,
    dynamicMinScale: 0.78,
    dynamicTargetFrameMs: 15.5,
    impactDecals: 48,
    impactParticles: 6,
    muzzleFlare: true,
    colorGrade: { saturation: 1, vibrance: 0.08, exposureBias: 0 },
    aoMapIntensity: 0.85,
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
    renderDistance: 200,
    fogDensity: 0.68,
    dynamicResolution: true,
    dynamicMinScale: 0.82,
    dynamicTargetFrameMs: 14.5,
    impactDecals: 72,
    impactParticles: 10,
    muzzleFlare: true,
    colorGrade: { saturation: 1.02, vibrance: 0.1, exposureBias: 0.01 },
    aoMapIntensity: 1,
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
    bloom: 0.045,
    fog: true,
    decals: true,
    envIntensity: 1,
    renderDistance: 220,
    fogDensity: 0.62,
    dynamicResolution: true,
    dynamicMinScale: 0.85,
    dynamicTargetFrameMs: 13.8,
    impactDecals: 96,
    impactParticles: 14,
    muzzleFlare: true,
    colorGrade: { saturation: 1.04, vibrance: 0.12, exposureBias: 0.015 },
    aoMapIntensity: 1.05,
  },
};

export function graphicsPreset(quality: QualityLevel): GraphicsPreset {
  return GRAPHICS_PRESETS[quality] ?? GRAPHICS_PRESETS.medium;
}

export function isQualityLevel(value: unknown): value is QualityLevel {
  return value === "low" || value === "medium" || value === "high" || value === "ultra";
}
