import * as THREE from "three/webgpu";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { FirstPersonHands } from "../characters/FirstPersonHands";
import { createWeaponModel, type WeaponModel } from "./createWeaponModel";
import type { WeaponDefinition } from "./WeaponDefinition";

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
  private swayX = 0;
  private swayY = 0;
  private idleTime = 0;
  private fireKick = 0;
  private flashLife = 0;

  constructor(aspect: number) {
    this.camera = new THREE.PerspectiveCamera(58, aspect, 0.01, 4);
    const key = new THREE.DirectionalLight(0xfff4e4, 2.8);
    key.position.set(0.35, 0.9, 0.7);
    const rim = new THREE.DirectionalLight(0xb9d4ff, 1.1);
    rim.position.set(-0.6, 0.3, 0.2);
    const fill = new THREE.HemisphereLight(0xe8eef6, 0x4a4036, 1.25);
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
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  show(definition: WeaponDefinition): void {
    if (this.active) {
      this.scene.remove(this.active.root);
    }
    let model = this.models.get(definition.id);
    if (!model) {
      model = createWeaponModel(definition);
      this.models.set(definition.id, model);
    }
    this.active = model;
    this.camera.fov = definition.viewmodel.fov;
    this.camera.updateProjectionMatrix();
    model.root.scale.setScalar(definition.viewmodel.scale);
    this.scene.add(model.root);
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

    const equipDrop = (1 - state.equip) * 0.28;
    const equipTilt = (1 - state.equip) * 0.55;
    const reloadTilt = state.reload > 0 ? Math.sin(state.reload * Math.PI) : 0;
    const idle = Math.sin(this.idleTime * 1.7) * 0.004;
    const idleYaw = Math.sin(this.idleTime * 1.1) * 0.01;
    this.active.root.position.set(
      0.16 + this.swayX + state.recoilYaw * 0.4,
      -0.14 - equipDrop + idle + this.swayY - state.recoilPitch * 0.35,
      -0.32 + this.fireKick * 0.03,
    );
    this.active.root.rotation.set(
      0.04 + this.fireKick * 0.12 + reloadTilt * 0.45 + equipTilt + state.recoilPitch * 1.4,
      0.18 + this.swayX * 1.4 + idleYaw + state.recoilYaw,
      reloadTilt * -0.35,
    );
    this.active.slide.position.z = this.fireKick * 0.028;
    this.active.magazine.position.y = -0.07 - reloadTilt * 0.09;
    this.hands.root.position.copy(this.active.root.position);
    this.hands.root.rotation.copy(this.active.root.rotation);
    this.hands.root.scale.setScalar(1.15);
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
