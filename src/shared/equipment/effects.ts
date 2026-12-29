import type { ActiveWorldEffect, GrenadeDefinition, GrenadeEquipmentId } from "./types";
import type { Vec3 } from "../math";

let effectSerial = 0;

export function spawnWorldEffect(
  kind: GrenadeEquipmentId,
  position: Vec3,
  definition: GrenadeDefinition,
  ownerId: string,
): ActiveWorldEffect {
  effectSerial += 1;
  const timeLeft =
    kind === "smoke"
      ? definition.smokeDuration ?? 12
      : kind === "incendiary"
        ? definition.burnDuration ?? 6
        : kind === "decoy"
          ? 4.5
          : 0.35;
  return {
    id: `fx-${effectSerial}`,
    kind: kind === "incendiary" ? "incendiary_zone" : kind,
    position: { ...position },
    radius: definition.radius,
    timeLeft,
    ownerId,
  };
}

export function tickWorldEffects(effects: ActiveWorldEffect[], dt: number): ActiveWorldEffect[] {
  return effects
    .map((effect) => ({ ...effect, timeLeft: effect.timeLeft - dt }))
    .filter((effect) => effect.timeLeft > 0);
}

export function fragDamageAtCenter(definition: GrenadeDefinition, distance: number): number {
  if (!definition.damage) {
    return 0;
  }
  const t = Math.min(1, Math.max(0, distance / definition.radius));
  return definition.damage * (1 - t * t);
}