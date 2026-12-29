import { describe, expect, it } from "vitest";
import { CombatantSpatialIndex } from "../src/engine/ai/CombatantSpatialIndex";
import type { CombatantState } from "../src/shared/combat";
import { createCombatant } from "../src/shared/combat";

function combatant(id: string, x: number, z: number): CombatantState {
  return createCombatant({
    id,
    name: id,
    team: "attack",
    pose: { position: { x, y: 0, z }, yaw: 0, stance: "stand" },
  });
}

describe("CombatantSpatialIndex", () => {
  it("returns only combatants within radius", () => {
    const index = new CombatantSpatialIndex();
    index.rebuild([
      combatant("a", 0, 0),
      combatant("b", 50, 0),
      combatant("c", 2, 2),
    ]);
    const nearby = index.nearby(0, 0, 5);
    expect(nearby.map((entry) => entry.id).sort()).toEqual(["a", "c"]);
  });
});