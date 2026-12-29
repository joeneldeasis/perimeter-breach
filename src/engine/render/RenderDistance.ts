import * as THREE from "three/webgpu";
import { CAMERA } from "../../shared/constants";
import type { GraphicsPreset } from "./GraphicsPresets";
import { clamp } from "../../shared/math";

export function applyRenderDistance(
  camera: THREE.PerspectiveCamera,
  scene: THREE.Scene,
  preset: GraphicsPreset,
  userScale: number,
): void {
  const scale = clamp(userScale, 0.65, 1.35);
  const far = preset.renderDistance * scale;
  camera.far = far;
  camera.updateProjectionMatrix();

  if (scene.fog instanceof THREE.FogExp2) {
    const density = preset.fogDensity / Math.max(40, far * 0.55);
    scene.fog.density = density;
  } else if (scene.fog instanceof THREE.Fog) {
    scene.fog.far = far * 0.92;
  }
}

export function defaultRenderDistanceScale(): number {
  return 1;
}

export function nearClip(): number {
  return CAMERA.near;
}