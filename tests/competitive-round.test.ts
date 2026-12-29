import { describe, expect, it } from "vitest";
import {
  assignBombCarrier,
  createChargeState,
  dropBomb,
  playerHasBomb,
  tryPickupBomb,
} from "../src/shared/round/objective";
import { payoutAfterRound, lossPayout, DEFAULT_COMPETITIVE_ECONOMY } from "../src/shared/round/competitive";
import {
  createCompetitiveRoundSim,
  simPurchaseEquipment,
  simPurchaseWeapon,
  simStartMatch,
  seedCompetitiveSim,
} from "../src/shared/round/sim";
import { sanitizeRoundConfig } from "../src/shared/round";

describe("bomb carrier", () => {
  it("drops and picks up the charge", () => {
    let charge = assignBombCarrier("a1", createChargeState());
    expect(playerHasBomb("a1", charge)).toBe(true);
    charge = dropBomb("a1", { x: 1, y: 0, z: 2 }, charge);
    expect(charge.dropped).toBe(true);
    expect(playerHasBomb("a1", charge)).toBe(false);
    charge = tryPickupBomb("a2", { x: 1.1, y: 0, z: 2.1 }, charge);
    expect(playerHasBomb("a2", charge)).toBe(true);
  });
});

describe("loss bonus", () => {
  it("scales with streak", () => {
    expect(lossPayout(1400, 0, DEFAULT_COMPETITIVE_ECONOMY)).toBe(1400);
    expect(lossPayout(1400, 2, DEFAULT_COMPETITIVE_ECONOMY)).toBe(2400);
  });

  it("resets streak on win", () => {
    const lost = payoutAfterRound(800, DEFAULT_COMPETITIVE_ECONOMY, {
      won: false,
      plantedCharge: false,
      kills: 0,
      lossStreak: 1,
    });
    expect(lost.nextLossStreak).toBe(2);
    const won = payoutAfterRound(lost.money, DEFAULT_COMPETITIVE_ECONOMY, {
      won: true,
      plantedCharge: false,
      kills: 1,
      lossStreak: 2,
    });
    expect(won.nextLossStreak).toBe(0);
  });
});

describe("competitive sim buy phase", () => {
  it("validates purchases only in freeze", () => {
    const config = sanitizeRoundConfig({ botCount: 2 });
    const sim = createCompetitiveRoundSim(config, [], { prices: { kestrel: 0, needle: 450 } });
    seedCompetitiveSim(sim, [{ id: "local", team: "attack" }]);
    simStartMatch(sim);
    expect(simPurchaseWeapon(sim, "local", "needle")).toBe(true);
    sim.phase = "live";
    expect(simPurchaseWeapon(sim, "local", "vanguard")).toBe(false);
    expect(simPurchaseEquipment(sim, "local", "armor")).toBe(false);
  });
});