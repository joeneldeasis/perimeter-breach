import type { QualityLevel } from "../../shared/types";
import { applyMapAtmosphere, createLighting, type MapLightingConfig } from "../render/Lighting";
import * as THREE from "three/webgpu";

export class SceneManager {
  readonly scene: THREE.Scene;
  private readonly lighting: THREE.Group;

  constructor(quality: QualityLevel, lighting?: MapLightingConfig) {
    this.scene = new THREE.Scene();
    applyMapAtmosphere(this.scene, lighting);
    this.lighting = createLighting(quality, lighting);
    this.scene.add(this.lighting);
  }

  add(object: THREE.Object3D): void {
    this.scene.add(object);
  }

  remove(object: THREE.Object3D): void {
    this.scene.remove(object);
  }

  dispose(): void {
    this.scene.traverse((object) => {
      if (object instanceof THREE.Light && "dispose" in object) {
        const light = object as THREE.Light & { dispose?: () => void };
        light.dispose?.();
      }
    });
    this.scene.clear();
  }
}
