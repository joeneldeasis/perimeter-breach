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
  private readonly handsBase = new THREE.Vector3(0.16, -1.28, -0.28);
  private readonly pistolBase = new THREE.Vector3(0.14, -0.14, -0.4);
  private swayX = 0;
  private swayY = 0;
  private idleTime = 0;
  private fireKick = 0;
  private flashLife = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.01, 4);
    const key = new THREE.DirectionalLight(0xfff4e4, 2.2);
    key.position.set(0.35, 0.9, 0.7);
    const rim = new THREE.DirectionalLight(0xb9d4ff, 0.7);
    rim.position.set(-0.6, 0.3, 0.2);
    const fill = new THREE.HemisphereLight(0xe8eef6, 0x4a4036, 0.55);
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
    this.hands.root.rotation.set(0.05, Math.PI, 0);
    this.hands.root.scale.setScalar(1);
    this.alignHandsToPistol();
  }

  attachPistol(model: WeaponModel): void {
    this.models.set("kestrel", model);
    this.models.set("needle", model);
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  show(definition: WeaponDefinition): void {
    if (this.active) {
      this.scene.remove(this.active.root);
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
    model.root.scale.setScalar(definition.viewmodel.scale);
    this.scene.add(model.root);
    this.alignHandsToPistol();
  }

  notifyFire(): void {
    this.fireKick = 1;
    this.flashLife = 0.05;
    this.ejectShell();
  }

  update(
    dt: number,
    lookDx: number,
    lookDy: number,
    state: {
      equip: number;
      reload: number;
      definition: WeaponDefinition | null;
      recoilPitch: number;
      recoilYaw: number;
    },
  ): void {
    this.idleTime += dt;
    this.fireKick = Math.max(0, this.fireKick - dt * 8);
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
    const equipTilt = (1 - state.equip) * 0.35;
    const reloadTilt = state.reload > 0 ? Math.sin(state.reload * Math.PI) : 0;
    const idle = Math.sin(this.idleTime * 1.7) * 0.004;
    const idleYaw = Math.sin(this.idleTime * 1.1) * 0.01;
    this.active.root.position.set(
      this.pistolBase.x + this.swayX + state.recoilYaw * 0.4,
      this.pistolBase.y - equipDrop + idle + this.swayY - state.recoilPitch * 0.35,
      this.pistolBase.z + this.fireKick * 0.03,
    );
    this.active.root.rotation.set(
      0.02 + this.fireKick * 0.12 + reloadTilt * 0.45 + equipTilt + state.recoilPitch * 1.4,
      Math.PI / 2 + this.swayX * 1.4 + idleYaw + state.recoilYaw,
      reloadTilt * -0.35,
    );
    this.active.slide.position.copy(this.slideRest);
    this.active.slide.position.x += this.fireKick * 0.028;
    this.active.magazine.position.copy(this.magazineRest);
    this.active.magazine.position.y -= reloadTilt * 0.09;
    this.hands.root.position.set(
      this.handsBase.x + this.swayX,
      this.handsBase.y - equipDrop + idle + this.swayY,
      this.handsBase.z + this.fireKick * 0.03,
    );
    this.hands.root.rotation.set(0.05 + this.fireKick * 0.08, Math.PI + idleYaw, 0);
    this.hands.update(dt, { fire: this.fireKick, reload: state.reload });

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

  private alignHandsToPistol(): void {
    if (!this.active) {
      this.hands.root.position.copy(this.handsBase);
      return;
    }
    this.active.root.position.copy(this.pistolBase);
    this.active.root.rotation.set(0.02, Math.PI / 2, 0);
    this.hands.root.position.set(0, 0, 0);
    this.hands.root.rotation.set(0.05, Math.PI, 0);
    this.hands.update(0.05, { fire: 0, reload: 0 });
    this.scene.updateMatrixWorld(true);
    const hand = this.hands.bone("Bip01_R_Hand") ?? this.hands.bone("Bip01 R Hand");
    if (!hand) {
      this.hands.root.position.copy(this.handsBase);
      return;
    }
    const handPos = new THREE.Vector3();
    const gripPos = new THREE.Vector3();
    hand.getWorldPosition(handPos);
    this.active.magazine.getWorldPosition(gripPos);
    this.hands.root.position.copy(gripPos).sub(handPos);
    this.handsBase.copy(this.hands.root.position);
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
