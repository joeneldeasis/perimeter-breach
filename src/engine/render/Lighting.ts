import { RENDER } from "../../shared/constants";
import type { QualityLevel } from "../../shared/types";
import * as THREE from "three/webgpu";

export function createLighting(quality: QualityLevel): THREE.Group {
  const group = new THREE.Group();
  group.name = "lighting";

  const hemi = new THREE.HemisphereLight(0xd7e4f2, 0x6a5d4c, quality === "low" ? 1.15 : 0.95);
  group.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, quality === "low" ? 1.55 : 1.85);
  sun.position.set(18, 28, 10);
  sun.castShadow = quality !== "low";
  const size = RENDER.shadowMapSize[quality];
  sun.shadow.mapSize.set(size, size);
  sun.shadow.camera.near = 2;
  sun.shadow.camera.far = 90;
  sun.shadow.camera.left = -40;
  sun.shadow.camera.right = 40;
  sun.shadow.camera.top = 40;
  sun.shadow.camera.bottom = -40;
  sun.shadow.bias = -0.00025;
  group.add(sun);
  group.add(sun.target);

  const fill = new THREE.DirectionalLight(0xb7c8dc, 0.55);
  fill.position.set(-16, 12, -12);
  group.add(fill);

  const bounce = new THREE.AmbientLight(0x8d8478, 0.28);
  group.add(bounce);

  return group;
}

export function applyAtmosphere(scene: THREE.Scene): void {
  scene.background = new THREE.Color(0x8aa0b5);
  scene.fog = new THREE.Fog(0x8aa0b5, 42, 110);
}
