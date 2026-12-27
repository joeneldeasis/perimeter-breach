import { CAMERA } from "../../shared/constants";
import { clamp } from "../../shared/math";
import type { GameSettings } from "../../shared/types";
import * as THREE from "three/webgpu";

const LOOK_SCALE = 0.0022;
const MAX_PITCH = Math.PI / 2 - 0.02;

export class FirstPersonCamera {
  readonly camera: THREE.PerspectiveCamera;
  yaw = 0;
  pitch = 0;

  constructor(aspect: number, fov: number) {
    this.camera = new THREE.PerspectiveCamera(fov, aspect, CAMERA.near, CAMERA.far);
  }

  applyLook(dx: number, dy: number, settings: GameSettings): void {
    this.yaw -= dx * LOOK_SCALE * settings.sensitivity;
    const pitchDelta = dy * LOOK_SCALE * settings.sensitivity;
    this.pitch += settings.invertY ? pitchDelta : -pitchDelta;
    this.pitch = clamp(this.pitch, -MAX_PITCH, MAX_PITCH);
  }

  setFov(fov: number): void {
    this.camera.fov = fov;
    this.camera.updateProjectionMatrix();
  }

  setDeathView(position: { x: number; y: number; z: number }, yaw: number): void {
    const backX = Math.sin(yaw);
    const backZ = Math.cos(yaw);
    this.camera.position.set(position.x + backX * 3.2, position.y + 2.1, position.z + backZ * 3.2);
    this.camera.lookAt(position.x, position.y + 1.1, position.z);
  }

  sync(
    position: { x: number; y: number; z: number },
    eyeHeight: number,
    bobX = 0,
    bobY = 0,
    recoilPitch = 0,
    recoilYaw = 0,
  ): void {
    const rightX = Math.cos(this.yaw);
    const rightZ = -Math.sin(this.yaw);
    this.camera.position.set(
      position.x + rightX * bobX,
      position.y + eyeHeight + bobY,
      position.z + rightZ * bobX,
    );
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw + recoilYaw;
    this.camera.rotation.x = clamp(this.pitch + recoilPitch, -MAX_PITCH, MAX_PITCH);
  }
}
