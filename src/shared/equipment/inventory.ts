import type { GrenadeEquipmentId, TacticalEquipmentCatalog, TacticalInventory } from "./types";

export function defaultTacticalInventory(catalog: TacticalEquipmentCatalog): TacticalInventory {
  const counts = {} as Record<GrenadeEquipmentId, number>;
  for (const id of Object.keys(catalog.grenades) as GrenadeEquipmentId[]) {
    counts[id] = catalog.grenades[id].defaultCarry;
  }
  return {
    counts,
    selected: "frag",
    armor: false,
    defuseKit: false,
  };
}

export function canThrow(inventory: TacticalInventory, type: GrenadeEquipmentId): boolean {
  return (inventory.counts[type] ?? 0) > 0;
}

export function consumeGrenade(inventory: TacticalInventory, type: GrenadeEquipmentId): TacticalInventory {
  const next = inventory.counts[type] ?? 0;
  if (next <= 0) {
    return inventory;
  }
  return {
    ...inventory,
    counts: { ...inventory.counts, [type]: next - 1 },
  };
}

export function addGrenade(
  inventory: TacticalInventory,
  catalog: TacticalEquipmentCatalog,
  type: GrenadeEquipmentId,
  amount = 1,
): TacticalInventory {
  const max = catalog.grenades[type].maxCarry;
  const next = Math.min(max, (inventory.counts[type] ?? 0) + amount);
  return { ...inventory, counts: { ...inventory.counts, [type]: next } };
}

export function purchaseGrenade(
  money: number,
  inventory: TacticalInventory,
  catalog: TacticalEquipmentCatalog,
  type: GrenadeEquipmentId,
): { money: number; inventory: TacticalInventory; ok: boolean } {
  const price = catalog.grenades[type].buyPrice;
  const max = catalog.grenades[type].maxCarry;
  const have = inventory.counts[type] ?? 0;
  if (have >= max || money < price) {
    return { money, inventory, ok: false };
  }
  return {
    money: money - price,
    inventory: addGrenade(inventory, catalog, type, 1),
    ok: true,
  };
}