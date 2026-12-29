import type { RendererBackend, RendererPreference } from "../../shared/types";

export interface GraphicsCapabilities {
  webgpu: boolean;
  webgl2: boolean;
  maxTextureSize: number;
  hardwareConcurrency: number;
  devicePixelRatio: number;
  preferredBackend: RendererBackend;
  adapterFallback: boolean;
  adapterReason: string | null;
  softwareRenderer: boolean;
  rendererName: string | null;
}

export function detectGraphicsCapabilities(
  forceWebGL = false,
  canvas: HTMLCanvasElement | null = null,
): GraphicsCapabilities {
  const webgpu = typeof navigator !== "undefined" && "gpu" in navigator && Boolean(getNavigatorGpu());
  const probe = canvas ?? document.createElement("canvas");
  const gl = probe.getContext("webgl2");
  const webgl2 = gl !== null;
  const maxTextureSize = gl ? Number(gl.getParameter(gl.MAX_TEXTURE_SIZE)) || 0 : 0;
  const rendererName = readRendererName(gl);
  const softwareRenderer = isSoftwareRenderer(rendererName);
  if (!canvas && gl && typeof gl.getExtension === "function") {
    gl.getExtension("WEBGL_lose_context")?.loseContext();
  }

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
    adapterFallback: false,
    adapterReason: webgpu ? null : "navigator.gpu is unavailable",
    softwareRenderer,
    rendererName,
  };
}

export function isSoftwareRenderer(name: string | null): boolean {
  if (!name) {
    return false;
  }
  return /swiftshader|llvmpipe|softpipe|software|microsoft basic render/i.test(name);
}

function readRendererName(gl: WebGL2RenderingContext | null): string | null {
  if (!gl || typeof gl.getExtension !== "function") {
    return null;
  }
  const debug = gl.getExtension("WEBGL_debug_renderer_info");
  if (!debug) {
    return null;
  }
  const value = gl.getParameter(debug.UNMASKED_RENDERER_WEBGL);
  return typeof value === "string" ? value : null;
}

export async function probeWebGpuAdapter(): Promise<{
  available: boolean;
  fallback: boolean;
  reason: string | null;
}> {
  const gpu = getNavigatorGpu();
  if (!gpu) {
    return { available: false, fallback: false, reason: "navigator.gpu is unavailable" };
  }

  try {
    const adapter = await gpu.requestAdapter({ powerPreference: "high-performance" });
    if (!adapter) {
      return { available: false, fallback: false, reason: "WebGPU adapter request returned null" };
    }
    const fallback = Boolean(adapter.isFallbackAdapter);
    return {
      available: true,
      fallback,
      reason: fallback ? "WebGPU adapter is a fallback adapter" : null,
    };
  } catch (cause) {
    const message = cause instanceof Error ? cause.message : "WebGPU adapter request failed";
    return { available: false, fallback: false, reason: message };
  }
}

interface NavigatorGpu {
  requestAdapter(options?: { powerPreference?: "low-power" | "high-performance" }): Promise<{
    isFallbackAdapter?: boolean;
  } | null>;
}

function getNavigatorGpu(): NavigatorGpu | null {
  if (typeof navigator === "undefined" || !("gpu" in navigator)) {
    return null;
  }
  return ((navigator as Navigator & { gpu?: NavigatorGpu }).gpu ?? null);
}

export function resolveRendererPreference(
  preference: RendererPreference,
  capabilities: GraphicsCapabilities,
): { forceWebGL: boolean; reason: string | null } {
  if (preference === "webgl2") {
    return { forceWebGL: true, reason: "Settings selected WebGL 2" };
  }
  if (preference === "webgpu") {
    if (!capabilities.webgpu) {
      return { forceWebGL: true, reason: "WebGPU was requested but navigator.gpu is unavailable" };
    }
    return { forceWebGL: false, reason: null };
  }
  if (!capabilities.webgpu) {
    return { forceWebGL: true, reason: "Auto selected WebGL 2 because WebGPU is unavailable" };
  }
  if (capabilities.adapterFallback) {
    return { forceWebGL: true, reason: "Auto selected WebGL 2 because the WebGPU adapter is a fallback adapter" };
  }
  if (capabilities.softwareRenderer) {
    return {
      forceWebGL: true,
      reason: `Auto selected WebGL 2 because the graphics renderer is software (${capabilities.rendererName})`,
    };
  }
  return { forceWebGL: false, reason: null };
}
