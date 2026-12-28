import type { QualityLevel } from "../../shared/types";
import { applyMapAtmosphere, createLighting, type MapLightingConfig } from "../render/Lighting";
import * as THREE from "three/webgpu";

export class SceneManager {
  readonly scene: THREE.Scene;
  private readonly lighting: THREE.Group;
  private readonly sun: THREE.DirectionalLight | null;

  constructor(quality: QualityLevel, lighting?: MapLightingConfig, shadows = true, fog = true) {
    this.scene = new THREE.Scene();
    applyMapAtmosphere(this.scene, lighting, fog);
    this.lighting = createLighting(quality, lighting);
    this.scene.add(this.lighting);
    this.sun =
      (this.lighting.children.find((child) => child instanceof THREE.DirectionalLight && child.castShadow) as
        | THREE.DirectionalLight
        | undefined) ?? null;
    this.setShadows(shadows && quality !== "low");
  }

  setShadows(enabled: boolean): void {
    if (this.sun) {
      this.sun.castShadow = enabled;
    }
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
