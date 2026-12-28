import { describe, expect, it } from "vitest";
import { GRAPHICS_PRESETS, graphicsPreset, isQualityLevel } from "../src/engine/render/GraphicsPresets";

describe("graphics presets", () => {
  it("defines low, medium, high, and ultra", () => {
    expect(Object.keys(GRAPHICS_PRESETS).sort()).toEqual(["high", "low", "medium", "ultra"]);
    expect(isQualityLevel("ultra")).toBe(true);
    expect(isQualityLevel("cinematic")).toBe(false);
  });

  it("keeps realistic image-based lighting on low while dropping expensive effects", () => {
    const low = graphicsPreset("low");
    expect(low.ibl).toBe(true);
    expect(low.decals).toBe(true);
    expect(low.fog).toBe(true);
    expect(low.shadows).toBe(false);
    expect(low.ao).toBe(false);
    expect(low.postAa).toBe("none");
    expect(low.bloom).toBe(0);
  });

  it("enables contact occlusion and SMAA on high and ultra", () => {
    expect(graphicsPreset("high").ao).toBe(true);
    expect(graphicsPreset("high").postAa).toBe("smaa");
    expect(graphicsPreset("ultra").shadowMapSize).toBeGreaterThan(graphicsPreset("high").shadowMapSize);
    expect(graphicsPreset("ultra").bloom).toBeGreaterThan(0);
    expect(graphicsPreset("ultra").bloom).toBeLessThan(0.1);
  });
});
