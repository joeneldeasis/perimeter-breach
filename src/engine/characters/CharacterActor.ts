import * as THREE from "three/webgpu";
import { clone as cloneSkinned } from "three/addons/utils/SkeletonUtils.js";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import {
  createAnimationPose,
  stepAnimation,
  type AnimationInput,
  type AnimationPose,
} from "../../shared/animation";
import type { PistolModel } from "../weapons/createPistolModel";
import type { WeaponDefinition } from "../weapons/WeaponDefinition";
import { EngineError } from "../core/EngineError";
import { hideHelperMeshes } from "./FirstPersonHands";

interface LodRig {
  root: THREE.Object3D;
  mixer: THREE.AnimationMixer;
  actions: Map<string, THREE.AnimationAction>;
}

export class CharacterActor {
  readonly root = new THREE.Group();
  private readonly lods: LodRig[] = [];
  private pose: AnimationPose = createAnimationPose();
  private weapon: THREE.Object3D | null = null;
  private pistol: PistolModel | null = null;
  private lodIndex = 0;
  private mixerAccum = 0;

  constructor(lods: GLTF[], weapon: WeaponDefinition | null, pistol: PistolModel | null) {
    this.pistol = pistol;
    lods.forEach((gltf, index) => {
      const root = cloneSkinned(gltf.scene);
      hideHelperMeshes(root);
      root.visible = index === 0;
      this.root.add(root);
      const mixer = new THREE.AnimationMixer(root);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip);
        action.enabled = true;
        action.setEffectiveWeight(clip.name === "idle" || clip.name === "hold" ? 1 : 0);
        action.play();
        actions.set(clip.name, action);
      }
      this.lods.push({ root, mixer, actions });
      this.applyPose(this.lods[index], this.pose, 1);
    });
    if (weapon) {
      this.attachWeapon(weapon);
    }
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.castShadow = true;
        object.receiveShadow = true;
        object.frustumCulled = true;
      }
    });
  }

  setWeapon(definition: WeaponDefinition, pistol: PistolModel | null = this.pistol): void {
    this.pistol = pistol;
    this.attachWeapon(definition);
  }

  update(dt: number, input: AnimationInput, cameraPosition: THREE.Vector3): AnimationPose {
    this.pose = stepAnimation(this.pose, input, dt);
    const distance = this.root.position.distanceTo(cameraPosition);
    this.lodIndex = distance > 28 ? 2 : distance > 14 ? 1 : 0;
    this.lods.forEach((lod, index) => {
      lod.root.visible = index === this.lodIndex;
    });

    const updateRate = this.lodIndex === 0 ? 1 : this.lodIndex === 1 ? 2 : 4;
    this.mixerAccum += dt;
    if (this.mixerAccum * 60 < updateRate && this.lodIndex > 0) {
      return this.pose;
    }
    const step = this.mixerAccum;
    this.mixerAccum = 0;

    const lod = this.lods[this.lodIndex];
    if (lod) {
      this.applyPose(lod, this.pose, step);
      lod.mixer.update(step);
    }
    this.syncWeapon();
    return this.pose;
  }

  animationPose(): AnimationPose {
    return this.pose;
  }

  boneWorld(name: string): THREE.Vector3 | null {
    const bone = this.lods[this.lodIndex]?.root.getObjectByName(name);
    if (!bone) {
      return null;
    }
    const world = new THREE.Vector3();
    bone.getWorldPosition(world);
    return world;
  }

  dispose(): void {
    for (const lod of this.lods) {
      lod.mixer.stopAllAction();
    }
    this.root.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        object.geometry.dispose();
      }
    });
  }

  private applyPose(lod: LodRig, pose: AnimationPose, dt: number): void {
    const fade = Math.min(1, dt / 0.18);
    for (const [name, action] of lod.actions) {
      const target =
        name === pose.locomotion || name === pose.upper || (name === "hold" && pose.upper !== "hold")
          ? name === "hold" && pose.upper !== "hold"
            ? 0.35
            : 1
          : 0;
      const next = THREE.MathUtils.lerp(action.getEffectiveWeight(), target, pose.blend < 1 ? Math.max(fade, pose.blend) : fade);
      action.setEffectiveWeight(next);
      if (name === "shoot" && pose.upper === "shoot") {
        action.setLoop(THREE.LoopOnce, 1);
        action.clampWhenFinished = false;
      }
    }
  }

  private attachWeapon(definition: WeaponDefinition): void {
    if (this.weapon) {
      this.weapon.parent?.remove(this.weapon);
    }
    if (!this.pistol) {
      throw new EngineError("asset_load", `Production pistol is required for ${definition.id}.`);
    }
    const model = cloneWeapon(this.pistol);
    model.root.scale.setScalar(1);
    model.root.rotation.set(0, 0, 0);
    this.weapon = model.root;
    this.syncWeapon();
  }

  private syncWeapon(): void {
    if (!this.weapon) {
      return;
    }
    const hand =
      this.lods[this.lodIndex]?.root.getObjectByName("weapon") ??
      this.lods[this.lodIndex]?.root.getObjectByName("hand_R") ??
      this.lods[this.lodIndex]?.root.getObjectByName("Bip01_R_Hand") ??
      this.lods[this.lodIndex]?.root.getObjectByName("Bip01 R Hand");
    if (!hand) {
      return;
    }
    if (this.weapon.parent !== hand) {
      hand.add(this.weapon);
    }
    this.weapon.position.set(0.04, 0.02, 0.08);
  }
}

function cloneWeapon(source: PistolModel): PistolModel {
  const root = source.root.clone(true);
  const slide = root.getObjectByName("slide") ?? root.getObjectByName("service_pistol_slide_a");
  const magazine = root.getObjectByName("magazine") ?? root.getObjectByName("service_pistol_magazine_loaded");
  const muzzle = root.getObjectByName("muzzle");
  const eject = root.getObjectByName("eject");
  if (!slide || !magazine || !muzzle || !eject) {
    throw new EngineError("asset_load", "Cloned production pistol is missing attachment nodes.");
  }
  return { root: root as THREE.Group, slide, magazine, muzzle, eject };
}
