import { describe, expect, it } from "vitest";
import { parseRendererPreference, sanitizeSettings } from "../src/engine/settings/GameSettings";

describe("settings", () => {
  it("clamps sensitivity and fov into playable ranges", () => {
    const settings = sanitizeSettings({ sensitivity: 99, fov: 12, quality: "high" });
    expect(settings.sensitivity).toBe(8);
    expect(settings.fov).toBe(70);
    expect(settings.quality).toBe("high");
    expect(settings.exposure).toBe(1);
    expect(settings.headBob).toBe(true);
    expect(settings.friendlyFire).toBe(false);
    expect(settings.developmentMode).toBe(false);
    expect(settings.botDifficulty).toBe("normal");
    expect(settings.rendererBackend).toBe("auto");
    expect(settings.shadows).toBe(true);
    expect(settings.showPerf).toBe(false);
  });

  it("keeps the performance overlay off unless the player enables it", () => {
    expect(sanitizeSettings({}).showPerf).toBe(false);
    expect(sanitizeSettings({ showPerf: true }).showPerf).toBe(true);
  });

  it("accepts the four bot difficulty levels", () => {
    expect(sanitizeSettings({ botDifficulty: "easy" }).botDifficulty).toBe("easy");
    expect(sanitizeSettings({ botDifficulty: "hard" }).botDifficulty).toBe("hard");
    expect(sanitizeSettings({ botDifficulty: "expert" }).botDifficulty).toBe("expert");
    expect(sanitizeSettings({ botDifficulty: "nightmare" as never }).botDifficulty).toBe("normal");
  });

  it("migrates the old force WebGL flag into the renderer selection setting", () => {
    expect(parseRendererPreference(undefined, true)).toBe("webgl2");
    expect(sanitizeSettings({ forceWebGL: true }).rendererBackend).toBe("webgl2");
    expect(sanitizeSettings({ rendererBackend: "webgpu", forceWebGL: true }).rendererBackend).toBe("webgpu");
    expect(sanitizeSettings({ rendererBackend: "webgl2" }).forceWebGL).toBe(true);
  });

  it("accepts the ultra quality preset and clamps exposure", () => {
    expect(sanitizeSettings({ quality: "ultra" }).quality).toBe("ultra");
    expect(sanitizeSettings({ exposure: 9 }).exposure).toBe(1.6);
    expect(sanitizeSettings({ exposure: 0.1 }).exposure).toBe(0.6);
  });
});
