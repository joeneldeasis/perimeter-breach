import { RENDER } from "../../shared/constants";
import type { QualityLevel, RendererBackend } from "../../shared/types";
import * as THREE from "three/webgpu";

export interface RendererHandle {
  renderer: InstanceType<typeof THREE.WebGPURenderer>;
  backend: RendererBackend;
}

export async function createRenderer(
  canvas: HTMLCanvasElement,
  quality: QualityLevel,
  forceWebGL: boolean,
): Promise<RendererHandle> {
  const renderer = new THREE.WebGPURenderer({
    canvas,
    antialias: quality !== "low",
    alpha: false,
    forceWebGL,
    powerPreference: "high-performance",
  });

  await renderer.init();

  renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.maxPixelRatio));
  renderer.setSize(canvas.clientWidth || window.innerWidth, canvas.clientHeight || window.innerHeight, false);
  renderer.shadowMap.enabled = quality !== "low";
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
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
): void {
  const safeWidth = Math.max(1, width);
  const safeHeight = Math.max(1, height);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, RENDER.maxPixelRatio));
  renderer.setSize(safeWidth, safeHeight, false);
  camera.aspect = safeWidth / safeHeight;
  camera.updateProjectionMatrix();
}
