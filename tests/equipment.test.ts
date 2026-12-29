import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import {
  createProjectile,
  defaultTacticalInventory,
  integrateProjectile,
  parseTacticalCatalog,
  projectileDetonated,
  purchaseGrenade,
  tickWorldEffects,
  detonateGrenade,
} from "../src/shared/equipment";
import { createCombatant } from "../src/shared/combat";

describe("tactical equipment", () => {
  const raw = JSON.parse(readFileSync("public/equipment/tactical.json", "utf8"));
  const catalog = parseTacticalCatalog(raw);

  it("parses catalog grenades", () => {
    expect(catalog.grenades.frag.damage).toBeGreaterThan(0);
    expect(catalog.grenades.smoke.smokeDuration).toBeGreaterThan(5);
  });

  it("integrates projectile until fuse ends", () => {
    const def = catalog.grenades.frag;
    let state = createProjectile(
      { x: 0, y: 1, z: 0 },
      { x: 0, y: 0.2, z: 1 },
      def.throwSpeed,
      def.throwArc,
      0.12,
      def.maxBounces,
    );
  for (let i = 0; i < 120; i += 1) {
      state = integrateProjectile(state, 1 / 64, catalog.gravity, () => null, def.bounceRestitution);
    }
    expect(projectileDetonated(state)).toBe(true);
  });

  it("purchases grenades within carry limits", () => {
    let inv = defaultTacticalInventory(catalog);
    let money = 2000;
    const buy = purchaseGrenade(money, inv, catalog, "frag");
    expect(buy.ok).toBe(true);
    money = buy.money;
    inv = buy.inventory;
    expect(inv.counts.frag).toBe(catalog.grenades.frag.defaultCarry + 1);
    const capped = purchaseGrenade(money, inv, catalog, "frag");
    expect(capped.ok).toBe(false);
    expect(inv.counts.frag).toBe(catalog.grenades.frag.maxCarry);
  });

  it("detonates frag with falloff damage", () => {
    const victim = createCombatant({
      id: "v1",
      name: "v1",
      team: "defend",
      pose: { position: { x: 1, y: 0, z: 0 }, yaw: 0, stance: "stand" },
    });
    const result = detonateGrenade(
      "frag",
      { x: 0, y: 0, z: 0 },
      "a1",
      catalog,
      [victim],
      () => ({ x: 0, y: 0, z: 1 }),
    );
    expect(result.damages.length).toBe(1);
    expect(result.damages[0]?.amount).toBeGreaterThan(0);
  });

  it("expires smoke effects over time", () => {
    const def = catalog.grenades.smoke;
    const effects = tickWorldEffects(
      [
        {
          id: "fx-1",
          kind: "smoke",
          position: { x: 0, y: 0, z: 0 },
          radius: def.radius,
          timeLeft: 0.05,
          ownerId: "local",
        },
      ],
      0.1,
    );
    expect(effects.length).toBe(0);
  });
});