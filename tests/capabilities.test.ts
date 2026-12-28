import { afterEach, describe, expect, it, vi } from "vitest";
import { detectGraphicsCapabilities } from "../src/engine/render/GraphicsCapabilities";

describe("graphics capability detection", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("returns a structured capability report", () => {
    vi.stubGlobal("navigator", { gpu: {}, hardwareConcurrency: 8 });
    vi.stubGlobal("window", { devicePixelRatio: 2 });
    vi.stubGlobal("document", {
      createElement: () => ({
        getContext: () => ({
          MAX_TEXTURE_SIZE: 1,
          getParameter: () => 8192,
        }),
      }),
    });

    const caps = detectGraphicsCapabilities(true);
    expect(caps.webgpu).toBe(true);
    expect(caps.webgl2).toBe(true);
    expect(caps.maxTextureSize).toBe(8192);
    expect(caps.preferredBackend).toBe("webgl2");
    expect(caps.hardwareConcurrency).toBe(8);
    expect(caps.softwareRenderer).toBe(false);
  });
});
