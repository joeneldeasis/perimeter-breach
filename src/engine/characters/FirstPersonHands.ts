import * as THREE from "three/webgpu";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export class FirstPersonHands {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = "hold";
  private model: THREE.Object3D | null = null;

  attach(gltf: GLTF): void {
    const model = cloneSkinned(gltf.scene);
    hideHelperMeshes(model);
    this.model = model;
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const action = this.mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(0);
      this.actions.set(clip.name, action);
    }
    this.current = this.actions.has("hold") ? "hold" : "idle";
    this.actions.get(this.current)?.setEffectiveWeight(1);
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.frustumCulled = false;
      }
    });
    this.mixer.update(0.05);
    this.root.updateMatrixWorld(true);
  }

  bone(name: string): THREE.Object3D | null {
    return this.model?.getObjectByName(name) ?? this.root.getObjectByName(name) ?? null;
  }

  update(dt: number, state: { fire: number; reload: number }): void {
    if (!this.mixer) {
      return;
    }
    const next = this.actions.has("hold") ? "hold" : "idle";
    if (next !== this.current) {
      this.actions.get(this.current)?.fadeOut(0.12);
      this.actions.get(next)?.reset().fadeIn(0.12).play();
      this.current = next;
    }
    this.mixer.update(Math.min(dt, 1 / 30));
    void state;
  }
}

export function hideHelperMeshes(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (object instanceof THREE.Mesh && /icosphere/i.test(object.name)) {
      object.visible = false;
    }
  });
}
