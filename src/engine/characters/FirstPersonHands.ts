import * as THREE from "three/webgpu";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";

export class FirstPersonHands {
  readonly root = new THREE.Group();
  private mixer: THREE.AnimationMixer | null = null;
  private actions = new Map<string, THREE.AnimationAction>();
  private current = "idle";

  attach(gltf: GLTF): void {
    const model = cloneSkinned(gltf.scene);
    this.root.add(model);
    this.mixer = new THREE.AnimationMixer(model);
    for (const clip of gltf.animations) {
      const action = this.mixer.clipAction(clip);
      action.play();
      action.setEffectiveWeight(clip.name === "idle" ? 1 : 0);
      this.actions.set(clip.name, action);
    }
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.frustumCulled = false;
      }
    });
  }

  update(dt: number, state: { fire: number; reload: number }): void {
    if (!this.mixer) {
      return;
    }
    const next = state.reload > 0 ? "reload" : state.fire > 0.02 ? "shoot" : "idle";
    if (next !== this.current) {
      this.actions.get(this.current)?.fadeOut(0.12);
      this.actions.get(next)?.reset().fadeIn(0.12).play();
      this.current = next;
    }
    this.mixer.update(dt);
  }
}
