import type { CombatTeam } from "../combat";
import type { Vec3 } from "../math";

export type BotBehavior =
  | "patrol"
  | "engage"
  | "pursue"
  | "cover"
  | "reload"
  | "retreat"
  | "dead";

export interface BehaviorInput {
  alive: boolean;
  health: number;
  magazine: number;
  reserve: number;
  reloading: boolean;
  hasLos: boolean;
  hasTarget: boolean;
  hasLastKnown: boolean;
  recentlyHurt: boolean;
  allyContact: boolean;
}

export function chooseBehavior(input: BehaviorInput): BotBehavior {
  if (!input.alive) {
    return "dead";
  }
  if (input.health <= 35 && (input.hasTarget || input.recentlyHurt)) {
    return "retreat";
  }
  if (input.magazine <= 0 && input.reserve > 0) {
    return "reload";
  }
  if (input.hasLos && input.hasTarget) {
    return input.magazine <= 3 ? "cover" : "engage";
  }
  if (input.hasLastKnown || input.allyContact) {
    return "pursue";
  }
  if (input.reloading) {
    return "reload";
  }
  return "patrol";
}

export function selectTarget(
  selfId: string,
  selfTeam: CombatTeam,
  selfPosition: Vec3,
  candidates: Array<{ id: string; team: CombatTeam; alive: boolean; position: Vec3; visible: boolean }>,
  freeForAll = false,
): string | null {
  let best: { id: string; score: number } | null = null;
  for (const candidate of candidates) {
    if (!candidate.alive || candidate.id === selfId || (!freeForAll && candidate.team === selfTeam)) {
      continue;
    }
    const distance = Math.hypot(
      candidate.position.x - selfPosition.x,
      candidate.position.z - selfPosition.z,
    );
    const score = (candidate.visible ? 0 : 40) + distance;
    if (!best || score < best.score) {
      best = { id: candidate.id, score };
    }
  }
  return best?.id ?? null;
}

export function inFieldOfView(
  yaw: number,
  from: Vec3,
  to: Vec3,
  fovDegrees: number,
): boolean {
  const dx = to.x - from.x;
  const dz = to.z - from.z;
  const length = Math.hypot(dx, dz);
  if (length < 0.001) {
    return true;
  }
  const forwardX = -Math.sin(yaw);
  const forwardZ = -Math.cos(yaw);
  const dot = (dx / length) * forwardX + (dz / length) * forwardZ;
  const angle = Math.acos(Math.min(1, Math.max(-1, dot)));
  return angle <= (fovDegrees * Math.PI) / 360;
}

export function applyAimError(
  direction: Vec3,
  aimError: number,
  random: () => number = Math.random,
): Vec3 {
  const yaw = (random() * 2 - 1) * aimError;
  const pitch = (random() * 2 - 1) * aimError * 0.7;
  const cy = Math.cos(yaw);
  const sy = Math.sin(yaw);
  const pitched = {
    x: direction.x,
    y: direction.y + pitch,
    z: direction.z,
  };
  const rotated = {
    x: pitched.x * cy + pitched.z * sy,
    y: pitched.y,
    z: -pitched.x * sy + pitched.z * cy,
  };
  const length = Math.hypot(rotated.x, rotated.y, rotated.z) || 1;
  return { x: rotated.x / length, y: rotated.y / length, z: rotated.z / length };
}

export function shouldReload(magazine: number, magazineSize: number, reserve: number, inCombat: boolean): boolean {
  if (reserve <= 0 || magazine >= magazineSize) {
    return false;
  }
  if (magazine <= 0) {
    return true;
  }
  return !inCombat && magazine <= Math.ceil(magazineSize * 0.35);
}
