import type { WeaponDefinition } from "./WeaponDefinition";
import { createPistolModel, type PistolModel } from "./createPistolModel";

export type WeaponModel = PistolModel;

export function createWeaponModel(definition: WeaponDefinition): WeaponModel {
  if (definition.kind === "pistol") {
    return createPistolModel(definition.id === "needle" ? "needle" : "kestrel");
  }
  throw new Error(`No viewmodel is registered for weapon kind "${definition.kind}".`);
}
