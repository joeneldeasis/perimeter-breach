import { MOVE, PLAYER } from "../../../src/shared/constants.js";
import type { Vec3 } from "../../../src/shared/math.js";
import type { MoveIntent, Stance } from "../../../src/shared/types.js";
import {
  integrateMovement,
  type MoveState,
} from "../../../src/engine/player/movement.js";

export interface MoveAuthorityState {
  move: MoveState;
  position: Vec3;
  yaw: number;
  pitch: number;
  groundedY: number;
}

const ARENA_HALF = 22;

export function createMoveAuthority(spawn: Vec3, yaw: number): MoveAuthorityState {
  return {
    move: {
      velocity: { x: 0, y: 0, z: 0 },
      grounded: true,
      stance: "stand",
    },
    position: { ...spawn },
    yaw,
    pitch: 0,
    groundedY: spawn.y,
  };
}

export function tickMoveAuthority(
  state: MoveAuthorityState,
  intent: MoveIntent,
  yaw: number,
  pitch: number,
  dt: number,
  speedScale = 1,
): void {
  state.yaw = yaw;
  state.pitch = pitch;
  const savedScale = speedScale;
  integrateMovement(state.move, intent, yaw, dt, savedScale);
  state.position.x += state.move.velocity.x * dt;
  state.position.y += state.move.velocity.y * dt;
  state.position.z += state.move.velocity.z * dt;

  if (state.position.y <= state.groundedY) {
    state.position.y = state.groundedY;
    state.move.velocity.y = 0;
    state.move.grounded = true;
  } else {
    state.move.grounded = false;
  }

  state.position.x = clamp(state.position.x, -ARENA_HALF, ARENA_HALF);
  state.position.z = clamp(state.position.z, -ARENA_HALF, ARENA_HALF);

  state.move.stance = intent.crouch ? "crouch" : "stand";
}

export function eyeHeight(stance: Stance): number {
  return stance === "crouch" ? PLAYER.crouchEye : PLAYER.standEye;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}