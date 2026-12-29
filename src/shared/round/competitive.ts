import type { CombatTeam } from "../combat";

/** Configurable economy and pacing for competitive tactical rounds. */
export interface CompetitiveEconomyRules {
  startMoney: number;
  maxMoney: number;
  killReward: number;
  winReward: number;
  lossReward: number;
  plantReward: number;
  /** Extra money added per consecutive round lost (capped by maxLossStreak). */
  lossBonusPerStreak: number;
  maxLossStreak: number;
}

export const DEFAULT_COMPETITIVE_ECONOMY: CompetitiveEconomyRules = {
  startMoney: 800,
  maxMoney: 16000,
  killReward: 300,
  winReward: 3250,
  lossReward: 1400,
  plantReward: 300,
  lossBonusPerStreak: 500,
  maxLossStreak: 4,
};

export type PreferredTeam = "attack" | "defend" | "auto";

export type EquipmentId = "armor" | "defuse_kit";

export interface EquipmentCatalog {
  prices: Record<EquipmentId, number>;
  armorReduction: number;
  defuseSpeedMultiplier: number;
}

export const DEFAULT_EQUIPMENT_CATALOG: EquipmentCatalog = {
  prices: { armor: 650, defuse_kit: 400 },
  armorReduction: 0.35,
  defuseSpeedMultiplier: 2,
};

export interface PlayerRoundInventory {
  ownedWeapons: Set<string>;
  armor: boolean;
  defuseKit: boolean;
}

export function createPlayerInventory(ownedWeapons: Iterable<string>): PlayerRoundInventory {
  return {
    ownedWeapons: new Set(ownedWeapons),
    armor: false,
    defuseKit: false,
  };
}

export function lossPayout(baseLoss: number, streak: number, rules: CompetitiveEconomyRules): number {
  const capped = Math.min(Math.max(0, streak), rules.maxLossStreak);
  return baseLoss + capped * rules.lossBonusPerStreak;
}

export function payoutAfterRound(
  money: number,
  rules: CompetitiveEconomyRules,
  options: { won: boolean; plantedCharge: boolean; kills: number; lossStreak: number },
): { money: number; nextLossStreak: number } {
  let next = money;
  next += options.kills * rules.killReward;
  if (options.plantedCharge) {
    next += rules.plantReward;
  }
  if (options.won) {
    next += rules.winReward;
    return { money: Math.min(rules.maxMoney, next), nextLossStreak: 0 };
  }
  next += lossPayout(rules.lossReward, options.lossStreak, rules);
  return {
    money: Math.min(rules.maxMoney, next),
    nextLossStreak: Math.min(rules.maxLossStreak, options.lossStreak + 1),
  };
}

export function canPurchaseEquipment(
  money: number,
  item: EquipmentId,
  catalog: EquipmentCatalog,
  inventory: PlayerRoundInventory,
): boolean {
  if (item === "armor" && inventory.armor) {
    return false;
  }
  if (item === "defuse_kit" && inventory.defuseKit) {
    return false;
  }
  return money >= (catalog.prices[item] ?? Number.POSITIVE_INFINITY);
}

export function purchaseEquipment(
  money: number,
  item: EquipmentId,
  catalog: EquipmentCatalog,
  inventory: PlayerRoundInventory,
): { money: number; inventory: PlayerRoundInventory; ok: boolean } {
  if (!canPurchaseEquipment(money, item, catalog, inventory)) {
    return { money, inventory, ok: false };
  }
  const price = catalog.prices[item] ?? 0;
  const next: PlayerRoundInventory = {
    ownedWeapons: new Set(inventory.ownedWeapons),
    armor: inventory.armor,
    defuseKit: inventory.defuseKit,
  };
  if (item === "armor") {
    next.armor = true;
  } else {
    next.defuseKit = true;
  }
  const maxMoney = DEFAULT_COMPETITIVE_ECONOMY.maxMoney;
  return {
    money: Math.min(maxMoney, money - price),
    inventory: next,
    ok: true,
  };
}

export function purchaseEquipmentWithRules(
  money: number,
  item: EquipmentId,
  catalog: EquipmentCatalog,
  inventory: PlayerRoundInventory,
  maxMoney: number,
): { money: number; inventory: PlayerRoundInventory; ok: boolean } {
  const result = purchaseEquipment(money, item, catalog, inventory);
  if (!result.ok) {
    return result;
  }
  return { ...result, money: Math.min(maxMoney, result.money) };
}

export function teamLabel(team: CombatTeam): string {
  return team === "attack" ? "Vesper" : team === "defend" ? "Aegis" : "Range";
}