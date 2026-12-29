import type { PlayerSnapshotWire } from "../../../src/shared/net/wire.js";

/** Hide ammo economy fields for non-allies; keep pose data for rendering. */
export function exposePlayerWire(
  wire: PlayerSnapshotWire,
  viewerSessionId: string,
): PlayerSnapshotWire {
  if (wire.sessionId === viewerSessionId) {
    return wire;
  }
  return {
    ...wire,
    magazine: -1,
    reserve: -1,
    rttMs: 0,
  };
}

export function exposePlayerList(
  players: PlayerSnapshotWire[],
  viewerSessionId: string,
): PlayerSnapshotWire[] {
  return players.map((player) => exposePlayerWire(player, viewerSessionId));
}