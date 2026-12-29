import * as THREE from "three/webgpu";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { FirstPersonHands } from "../characters/FirstPersonHands";
import type { WeaponModel } from "./createWeaponModel";
import type { WeaponDefinition } from "./WeaponDefinition";
import { EngineError } from "../core/EngineError";

interface Shell {
  mesh: THREE.Mesh;
  velocity: THREE.Vector3;
  life: number;
}

const GRIP_POSITION = new THREE.Vector3(0.012, 0.028, 0.046);
const GRIP_ROTATION = new THREE.Euler(1.42, 1.62, -0.18);

export class Viewmodel {
  readonly scene = new THREE.Scene();
  readonly camera: THREE.PerspectiveCamera;
  private readonly models = new Map<string, WeaponModel>();
  private readonly hands = new FirstPersonHands();
  private readonly shells: Shell[] = [];
  private readonly flash: THREE.Mesh;
  private readonly flashLight: THREE.PointLight;
  private active: WeaponModel | null = null;
  private readonly slideRest = new THREE.Vector3();
  private readonly magazineRest = new THREE.Vector3();
  private readonly handsBase = new THREE.Vector3(0.22, -1.78, -0.4);
  private readonly gripTarget = new THREE.Vector3(0.18, -0.2, -0.5);
  private swayX = 0;
  private swayY = 0;
  private idleTime = 0;
  private fireKick = 0;
  private slideKick = 0;
  private flashLife = 0;
  private seenReloadSerial = 0;
  private reloadHold = 0;
  private reloadHoldFrames = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.01, 4);
    const key = new THREE.DirectionalLight(0xfff1dc, 2.05);
    key.position.set(0.35, 0.9, 0.7);
    const rim = new THREE.DirectionalLight(0xe4d2b4, 0.32);
    rim.position.set(-0.6, 0.3, 0.2);
    const fill = new THREE.HemisphereLight(0xf2e8dc, 0x3f342c, 0.62);
    this.flash = new THREE.Mesh(
      new THREE.SphereGeometry(0.028, 8, 8),
      new THREE.MeshBasicMaterial({
        color: 0xffe2a8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
      }),
    );
    this.flashLight = new THREE.PointLight(0xffd29a, 0, 1.4);
    this.scene.add(key, rim, fill, this.flash, this.flashLight, this.hands.root);
  }

  attachHands(gltf: GLTF): void {
    this.hands.attach(gltf);
    this.hands.root.rotation.set(0.08, Math.PI, 0);
    this.hands.root.scale.setScalar(0.86);
    this.hands.root.position.copy(this.handsBase);
    this.attachActiveToHand();
  }

  attachPistol(model: WeaponModel): void {
    const pistolIds = [
      "kestrel",
      "needle",
      "vanguard",
      "boreal",
      "sting",
      "breachlock",
      "longwatch",
      "cleaver",
    ];
    for (const id of pistolIds) {
      this.models.set(id, model);
    }
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  show(definition: WeaponDefinition): void {
    if (this.active) {
      this.active.root.parent?.remove(this.active.root);
    }
    const model = this.models.get(definition.id) ?? this.models.get("kestrel");
    if (!model) {
      throw new EngineError("asset_load", "Production pistol viewmodel is not loaded.");
    }
    this.active = model;
    this.slideRest.copy(model.slide.position);
    this.magazineRest.copy(model.magazine.position);
    this.camera.fov = definition.viewmodel.fov;
    this.camera.updateProjectionMatrix();
    const profileScale =
      definition.animation.profile === "rifle" || definition.animation.profile === "sniper"
        ? 1.42
        : definition.animation.profile === "shotgun"
          ? 1.24
          : definition.animation.profile === "melee"
            ? 0.72
            : 1.28;
    model.root.scale.setScalar(definition.viewmodel.scale * profileScale);
    model.root.visible = definition.animation.profile !== "melee";
    this.attachActiveToHand();
  }

  notifyThrow(): void {
    this.fireKick = 0.35;
  }

  notifyFire(melee = false): void {
    this.fireKick = melee ? 0.55 : 1;
    this.slideKick = melee ? 0.35 : 1;
    this.flashLife = melee ? 0 : 0.065;
    if (!melee) {
      this.ejectShell();
    }
  }

  update(
    dt: number,
    lookDx: number,
    lookDy: number,
    state: {
      equip: number;
      reload: number;
      reloadSerial?: number;
      definition: WeaponDefinition | null;
      recoilPitch: number;
      recoilYaw: number;
    },
  ): void {
    this.idleTime += dt;
    this.fireKick = Math.max(0, this.fireKick - dt * 9.5);
    this.slideKick = Math.max(0, this.slideKick - dt * 16);
    this.flashLife = Math.max(0, this.flashLife - dt);
    this.updateShells(dt);

    if (!this.active || !state.definition) {
      this.flash.visible = false;
      this.flashLight.intensity = 0;
      return;
    }

    const sway = state.definition.sway;
    this.swayX += (-lookDx * sway.amount * 0.015 - this.swayX) * Math.min(1, sway.recovery * dt);
    this.swayY += (-lookDy * sway.amount * 0.015 - this.swayY) * Math.min(1, sway.recovery * dt);

    const equipDrop = (1 - state.equip) * 0.12;
    const reloadAmount = this.reloadAmount(state.reload, state.reloadSerial ?? 0);
    const reloadTilt = reloadAmount > 0 ? Math.sin(Math.min(1, reloadAmount) * Math.PI) : 0;
    const idle = Math.sin(this.idleTime * 1.7) * 0.004;
    const idleYaw = Math.sin(this.idleTime * 1.1) * 0.01;
    this.hands.root.position.set(
      this.handsBase.x + this.swayX,
      this.handsBase.y - equipDrop + idle + this.swayY,
      this.handsBase.z + this.fireKick * 0.02,
    );
    this.hands.root.rotation.set(0.08, Math.PI + idleYaw + this.swayX * 0.8, 0);
    this.hands.update(dt, { fire: this.fireKick, reload: reloadAmount });
    this.stabilizeGrip(reloadTilt);
    this.attachActiveToHand();
    this.active.root.rotation.set(
      GRIP_ROTATION.x + reloadTilt * 0.22,
      GRIP_ROTATION.y - reloadTilt * 0.08,
      GRIP_ROTATION.z + reloadTilt * 0.28,
    );
    this.active.slide.position.copy(this.slideRest);
    this.active.slide.position.x -= this.slideKick * 0.042 + this.fireKick * 0.022;
    this.active.magazine.position.copy(this.magazineRest);
    this.active.magazine.position.y -= reloadTilt * 0.22;
    this.active.magazine.position.x += reloadTilt * 0.04;
    this.active.magazine.position.z += reloadTilt * 0.05;

    this.active.root.updateMatrixWorld(true);
    const muzzle = this.active.muzzle;
    const world = new THREE.Vector3();
    muzzle.getWorldPosition(world);
    this.flash.position.copy(world);
    this.flashLight.position.copy(world);
    const flashing = this.flashLife > 0;
    this.flash.visible = flashing;
    (this.flash.material as THREE.MeshBasicMaterial).opacity = flashing ? 0.95 : 0;
    this.flash.scale.setScalar(flashing ? 1 + Math.random() * 0.4 : 1);
    this.flashLight.intensity = flashing ? 3.5 : 0;
  }

  dispose(): void {
    for (const shell of this.shells) {
      this.scene.remove(shell.mesh);
      disposeMesh(shell.mesh);
    }
    this.shells.length = 0;
    this.scene.traverse((object) => {
      if (object instanceof THREE.Mesh) {
        disposeMesh(object);
      }
    });
  }

  private reloadAmount(reload: number, serial: number): number {
    if (serial > this.seenReloadSerial) {
      this.seenReloadSerial = serial;
      this.reloadHold = 0.5;
      this.reloadHoldFrames = 2;
    }
    if (reload > 0) {
      this.reloadHold = Math.max(this.reloadHold, reload);
      this.reloadHoldFrames = Math.max(this.reloadHoldFrames, 2);
      return reload;
    }
    if (this.reloadHoldFrames > 0) {
      this.reloadHoldFrames -= 1;
      return Math.max(this.reloadHold, 0.5);
    }
    this.reloadHold = 0;
    return 0;
  }

  private stabilizeGrip(reloadTilt: number): void {
    const hand = this.hands.bone("Bip01 R Hand") ?? this.hands.bone("Bip01_R_Hand");
    if (!hand) {
      return;
    }
    this.hands.root.updateMatrixWorld(true);
    const current = new THREE.Vector3();
    hand.getWorldPosition(current);
    this.hands.root.position.x += this.gripTarget.x - current.x;
    this.hands.root.position.y += this.gripTarget.y - current.y - reloadTilt * 0.02 - this.fireKick * 0.008;
    this.hands.root.position.z += this.gripTarget.z - current.z;
  }

  private attachActiveToHand(): void {
    if (!this.active) {
      return;
    }
    const hand = this.hands.bone("Bip01 R Hand") ?? this.hands.bone("Bip01_R_Hand");
    if (!hand) {
      if (this.active.root.parent !== this.scene) {
        this.scene.add(this.active.root);
      }
      return;
    }
    if (this.active.root.parent !== hand) {
      hand.add(this.active.root);
    }
    this.active.root.position.copy(GRIP_POSITION);
    this.active.root.rotation.copy(GRIP_ROTATION);
  }

  private ejectShell(): void {
    if (!this.active) {
      return;
    }
    const shell = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0035, 0.0035, 0.014, 8),
      new THREE.MeshStandardMaterial({ color: 0xc6a15a, metalness: 0.85, roughness: 0.28 }),
    );
    this.active.root.updateMatrixWorld(true);
    const origin = new THREE.Vector3();
    this.active.eject.getWorldPosition(origin);
    shell.position.copy(origin);
    shell.rotation.z = Math.PI / 2;
    this.scene.add(shell);
    this.shells.push({
      mesh: shell,
      velocity: new THREE.Vector3(0.55 + Math.random() * 0.25, 0.7 + Math.random() * 0.2, 0.15),
      life: 0.9,
    });
  }

  private updateShells(dt: number): void {
    for (let i = this.shells.length - 1; i >= 0; i -= 1) {
      const shell = this.shells[i];
      shell.life -= dt;
      shell.velocity.y -= 4.2 * dt;
      shell.mesh.position.addScaledVector(shell.velocity, dt);
      shell.mesh.rotation.x += dt * 14;
      shell.mesh.rotation.y += dt * 9;
      if (shell.life <= 0) {
        this.scene.remove(shell.mesh);
        disposeMesh(shell.mesh);
        this.shells.splice(i, 1);
      }
    }
  }
}

function disposeMesh(mesh: THREE.Mesh): void {
  mesh.geometry.dispose();
  const material = mesh.material;
  if (Array.isArray(material)) {
    material.forEach((entry) => entry.dispose());
  } else {
    material.dispose();
  }
}
