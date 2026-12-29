export const START_MONEY = 800;
export const MAX_MONEY = 16000;

export const REWARD_KILL = 300;
export const REWARD_ROUND_WIN = 3250;
export const REWARD_ROUND_LOSS = 1400;
export const REWARD_CHARGE_PLANTED = 300;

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
  options: { won: boolean; plantedCharge: boolean; kills: number },
): number {
  let next = money;
  next += options.kills * REWARD_KILL;
  if (options.plantedCharge) {
    next += REWARD_CHARGE_PLANTED;
  }
  next += options.won ? REWARD_ROUND_WIN : REWARD_ROUND_LOSS;
  return Math.min(MAX_MONEY, next);
}