import { DEFAULT_SETTINGS, type GameSettings } from "../../shared/types";
import { CAMERA } from "../../shared/constants";
import { clamp } from "../../shared/math";
import { parseDifficulty } from "../../shared/ai";

const STORAGE_KEY = "breachline.settings.v1";

export function sanitizeSettings(input: Partial<GameSettings> | null | undefined): GameSettings {
  const merged = { ...DEFAULT_SETTINGS, ...input };
  return {
    sensitivity: clamp(Number(merged.sensitivity) || DEFAULT_SETTINGS.sensitivity, 0.1, 8),
    invertY: Boolean(merged.invertY),
    fov: clamp(Number(merged.fov) || DEFAULT_SETTINGS.fov, CAMERA.minFov, CAMERA.maxFov),
    quality: merged.quality === "low" || merged.quality === "high" ? merged.quality : "medium",
    forceWebGL: Boolean(merged.forceWebGL),
    showPerf: merged.showPerf !== false,
    headBob: merged.headBob !== false,
    friendlyFire: Boolean(merged.friendlyFire),
    developmentMode: Boolean(merged.developmentMode),
    botDifficulty: parseDifficulty(merged.botDifficulty),
  };
}

export function loadSettings(): GameSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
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
