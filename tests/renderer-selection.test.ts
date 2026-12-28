import { describe, expect, it } from "vitest";
import { resolveRendererPreference } from "../src/engine/render/GraphicsCapabilities";
import type { GraphicsCapabilities } from "../src/engine/render/GraphicsCapabilities";

const caps = (overrides: Partial<GraphicsCapabilities> = {}): GraphicsCapabilities => ({
  webgpu: true,
  webgl2: true,
  maxTextureSize: 8192,
  hardwareConcurrency: 8,
  devicePixelRatio: 1,
  preferredBackend: "webgpu",
  adapterFallback: false,
  adapterReason: null,
  softwareRenderer: false,
  rendererName: "AMD Radeon 680M",
  ...overrides,
});

describe("renderer selection", () => {
  it("honors an explicit WebGL 2 choice", () => {
    expect(resolveRendererPreference("webgl2", caps()).forceWebGL).toBe(true);
  });

  it("falls back when WebGPU is requested but unavailable", () => {
    const resolved = resolveRendererPreference("webgpu", caps({ webgpu: false }));
    expect(resolved.forceWebGL).toBe(true);
    expect(resolved.reason).toMatch(/unavailable/);
  });

  it("does not auto-select a fallback WebGPU adapter", () => {
    const resolved = resolveRendererPreference("auto", caps({ adapterFallback: true }));
    expect(resolved.forceWebGL).toBe(true);
  });

  it("lets auto use WebGPU when a hardware adapter is present", () => {
    expect(resolveRendererPreference("auto", caps()).forceWebGL).toBe(false);
  });

  it("does not auto-select WebGPU on a software renderer", () => {
    const resolved = resolveRendererPreference(
      "auto",
      caps({
        softwareRenderer: true,
        rendererName: "ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device), SwiftShader driver)",
      }),
    );
    expect(resolved.forceWebGL).toBe(true);
  });
});
