import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { ShopCatalog } from "../../../src/shared/round/economy.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

export function loadShopCatalog(): ShopCatalog {
  return JSON.parse(readFileSync(join(root, "public/weapons/shop.json"), "utf8")) as ShopCatalog;
}