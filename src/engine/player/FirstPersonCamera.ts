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

  sync(position: { x: number; y: number; z: number }, eyeHeight: number): void {
    this.camera.position.set(position.x, position.y + eyeHeight, position.z);
    this.camera.rotation.order = "YXZ";
    this.camera.rotation.y = this.yaw;
    this.camera.rotation.x = this.pitch;
  }
}
