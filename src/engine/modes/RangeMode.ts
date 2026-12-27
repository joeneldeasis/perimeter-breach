import { DEFAULT_MAP_ID } from "../maps/MapRegistry";
import type { GameMode } from "./GameMode";

/**
 * Local movement range. No rounds, economy, or win conditions yet.
 */
export class RangeMode implements GameMode {
  readonly id = "range";
  readonly mapId: string;

  constructor(mapId = DEFAULT_MAP_ID) {
    this.mapId = mapId;
  }

  start(): void {
    // Range play begins as soon as the player spawns.
  }

  update(_dt: number): void {
    // Round logic is reserved for a later phase.
  }

  dispose(): void {
    // Nothing to release.
  }
}
