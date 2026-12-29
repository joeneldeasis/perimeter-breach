import { MOVE } from "../../shared/constants";
import { length2, type Vec3 } from "../../shared/math";
import type { MoveIntent, Stance } from "../../shared/types";

export interface MoveState {
  velocity: Vec3;
  grounded: boolean;
  stance: Stance;
}

export function wishSpeedFor(intent: MoveIntent, stance: Stance): number {
  if (stance === "crouch") {
    return MOVE.crouchSpeed;
  }
  if (intent.walk) {
    return MOVE.walkSpeed;
  }
  return MOVE.maxSpeed;
}

export function wishDirection(
  intent: MoveIntent,
  yaw: number,
): { x: number; z: number; length: number } {
  const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };
  let x = forward.x * intent.forward + right.x * intent.strafe;
  let z = forward.z * intent.forward + right.z * intent.strafe;
  const length = length2(x, z);
  if (length > 1e-6) {
    x /= length;
    z /= length;
  }
  return { x, z, length: Math.min(1, length) };
}

export function applyFriction(velocity: Vec3, dt: number, grounded: boolean): void {
  if (!grounded) {
    return;
  }

  const speed = length2(velocity.x, velocity.z);
  if (speed < 0.001) {
    velocity.x = 0;
    velocity.z = 0;
    return;
  }

  const control = speed < MOVE.stopSpeed ? MOVE.stopSpeed : speed;
  const drop = control * MOVE.friction * dt;
  const next = Math.max(speed - drop, 0) / speed;
  velocity.x *= next;
  velocity.z *= next;
}

export function accelerate(
  velocity: Vec3,
  wishX: number,
  wishZ: number,
  wishSpeed: number,
  accel: number,
  dt: number,
): void {
  const current = velocity.x * wishX + velocity.z * wishZ;
  const addSpeed = wishSpeed - current;
  if (addSpeed <= 0) {
    return;
  }

  let accelSpeed = accel * dt * wishSpeed;
  if (accelSpeed > addSpeed) {
    accelSpeed = addSpeed;
  }

  velocity.x += accelSpeed * wishX;
  velocity.z += accelSpeed * wishZ;
}

export function airAccelerate(
  velocity: Vec3,
  wishX: number,
  wishZ: number,
  wishSpeed: number,
  dt: number,
): void {
  const cappedWish = Math.min(wishSpeed, MOVE.airSpeedCap);
  accelerate(velocity, wishX, wishZ, cappedWish, MOVE.airAccelerate, dt);
}

export function applyGravity(velocity: Vec3, dt: number, grounded: boolean): void {
  if (grounded && velocity.y <= 0) {
    velocity.y = 0;
    return;
  }
  velocity.y -= MOVE.gravity * dt;
}

export function tryJump(state: MoveState, intent: MoveIntent): boolean {
  if (!intent.jump || !state.grounded || state.stance === "crouch") {
    return false;
  }
  state.velocity.y = MOVE.jumpVelocity;
  state.grounded = false;
  return true;
}

/**
 * Integrates Source-like ground/air movement for one simulation tick.
 * Collision resolution is applied afterwards by the Rapier character controller.
 */
export function integrateMovement(
  state: MoveState,
  intent: MoveIntent,
  yaw: number,
  dt: number,
  speedScale = 1,
): boolean {
  const wish = wishDirection(intent, yaw);
  const wishSpeed = wishSpeedFor(intent, state.stance) * wish.length * Math.max(0.25, speedScale);

  applyFriction(state.velocity, dt, state.grounded);

  if (wish.length > 0) {
    if (state.grounded) {
      const groundAccel = state.stance === "crouch" ? MOVE.crouchAccelerate : MOVE.accelerate;
      accelerate(state.velocity, wish.x, wish.z, wishSpeed, groundAccel, dt);
    } else {
      airAccelerate(state.velocity, wish.x, wish.z, wishSpeed, dt);
    }
  }

  const jumped = tryJump(state, intent);
  applyGravity(state.velocity, dt, state.grounded);
  return jumped;
}
