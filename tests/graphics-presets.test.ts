import { describe, expect, it } from "vitest";
import { GRAPHICS_PRESETS, graphicsPreset } from "../src/engine/render/GraphicsPresets";

describe("graphics presets", () => {
  it("defines low through ultra tiers", () => {
    expect(Object.keys(GRAPHICS_PRESETS).sort()).toEqual(["high", "low", "medium", "ultra"]);
  });

  it("ramps render distance and keeps bloom subtle on ultra", () => {
    const low = graphicsPreset("low");
    const ultra = graphicsPreset("ultra");
    expect(ultra.renderDistance).toBeGreaterThan(low.renderDistance);
    expect(ultra.bloom).toBeLessThan(0.08);
    expect(ultra.impactDecals).toBeGreaterThan(low.impactDecals);
  });

  it("enables screen-space AO only on high and ultra", () => {
    expect(graphicsPreset("medium").ao).toBe(false);
    expect(graphicsPreset("high").ao).toBe(true);
  });
});