import { describe, expect, it } from "vitest";
import {
  evaluateRoundEnd,
  matchWinner,
  sanitizeRoundConfig,
  purchaseWeapon,
  START_MONEY,
  siteAt,
  createChargeState,
} from "../src/shared/round";

describe("round config", () => {
  it("sanitizes sirocco and bot count", () => {
    const config = sanitizeRoundConfig({ mapId: "foundry", botCount: 99, roundsToWin: 2 });
    expect(config.mapId).toBe("sirocco");
    expect(config.botCount).toBe(10);
    expect(config.roundsToWin).toBe(3);
  });
});

describe("economy", () => {
  it("purchases weapons once", () => {
    const shop = { prices: { kestrel: 0, needle: 450 } };
    let money = START_MONEY;
    let owned = new Set(["kestrel"]);
    const first = purchaseWeapon(money, "needle", shop, owned);
    expect(first.ok).toBe(true);
    money = first.money;
    owned = first.owned;
    const second = purchaseWeapon(money, "needle", shop, owned);
    expect(second.ok).toBe(false);
  });
});

describe("objective", () => {
  const site = {
    id: "site-a",
    name: "Site A",
    position: [24, 1.25, -25] as [number, number, number],
    radius: 5.5,
  };

  it("detects standing on a site", () => {
    expect(siteAt({ x: 24, y: 1.2, z: -25 }, [site])?.id).toBe("site-a");
    expect(siteAt({ x: 0, y: 0, z: 0 }, [site])).toBeNull();
  });

  it("ends the round when attackers are eliminated before plant", () => {
    const result = evaluateRoundEnd(createChargeState(), 40, [
      { id: "a", team: "attack", alive: false },
      { id: "d", team: "defend", alive: true },
    ]);
    expect(result?.roundWinner).toBe("defend");
    expect(result?.reason).toBe("elimination");
  });
});

describe("match winner", () => {
  it("requires rounds to win", () => {
    expect(matchWinner(5, 3, 5)).toBe("attack");
    expect(matchWinner(2, 5, 5)).toBe("defend");
    expect(matchWinner(2, 2, 5)).toBeNull();
  });
});