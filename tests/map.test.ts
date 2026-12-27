import { describe, expect, it } from "vitest";
import { RELAY_MAP } from "../src/engine/world/RelayMap";

describe("Relay map", () => {
  it("has unique brush ids and positive sizes", () => {
    const ids = new Set<string>();
    for (const brush of RELAY_MAP.brushes) {
      expect(ids.has(brush.id)).toBe(false);
      ids.add(brush.id);
      expect(brush.size[0]).toBeGreaterThan(0);
      expect(brush.size[1]).toBeGreaterThan(0);
      expect(brush.size[2]).toBeGreaterThan(0);
    }
  });

  it("places range, attack, and defend spawns on the ground plane", () => {
    const teams = RELAY_MAP.spawns.map((spawn) => spawn.team).sort();
    expect(teams).toEqual(["attack", "defend", "range"]);
    for (const spawn of RELAY_MAP.spawns) {
      expect(spawn.position[1]).toBeGreaterThanOrEqual(0);
      expect(Math.abs(spawn.position[0])).toBeLessThan(36);
      expect(Math.abs(spawn.position[2])).toBeLessThan(36);
    }
  });
});
