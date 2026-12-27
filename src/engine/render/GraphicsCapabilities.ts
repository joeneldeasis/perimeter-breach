import type { RendererBackend } from "../../shared/types";

export interface GraphicsCapabilities {
  webgpu: boolean;
  webgl2: boolean;
  maxTextureSize: number;
  hardwareConcurrency: number;
  devicePixelRatio: number;
  preferredBackend: RendererBackend;
}

export function detectGraphicsCapabilities(
  forceWebGL = false,
  canvas: HTMLCanvasElement | null = null,
): GraphicsCapabilities {
  const webgpu = typeof navigator !== "undefined" && "gpu" in navigator && Boolean(navigator.gpu);
  const probe = canvas ?? document.createElement("canvas");
  const gl = probe.getContext("webgl2");
  const webgl2 = gl !== null;
  const maxTextureSize = gl ? Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0 : 0;

  let preferredBackend: RendererBackend = "unknown";
  if (!forceWebGL && webgpu) {
    preferredBackend = "webgpu";
  } else if (webgl2) {
    preferredBackend = "webgl2";
  }

  return {
    webgpu,
    webgl2,
    maxTextureSize,
    hardwareConcurrency: navigator.hardwareConcurrency || 1,
    devicePixelRatio: window.devicePixelRatio || 1,
    preferredBackend,
  };
}
