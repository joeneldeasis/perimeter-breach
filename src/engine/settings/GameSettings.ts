import { sanitizeKeyBindings } from "../../shared/keybindings";
import { DEFAULT_SETTINGS, type GameSettings, type RendererPreference } from "../../shared/types";
import { CAMERA } from "../../shared/constants";
import { clamp } from "../../shared/math";
import { parseDifficulty } from "../../shared/ai";
import { isQualityLevel } from "../render/GraphicsPresets";

const STORAGE_KEY = "perimeter-breach.settings.v1";
const LEGACY_STORAGE_KEY = "breachline.settings.v1";

export function parseRendererPreference(value: unknown, forceWebGL = false): RendererPreference {
  if (value === "webgpu" || value === "webgl2" || value === "auto") {
    return value;
  }
  return forceWebGL ? "webgl2" : "auto";
}

export function sanitizeSettings(input: Partial<GameSettings> | null | undefined): GameSettings {
  const merged = { ...DEFAULT_SETTINGS, ...input };
  const rendererBackend = parseRendererPreference(
    input?.rendererBackend ?? (input?.forceWebGL ? "webgl2" : merged.rendererBackend),
    Boolean(input?.forceWebGL),
  );
  return {
    sensitivity: clamp(Number(merged.sensitivity) || DEFAULT_SETTINGS.sensitivity, 0.1, 8),
    invertY: Boolean(merged.invertY),
    fov: clamp(Number(merged.fov) || DEFAULT_SETTINGS.fov, CAMERA.minFov, CAMERA.maxFov),
    quality: isQualityLevel(merged.quality) ? merged.quality : "medium",
    exposure: clamp(Number.isFinite(Number(merged.exposure)) ? Number(merged.exposure) : DEFAULT_SETTINGS.exposure, 0.6, 1.6),
    rendererBackend,
    forceWebGL: rendererBackend === "webgl2",
    shadows: merged.shadows !== false,
    showPerf: merged.showPerf === true,
    headBob: merged.headBob !== false,
    friendlyFire: Boolean(merged.friendlyFire),
    developmentMode: Boolean(merged.developmentMode),
    botDifficulty: parseDifficulty(merged.botDifficulty),
    masterVolume: clamp(Number(merged.masterVolume) || DEFAULT_SETTINGS.masterVolume, 0, 1),
    effectsVolume: clamp(Number(merged.effectsVolume) || DEFAULT_SETTINGS.effectsVolume, 0, 1),
    volumeWeapons: clamp(
      Number.isFinite(Number(merged.volumeWeapons))
        ? Number(merged.volumeWeapons)
        : Number(merged.effectsVolume) || DEFAULT_SETTINGS.volumeWeapons,
      0,
      1,
    ),
    volumeFootsteps: clamp(
      Number.isFinite(Number(merged.volumeFootsteps)) ? Number(merged.volumeFootsteps) : DEFAULT_SETTINGS.volumeFootsteps,
      0,
      1,
    ),
    volumeEnvironment: clamp(
      Number.isFinite(Number(merged.volumeEnvironment))
        ? Number(merged.volumeEnvironment)
        : DEFAULT_SETTINGS.volumeEnvironment,
      0,
      1,
    ),
    volumeUi: clamp(Number.isFinite(Number(merged.volumeUi)) ? Number(merged.volumeUi) : DEFAULT_SETTINGS.volumeUi, 0, 1),
    volumeAnnouncements: clamp(
      Number.isFinite(Number(merged.volumeAnnouncements))
        ? Number(merged.volumeAnnouncements)
        : DEFAULT_SETTINGS.volumeAnnouncements,
      0,
      1,
    ),
    hudShowFps: merged.hudShowFps !== false,
    hudShowLatency: merged.hudShowLatency !== false,
    flashIntensity: clamp(
      Number.isFinite(Number(merged.flashIntensity)) ? Number(merged.flashIntensity) : DEFAULT_SETTINGS.flashIntensity,
      0,
      1,
    ),
    screenEffects: merged.screenEffects !== false,
    renderDistanceScale: clamp(
      Number.isFinite(Number(merged.renderDistanceScale))
        ? Number(merged.renderDistanceScale)
        : DEFAULT_SETTINGS.renderDistanceScale,
      0.65,
      1.35,
    ),
    dynamicResolution: merged.dynamicResolution !== false,
    bloom: merged.bloom !== false,
    keybindings: sanitizeKeyBindings(merged.keybindings),
  };
}

export function loadSettings(): GameSettings {
  try {
    let raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (raw) {
        localStorage.setItem(STORAGE_KEY, raw);
        localStorage.removeItem(LEGACY_STORAGE_KEY);
      }
    }
    if (!raw) {
      return { ...DEFAULT_SETTINGS };
    }
    return sanitizeSettings(JSON.parse(raw) as Partial<GameSettings>);
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: GameSettings): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(sanitizeSettings(settings)));
}
