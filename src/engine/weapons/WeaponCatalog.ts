import type { AssetManager } from "../assets/AssetManager";
import { parseWeaponDefinition, type WeaponDefinition } from "./WeaponDefinition";

interface WeaponLoadoutFile {
  weapons: string[];
}

export async function loadWeaponLoadout(assets: AssetManager): Promise<WeaponDefinition[]> {
  const loadout = await assets.loadJson<WeaponLoadoutFile>("/weapons/loadout.json");
  return loadWeapons(assets, loadout.weapons);
}

export async function loadWeapons(assets: AssetManager, ids: string[]): Promise<WeaponDefinition[]> {
  if (!Array.isArray(ids) || ids.length === 0) {
    throw new Error("Weapon loadout must list at least one weapon id.");
  }
  const definitions: WeaponDefinition[] = [];
  for (const id of ids) {
    const raw = await assets.loadJson<unknown>(`/weapons/${id}.json`);
    definitions.push(parseWeaponDefinition(raw));
  }
  return definitions;
}

interface ArsenalFile {
  weapons: string[];
}

export async function loadArsenal(assets: AssetManager): Promise<WeaponDefinition[]> {
  const arsenal = await assets.loadJson<ArsenalFile>("/weapons/arsenal.json");
  return loadWeapons(assets, arsenal.weapons);
}

export interface ShootingRangeFile {
  mapId: string;
  startingLoadout: string[];
  racks: Array<{ weaponId: string; position: [number, number, number]; magazine?: number; reserve?: number }>;
}

export async function loadShootingRange(assets: AssetManager): Promise<ShootingRangeFile> {
  return assets.loadJson<ShootingRangeFile>("/weapons/shooting-range.json");
}
