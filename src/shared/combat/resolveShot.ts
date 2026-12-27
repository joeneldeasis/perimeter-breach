import { raycastHitboxes } from "./hitboxes";
import type { CombatantState, RayHit } from "./types";
import type { Vec3 } from "../math";

export function resolveCharacterHit(
  origin: Vec3,
  direction: Vec3,
  range: number,
  worldDistance: number | null,
  shooterId: string,
  combatants: CombatantState[],
): RayHit | null {
  let best: RayHit | null = null;
  const maxDistance = worldDistance ?? range;
  for (const combatant of combatants) {
    if (!combatant.alive || combatant.id === shooterId) {
      continue;
    }
    const hit = raycastHitboxes(origin, direction, Math.min(range, maxDistance), combatant.id, combatant.pose);
    if (!hit) {
      continue;
    }
    if (worldDistance !== null && hit.distance >= worldDistance) {
      continue;
    }
    if (!best || hit.distance < best.distance) {
      best = hit;
    }
  }
  return best;
}
