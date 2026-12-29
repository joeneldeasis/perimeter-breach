import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import type { RoundSite } from "../../../src/shared/round/types.js";

const root = join(dirname(fileURLToPath(import.meta.url)), "../../..");

export function loadRoundSites(mapId: string): RoundSite[] {
  if (mapId !== "sirocco") {
    return [];
  }
  const raw = JSON.parse(
    readFileSync(join(root, "public/maps/sirocco/sirocco.json"), "utf8"),
  ) as { sites?: RoundSite[] };
  return raw.sites ?? [];
}