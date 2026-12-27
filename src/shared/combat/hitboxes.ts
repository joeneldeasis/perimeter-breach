import { PLAYER } from "../constants";
import type { Vec3 } from "../math";
import type { Stance } from "../types";
import type { CombatPose, Hitbox, HitZone, RayHit } from "./types";

interface LocalBox {
  zone: HitZone;
  center: Vec3;
  half: Vec3;
}

const STAND_BOXES: LocalBox[] = [
  { zone: "head", center: { x: 0, y: 1.68, z: 0 }, half: { x: 0.12, y: 0.14, z: 0.12 } },
  { zone: "torso", center: { x: 0, y: 1.22, z: 0 }, half: { x: 0.18, y: 0.28, z: 0.13 } },
  { zone: "arm", center: { x: -0.28, y: 1.18, z: 0 }, half: { x: 0.08, y: 0.28, z: 0.08 } },
  { zone: "arm", center: { x: 0.28, y: 1.18, z: 0 }, half: { x: 0.08, y: 0.28, z: 0.08 } },
  { zone: "leg", center: { x: -0.1, y: 0.46, z: 0 }, half: { x: 0.09, y: 0.46, z: 0.1 } },
  { zone: "leg", center: { x: 0.1, y: 0.46, z: 0 }, half: { x: 0.09, y: 0.46, z: 0.1 } },
];

export function buildHitboxes(pose: CombatPose): Hitbox[] {
  const scale = pose.stance === "crouch" ? PLAYER.crouchEye / PLAYER.standEye : 1;
  const cos = Math.cos(pose.yaw);
  const sin = Math.sin(pose.yaw);
  return STAND_BOXES.map((box) => {
    const localX = box.center.x;
    const localZ = box.center.z;
    return {
      zone: box.zone,
      center: {
        x: pose.position.x + localX * cos + localZ * sin,
        y: pose.position.y + box.center.y * scale,
        z: pose.position.z - localX * sin + localZ * cos,
      },
      half: {
        x: box.half.x,
        y: box.half.y * scale,
        z: box.half.z,
      },
    };
  });
}

export function raycastHitboxes(
  origin: Vec3,
  direction: Vec3,
  range: number,
  combatantId: string,
  pose: CombatPose,
): RayHit | null {
  let best: RayHit | null = null;
  for (const box of buildHitboxes(pose)) {
    const distance = rayAabb(origin, direction, box.center, box.half, range);
    if (distance === null) {
      continue;
    }
    if (!best || distance < best.distance) {
      best = {
        distance,
        point: {
          x: origin.x + direction.x * distance,
          y: origin.y + direction.y * distance,
          z: origin.z + direction.z * distance,
        },
        zone: box.zone,
        combatantId,
      };
    }
  }
  return best;
}

export function rayAabb(
  origin: Vec3,
  direction: Vec3,
  center: Vec3,
  half: Vec3,
  range: number,
): number | null {
  let tMin = 0;
  let tMax = range;
  const axes: Array<keyof Vec3> = ["x", "y", "z"];
  for (const axis of axes) {
    const min = center[axis] - half[axis];
    const max = center[axis] + half[axis];
    const dir = direction[axis];
    const orig = origin[axis];
    if (Math.abs(dir) < 1e-8) {
      if (orig < min || orig > max) {
        return null;
      }
      continue;
    }
    let t1 = (min - orig) / dir;
    let t2 = (max - orig) / dir;
    if (t1 > t2) {
      const swap = t1;
      t1 = t2;
      t2 = swap;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) {
      return null;
    }
  }
  return tMin;
}

export function stanceEye(stance: Stance): number {
  return stance === "crouch" ? PLAYER.crouchEye : PLAYER.standEye;
}
