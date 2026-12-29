import type { CombatantState } from "../combat/types";
import { fragDamageAtCenter, spawnWorldEffect } from "./effects";
import type { ActiveWorldEffect, GrenadeEquipmentId, TacticalEquipmentCatalog } from "./types";
import type { Vec3 } from "../math";
import { length3 } from "../math";

export interface DetonationResult {
  effects: ActiveWorldEffect[];
  damages: Array<{ victimId: string; amount: number }>;
  flashTargets: Array<{ victimId: string; strength: number }>;
}

export function detonateGrenade(
  type: GrenadeEquipmentId,
  position: Vec3,
  ownerId: string,
  catalog: TacticalEquipmentCatalog,
  combatants: CombatantState[],
  viewerForward: (id: string) => Vec3 | null,
): DetonationResult {
  const def = catalog.grenades[type];
  const effects: ActiveWorldEffect[] = [];
  const damages: Array<{ victimId: string; amount: number }> = [];
  const flashTargets: Array<{ victimId: string; strength: number }> = [];

  if (type === "frag" || type === "incendiary") {
    effects.push(spawnWorldEffect(type, position, def, ownerId));
    for (const combatant of combatants) {
      if (!combatant.alive) {
        continue;
      }
      const dx = combatant.pose.position.x - position.x;
      const dy = combatant.pose.position.y - position.y;
      const dz = combatant.pose.position.z - position.z;
      const dist = Math.hypot(dx, dy, dz);
      if (dist > def.radius) {
        continue;
      }
      if (type === "frag") {
        damages.push({ victimId: combatant.id, amount: fragDamageAtCenter(def, dist) });
      }
    }
  } else if (type === "smoke" || type === "decoy" || type === "flash") {
    effects.push(spawnWorldEffect(type, position, def, ownerId));
    if (type === "flash") {
      for (const combatant of combatants) {
        if (!combatant.alive) {
          continue;
        }
        const toFlash = {
          x: position.x - combatant.pose.position.x,
          y: position.y - combatant.pose.position.y,
          z: position.z - combatant.pose.position.z,
        };
        const dist = length3(toFlash);
        if (dist > def.radius) {
          continue;
        }
        const forward = viewerForward(combatant.id);
        if (!forward) {
          continue;
        }
        const dir = { x: toFlash.x / dist, y: toFlash.y / dist, z: toFlash.z / dist };
        const dot = forward.x * dir.x + forward.y * dir.y + forward.z * dir.z;
        const cone = def.flashCone ?? 1;
        if (dot > Math.cos(cone)) {
          const falloff = 1 - dist / def.radius;
          flashTargets.push({ victimId: combatant.id, strength: Math.max(0.15, falloff) });
        }
      }
    }
  }

  return { effects, damages, flashTargets };
}