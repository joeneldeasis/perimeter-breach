import { RELAY_MAP } from "../world/RelayMap";
import type { MapDefinition } from "../world/mapTypes";
import { MOVEMENT_RANGE } from "./MovementRange";
import { TEST_ENVIRONMENT } from "./TestEnvironment";

const MAPS: Record<string, MapDefinition> = {
  [RELAY_MAP.id]: RELAY_MAP,
  [TEST_ENVIRONMENT.id]: TEST_ENVIRONMENT,
  [MOVEMENT_RANGE.id]: MOVEMENT_RANGE,
};

export function getMap(id: string): MapDefinition {
  const map = MAPS[id];
  if (!map) {
    throw new Error(`Unknown map: ${id}`);
  }
  return map;
}

export function listMaps(): MapDefinition[] {
  return Object.values(MAPS);
}

export const DEFAULT_MAP_ID = RELAY_MAP.id;
