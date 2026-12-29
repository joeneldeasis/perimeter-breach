import type { Stance } from "../../shared/types";
import type { WeaponDefinition } from "./WeaponDefinition";

export interface AccuracyState {
  speed: number;
  grounded: boolean;
  stance: Stance;
  walking: boolean;
  aiming?: boolean;
}

export function currentSpread(definition: WeaponDefinition, state: AccuracyState): number {
  const spread = definition.spread;
  let value: number;
  if (!state.grounded) {
    value = spread.air;
  } else if (state.stance === "crouch") {
    value = state.speed > 0.4 ? spread.crouch * 1.35 : spread.crouch;
  } else if (state.walking) {
    value = spread.walk;
  } else if (state.speed > 1.2) {
    value = spread.move;
  } else {
    value = spread.base;
  }
  if (state.aiming && definition.aim?.enabled) {
    value *= definition.aim.spreadMultiplier;
  }
  return value;
}

export function applySpread(
  direction: { x: number; y: number; z: number },
  spread: number,
  random: () => number = Math.random,
): { x: number; y: number; z: number } {
  const yaw = (random() * 2 - 1) * spread;
  const pitch = (random() * 2 - 1) * spread;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const cp = Math.cos(pitch);
  const sp = Math.sin(pitch);
  const x = direction.x * cy + direction.z * sy;
  const z = direction.z * cy - direction.x * sy;
  const y = direction.y * cp - z * sp;
  const z2 = z * cp + direction.y * sp;
  const length = Math.hypot(x, y, z2) || 1;
  return { x: x / length, y: y / length, z: z2 / length };
}

export function lookDirection(yaw: number, pitch: number): { x: number; y: number; z: number } {
  const cp = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cp,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cp,
  };
}