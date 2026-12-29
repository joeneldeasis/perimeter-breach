import { RENDER } from "../../shared/constants";
import type { QualityLevel } from "../../shared/types";
import * as THREE from "three/webgpu";
import { graphicsPreset } from "./GraphicsPresets";

export interface MapLightingConfig {
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
  shadowExtent?: number;
}

export function createLighting(quality: QualityLevel, config?: MapLightingConfig): THREE.Group {
  const preset = graphicsPreset(quality);
  const group = new THREE.Group();
  group.name = "lighting";

  const hemi = new THREE.HemisphereLight(
    config?.hemiSky ?? 0xd7e4f2,
    config?.hemiGround ?? 0x6a5d4c,
    quality === "low" ? 0.36 : 0.22,
  );
  group.add(hemi);

  const sun = new THREE.DirectionalLight(
    config?.sunColor ?? 0xfff1d6,
    quality === "low"
      ? (config?.sunIntensity ?? 1.55) * 0.92
      : quality === "ultra"
        ? (config?.sunIntensity ?? 1.85) * 1.04
        : (config?.sunIntensity ?? 1.85),
  );
  const sunPosition = config?.sunPosition ?? [18, 28, 10];
  sun.position.set(sunPosition[0], sunPosition[1], sunPosition[2]);
  sun.castShadow = preset.shadows;
  const size = preset.shadowMapSize || RENDER.shadowMapSize[quality];
  const extent = config?.shadowExtent ?? 40;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = Math.max(90, extent * 2.4);
  sun.shadow.camera.left = -extent;
  sun.shadow.camera.right = extent;
  sun.shadow.camera.top = extent;
  sun.shadow.camera.bottom = -extent;
  sun.shadow.bias = -0.00025;
  sun.shadow.normalBias = 0.028;
  sun.shadow.radius = preset.shadowRadius;
  group.add(sun);
  group.add(sun.target);

  const fill = new THREE.DirectionalLight(0xb7c8dc, quality === "low" ? 0.24 : 0.14);
  fill.position.set(-16, 12, -12);
  group.add(fill);

  const bounce = new THREE.AmbientLight(0x8d8478, quality === "low" ? 0.1 : 0.05);
  group.add(bounce);

  return group;
}

export function applyMapAtmosphere(scene: THREE.Scene, config?: MapLightingConfig, fogEnabled = true): void {
  const sky = config?.sky ?? 0x8aa0b5;
  const fog = config?.fog ?? sky;
  scene.background = new THREE.Color(sky);
  if (!fogEnabled) {
    scene.fog = null;
    return;
  }
  const far = config?.fogFar ?? 110;
  scene.fog = new THREE.FogExp2(fog, 1.35 / Math.max(24, far));
}

export function applyAtmosphere(scene: THREE.Scene): void {
  applyMapAtmosphere(scene);
}
