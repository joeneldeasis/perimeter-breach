import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  parseWeaponDefinition,
  type WeaponDefinition,
} from "../../../src/engine/weapons/WeaponDefinition.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../..");

export function loadWeaponCatalog(): Map<string, WeaponDefinition> {
  const dir = path.join(root, "public/weapons");
  const catalog = new Map<string, WeaponDefinition>();
  const arsenal = JSON.parse(readFileSync(path.join(dir, "arsenal.json"), "utf8")) as {
    weapons: string[];
  };
  for (const id of arsenal.weapons) {
    const raw = JSON.parse(readFileSync(path.join(dir, `${id}.json`), "utf8"));
    catalog.set(id, parseWeaponDefinition(raw));
  }
  const files = readdirSync(dir).filter((name) => name.endsWith(".json"));
  for (const file of files) {
    if (file === "arsenal.json" || file === "shop.json" || file === "shooting-range.json") {
      continue;
    }
    try {
      const raw = JSON.parse(readFileSync(path.join(dir, file), "utf8"));
      const definition = parseWeaponDefinition(raw);
      catalog.set(definition.id, definition);
    } catch {
      // skip non-weapon manifests
    }
  }
  return catalog;
}