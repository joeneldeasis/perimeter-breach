import { RENDER } from "../../shared/constants";
import type { QualityLevel, RendererBackend, RendererPreference } from "../../shared/types";
import { EngineError } from "../core/EngineError";
import * as THREE from "three/webgpu";
import {
  detectGraphicsCapabilities,
  probeWebGpuAdapter,
  resolveRendererPreference,
  type GraphicsCapabilities,
} from "./GraphicsCapabilities";
import { graphicsPreset } from "./GraphicsPresets";

export interface RendererHandle {
  renderer: InstanceType<typeof THREE.WebGPURenderer>;
  backend: RendererBackend;
  fallbackReason: string | null;
  capabilities: GraphicsCapabilities;
}

export async function createRenderer(
  canvas: HTMLCanvasElement,
  quality: QualityLevel,
  preference: RendererPreference | boolean,
  capabilities?: GraphicsCapabilities,
  shadows = true,
): Promise<RendererHandle> {
  const rendererPreference: RendererPreference =
    typeof preference === "boolean" ? (preference ? "webgl2" : "auto") : preference;
  const caps = capabilities ?? detectGraphicsCapabilities(rendererPreference === "webgl2");
  if (!caps.webgpu && !caps.webgl2) {
    throw new EngineError("capability", "This browser supports neither WebGPU nor WebGL 2.");
  }

  if (rendererPreference !== "webgl2") {
    const probe = await probeWebGpuAdapter();
    caps.webgpu = probe.available;
    caps.adapterFallback = probe.fallback;
    caps.adapterReason = probe.reason;
  }

  const resolved = resolveRendererPreference(rendererPreference, caps);
  caps.preferredBackend = resolved.forceWebGL ? "webgl2" : "webgpu";

  try {
    const handle = await initRenderer(canvas, quality, resolved.forceWebGL, shadows, caps.softwareRenderer);
    return {
      ...handle,
      fallbackReason:
        handle.backend === "webgl2" && rendererPreference !== "webgl2"
          ? resolved.reason ?? "Renderer initialized on WebGL 2"
          : resolved.reason,
      capabilities: caps,
    };
  } catch (cause) {
    if (!resolved.forceWebGL) {
      try {
        const handle = await initRenderer(canvas, quality, true, shadows, caps.softwareRenderer);
        return {
          ...handle,
          fallbackReason: "WebGPU initialization failed; fell back to WebGL 2",
          capabilities: caps,
        };
      } catch (fallbackCause) {
        throw new EngineError(
          "renderer_init",
          "Failed to initialize WebGPU and the WebGL 2 fallback.",
          fallbackCause,
        );
      }
    }
    throw new EngineError("renderer_init", "Failed to initialize the WebGL 2 renderer.", cause);
  }
}

async function initRenderer(
  canvas: HTMLCanvasElement,
  quality: QualityLevel,
  forceWebGL: boolean,
  shadows: boolean,
  softwareRenderer = false,
): Promise<Omit<RendererHandle, "fallbackReason" | "capabilities">> {
  const preset = graphicsPreset(quality);
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: preset.antialias && !softwareRenderer,
    alpha: false,
    forceWebGL,
    powerPreference: "high-performance",
  });

  await renderer.init();

  renderer.setPixelRatio(pixelRatioFor(preset.pixelRatio, softwareRenderer));
  const initial = drawingBufferSize(
    canvas.clientWidth || window.innerWidth,
    canvas.clientHeight || window.innerHeight,
    softwareRenderer,
  );
  renderer.setSize(initial.width, initial.height, false);
  renderer.shadowMap.enabled = shadows && preset.shadows;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  renderer.toneMapping = THREE.AgXToneMapping;
  renderer.toneMappingExposure = 1;
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  return {
    renderer,
    backend: detectBackend(renderer),
  };
}

export function detectBackend(renderer: InstanceType<typeof THREE.WebGPURenderer>): RendererBackend {
  const backend = renderer.backend as { isWebGPUBackend?: boolean } | undefined;
  if (backend?.isWebGPUBackend) {
    return "webgpu";
  }
  if (backend) {
    return "webgl2";
  }
  return "unknown";
}

export function resizeRenderer(
  renderer: InstanceType<typeof THREE.WebGPURenderer>,
  camera: THREE.PerspectiveCamera,
  width: number,
  height: number,
  softwareRenderer = false,
  quality: QualityLevel = "medium",
): void {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  renderer.setPixelRatio(pixelRatioFor(graphicsPreset(quality).pixelRatio, softwareRenderer));
  const buffer = drawingBufferSize(safeWidth, safeHeight, softwareRenderer);
  renderer.setSize(buffer.width, buffer.height, false);
  camera.aspect = safeWidth / safeHeight;
  camera.updateProjectionMatrix();
}

function pixelRatioFor(presetRatio: number, softwareRenderer: boolean): number {
  if (softwareRenderer) {
    return 1;
  }
  return Math.min(window.devicePixelRatio, presetRatio, RENDER.maxPixelRatio);
}

function drawingBufferSize(
  width: number,
  height: number,
  softwareRenderer: boolean,
): { width: number; height: number } {
  if (!softwareRenderer) {
    return { width, height };
  }
  const scale = Math.min(1, RENDER.softwareMaxWidth / width, RENDER.softwareMaxHeight / height);
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}
