import {
  DEFAULT_COMPETITIVE_ECONOMY,
  payoutAfterRound,
  type CompetitiveEconomyRules,
} from "./competitive";

export const START_MONEY = DEFAULT_COMPETITIVE_ECONOMY.startMoney;
export const MAX_MONEY = DEFAULT_COMPETITIVE_ECONOMY.maxMoney;

export const REWARD_KILL = DEFAULT_COMPETITIVE_ECONOMY.killReward;
export const REWARD_ROUND_WIN = DEFAULT_COMPETITIVE_ECONOMY.winReward;
export const REWARD_ROUND_LOSS = DEFAULT_COMPETITIVE_ECONOMY.lossReward;
export const REWARD_CHARGE_PLANTED = DEFAULT_COMPETITIVE_ECONOMY.plantReward;

export interface ShopCatalog {
  prices: Record<string, number>;
}

export function defaultOwnedWeapons(shop: ShopCatalog): string[] {
  return Object.entries(shop.prices)
    .filter(([, price]) => price <= 0)
    .map(([id]) => id);
}

export function canAfford(money: number, weaponId: string, shop: ShopCatalog, owned: Set<string>): boolean {
  if (owned.has(weaponId)) {
    return false;
  }
  const price = shop.prices[weaponId];
  if (price === undefined) {
    return false;
  }
  return money >= price;
}

export function purchaseWeapon(
  money: number,
  weaponId: string,
  shop: ShopCatalog,
  owned: Set<string>,
): { money: number; owned: Set<string>; ok: boolean } {
  if (!canAfford(money, weaponId, shop, owned)) {
    return { money, owned, ok: false };
  }
  const price = shop.prices[weaponId] ?? 0;
  const next = new Set(owned);
  next.add(weaponId);
  return { money: Math.min(MAX_MONEY, money - price), owned: next, ok: true };
}

export function applyRoundPayout(
  money: number,
  options: { won: boolean; plantedCharge: boolean; kills: number; lossStreak?: number },
  rules: CompetitiveEconomyRules = DEFAULT_COMPETITIVE_ECONOMY,
): number {
  return payoutAfterRound(money, rules, {
    won: options.won,
    plantedCharge: options.plantedCharge,
    kills: options.kills,
    lossStreak: options.lossStreak ?? 0,
  }).money;
}