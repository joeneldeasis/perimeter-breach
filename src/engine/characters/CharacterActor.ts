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

const CLIP_SPEED: Record<string, number> = {
  walk_fwd: 2.6,
  walk_back: 2.6,
  walk_left: 2.6,
  walk_right: 2.6,
  run_fwd: 3.75,
  run_back: 2.4,
  run_left: 3.6,
  run_right: 3.6,
  crouch_walk: 1.05,
};

const WEAPON_GRIP = {
  position: new THREE.Vector3(0.0, -0.04, 0.03),
  rotation: new THREE.Euler(1.57, 1.57, -0.25),
};

export class CharacterActor {
  readonly root = new THREE.Group();
  private readonly lods: LodRig[] = [];
  private pose: AnimationPose = createAnimationPose();
  private weapon: THREE.Object3D | null = null;
  private pistol: PistolModel | null = null;
  private weaponAim: THREE.Quaternion | null = null;
  private lodIndex = 0;
  private mixerAccum = 0;
  private lastUpper = "hold";

  constructor(lods: GLTF[], weapon: WeaponDefinition | null, pistol: PistolModel | null) {
    this.pistol = pistol;
    lods.forEach((gltf, index) => {
      const root = cloneSkinned(gltf.scene);
      hideHelperMeshes(root);
      hideBuiltInPistols(root);
      root.visible = index === 0;
      this.root.add(root);
      const mixer = new THREE.AnimationMixer(root);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of gltf.animations) {
        const action = mixer.clipAction(clip);
        action.enabled = true;
        action.setEffectiveWeight(clip.name === "idle" ? 1 : 0);
        action.play();
        actions.set(clip.name, action);
      }
      this.lods.push({ root, mixer, actions });
      this.applyPose(this.lods[index], this.pose, 1, 0);
      mixer.update(0);
      root.updateMatrixWorld(true);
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
    const nextLod = distance > 28 ? 2 : distance > 14 ? 1 : 0;
    const lodChanged = nextLod !== this.lodIndex;
    if (lodChanged) {
      this.copyLodPose(this.lods[this.lodIndex], this.lods[nextLod]);
      this.lodIndex = nextLod;
    }
    this.lods.forEach((lod, index) => {
      lod.root.visible = index === this.lodIndex;
    });

    const updateRate = this.lodIndex === 0 ? 1 : this.lodIndex === 1 ? 2 : 4;
    this.mixerAccum += dt;
    if (!lodChanged && this.mixerAccum * 60 < updateRate && this.lodIndex > 0) {
      this.syncWeapon();
      return this.pose;
    }
    const step = this.mixerAccum;
    this.mixerAccum = 0;

    const lod = this.lods[this.lodIndex];
    if (lod) {
      this.applyPose(lod, this.pose, step, input.speed);
      lod.mixer.update(step);
      this.plantVisual(lod);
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

  private applyPose(lod: LodRig, pose: AnimationPose, dt: number, speed: number): void {
    const fade = Math.min(1, dt / 0.18);
    const standing = pose.locomotion === "idle";
    const baseClip = standing ? standingClip(pose.upper) : pose.locomotion;
    const overlay = !standing && pose.locomotion !== "death" && pose.upper !== "hold" ? pose.upper : null;

    for (const [name, action] of lod.actions) {
      const target = name === baseClip || name === overlay ? 1 : 0;
      const next = THREE.MathUtils.lerp(
        action.getEffectiveWeight(),
        target,
        pose.blend < 1 ? Math.max(fade, pose.blend) : fade,
      );
      action.setEffectiveWeight(next);
      const authored = CLIP_SPEED[name];
      if (authored && speed > 0.2 && name === pose.locomotion) {
        action.timeScale = THREE.MathUtils.clamp(speed / authored, 0.45, 1.85);
      } else {
        action.timeScale = 1;
      }
      if ((name === "shoot" || name === "shoot_full") && pose.upper === "shoot") {
        action.setLoop(THREE.LoopRepeat, Infinity);
      }
    }

    if (pose.upper === "shoot" && this.lastUpper !== "shoot") {
      lod.actions.get(standing ? "shoot_full" : "shoot")?.reset().play();
    }
    if (pose.upper === "reload" && this.lastUpper !== "reload") {
      lod.actions.get(standing ? "reload_full" : "reload")?.reset().play();
    }
    this.lastUpper = pose.upper;
  }

  private copyLodPose(from: LodRig | undefined, to: LodRig | undefined): void {
    if (!from || !to) {
      return;
    }
    for (const [name, source] of from.actions) {
      const target = to.actions.get(name);
      if (!target) {
        continue;
      }
      target.time = source.time;
      target.timeScale = source.timeScale;
      target.setEffectiveWeight(source.getEffectiveWeight());
    }
    to.mixer.update(0);
    to.root.updateMatrixWorld(true);
  }

  private plantVisual(lod: LodRig): void {
    lod.root.position.y = 0;
    const crouching = this.pose.crouch > 0.15 && this.pose.locomotion !== "jump";
    const dying = this.pose.death > 0.2;
    if (!crouching && !dying) {
      return;
    }
    lod.root.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(lod.root);
    const gap = box.min.y - this.root.position.y;
    if (gap > 0.015) {
      lod.root.position.y -= gap * (dying ? 1 : this.pose.crouch);
    }
  }

  private attachWeapon(definition: WeaponDefinition): void {
    if (this.weapon) {
      this.weapon.parent?.remove(this.weapon);
    }
    this.weaponAim = null;
    if (!this.pistol) {
      throw new EngineError("asset_load", `Production pistol is required for ${definition.id}.`);
    }
    const model = cloneWeapon(this.pistol);
    model.root.scale.setScalar(1);
    this.weapon = model.root;
    this.syncWeapon();
  }

  private syncWeapon(): void {
    if (!this.weapon) {
      return;
    }
    const hand =
      this.lods[this.lodIndex]?.root.getObjectByName("Bip01_R_Hand") ??
      this.lods[this.lodIndex]?.root.getObjectByName("Bip01 R Hand");
    if (!hand) {
      return;
    }
    if (this.weapon.parent !== hand) {
      hand.add(this.weapon);
    }
    this.weapon.position.copy(WEAPON_GRIP.position);
    if (!this.weaponAim) {
      this.weapon.rotation.copy(WEAPON_GRIP.rotation);
      this.weapon.updateMatrixWorld(true);
      const world = new THREE.Quaternion();
      const actor = new THREE.Quaternion();
      this.weapon.getWorldQuaternion(world);
      this.root.getWorldQuaternion(actor);
      this.weaponAim = actor.invert().multiply(world);
      return;
    }
    const actor = new THREE.Quaternion();
    const handWorld = new THREE.Quaternion();
    this.root.getWorldQuaternion(actor);
    hand.getWorldQuaternion(handWorld);
    this.weapon.quaternion.copy(handWorld.invert().multiply(actor.multiply(this.weaponAim)));
  }
}

function standingClip(upper: AnimationPose["upper"]): string {
  if (upper === "aim") {
    return "aim_full";
  }
  if (upper === "shoot") {
    return "shoot_full";
  }
  if (upper === "reload") {
    return "reload_full";
  }
  return "idle";
}

function hideBuiltInPistols(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    if (materials.some((material) => /pistol/i.test(material?.name ?? ""))) {
      object.visible = false;
    }
  });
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
