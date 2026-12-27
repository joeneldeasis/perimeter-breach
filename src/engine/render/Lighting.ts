import { RENDER } from "../../shared/constants";
import type { QualityLevel } from "../../shared/types";
import * as THREE from "three/webgpu";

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
  const group = new THREE.Group();
  group.name = "lighting";

  const hemi = new THREE.HemisphereLight(
    config?.hemiSky ?? 0xd7e4f2,
    config?.hemiGround ?? 0x6a5d4c,
    quality === "low" ? 1.15 : 0.95,
  );
  group.add(hemi);

  const sun = new THREE.DirectionalLight(
    config?.sunColor ?? 0xfff1d6,
    quality === "low" ? (config?.sunIntensity ?? 1.55) * 0.85 : (config?.sunIntensity ?? 1.85),
  );
  const sunPosition = config?.sunPosition ?? [18, 28, 10];
  sun.position.set(sunPosition[0], sunPosition[1], sunPosition[2]);
  sun.castShadow = quality !== "low";
  const size = RENDER.shadowMapSize[quality];
  const extent = config?.shadowExtent ?? 40;
  sun.shadow.mapSize.set(size, size);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = Math.max(90, extent * 2.4);
  sun.shadow.camera.left = -extent;
  sun.shadow.camera.right = extent;
  sun.shadow.camera.top = extent;
  sun.shadow.camera.bottom = -extent;
  sun.shadow.bias = -0.0003;
  sun.shadow.normalBias = 0.03;
  group.add(sun);
  group.add(sun.target);

  const fill = new THREE.DirectionalLight(0xb7c8dc, 0.42);
  fill.position.set(-16, 12, -12);
  group.add(fill);

  const bounce = new THREE.AmbientLight(0x8d8478, 0.22);
  group.add(bounce);

  return group;
}

export function applyMapAtmosphere(scene: THREE.Scene, config?: MapLightingConfig): void {
  const sky = config?.sky ?? 0x8aa0b5;
  const fog = config?.fog ?? sky;
  scene.background = new THREE.Color(sky);
  scene.fog = new THREE.Fog(fog, config?.fogNear ?? 42, config?.fogFar ?? 110);
}

export function applyAtmosphere(scene: THREE.Scene): void {
  applyMapAtmosphere(scene);
}
