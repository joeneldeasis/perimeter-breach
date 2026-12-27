import type RAPIER from "@dimforge/rapier3d-compat";
import type { PhysicsWorld } from "../physics/PhysicsWorld";

export interface HitscanHit {
  point: { x: number; y: number; z: number };
  normal: { x: number; y: number; z: number };
  distance: number;
  collider: RAPIER.Collider | null;
}

export function castHitscan(
  physics: PhysicsWorld,
  origin: { x: number; y: number; z: number },
  direction: { x: number; y: number; z: number },
  range: number,
  exclude?: RAPIER.Collider,
): HitscanHit | null {
  const ray = new physics.rapier.Ray(origin, direction);
  const hit = physics.world.castRayAndGetNormal(ray, range, true, undefined, undefined, exclude);
  if (!hit) {
    return null;
  }
  return {
    point: {
      x: origin.x + direction.x * hit.timeOfImpact,
      y: origin.y + direction.y * hit.timeOfImpact,
      z: origin.z + direction.z * hit.timeOfImpact,
    },
    normal: { x: hit.normal.x, y: hit.normal.y, z: hit.normal.z },
    distance: hit.timeOfImpact,
    collider: hit.collider,
  };
}
