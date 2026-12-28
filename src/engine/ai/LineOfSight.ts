import type { Vec3 } from "../../shared/math";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { castHitscan } from "../weapons/Hitscan";

export function hasLineOfSight(
  physics: PhysicsWorld,
  from: Vec3,
  to: Vec3,
  maxDistance: number,
): boolean {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const dz = to.z - from.z;
  const distance = Math.hypot(dx, dy, dz);
  if (distance > maxDistance) {
    return false;
  }
  if (distance < 0.05) {
    return true;
  }
  const direction = { x: dx / distance, y: dy / distance, z: dz / distance };
  const hit = castHitscan(physics, from, direction, distance);
  return !hit || hit.distance >= distance - 0.12;
}
