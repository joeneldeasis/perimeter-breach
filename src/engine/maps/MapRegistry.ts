import { RELAY_MAP } from "../world/RelayMap";
import type { MapDefinition } from "../world/mapTypes";
import { MOVEMENT_RANGE } from "./MovementRange";
import { TEST_ENVIRONMENT } from "./TestEnvironment";

const MAPS: Record<string, MapDefinition> = {
  [RELAY_MAP.id]: RELAY_MAP,
  [TEST_ENVIRONMENT.id]: TEST_ENVIRONMENT,
  [MOVEMENT_RANGE.id]: MOVEMENT_RANGE,
};

const DOCUMENT_MAPS = new Set(["sirocco", "dev-yard"]);

export function getMap(id: string): MapDefinition {
  const map = MAPS[id];
  if (!map) {
    throw new Error(`Unknown map: ${id}`);
  }
  return map;
}

export function isDocumentMap(id: string): boolean {
  return DOCUMENT_MAPS.has(id);
}

export function listMaps(): Array<{ id: string; name: string }> {
  return [
    { id: "foundry", name: "Foundry" },
    { id: "sirocco", name: "Sirocco" },
    { id: "dev-yard", name: "Dev Yard" },
    ...Object.values(MAPS).map((map) => ({ id: map.id, name: map.name })),
  ];
}

export const DEFAULT_MAP_ID = "foundry";
