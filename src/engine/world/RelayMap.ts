import type { Brush, MapDefinition } from "./mapTypes";

function box(
  id: string,
  kind: Brush["kind"],
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
): Brush {
  return { id, kind, position: [x, y, z], size: [sx, sy, sz] };
}

/**
 * Original two-site industrial relay yard. Layout, callouts, and geometry are
 * authored for Perimeter Breach and do not reuse any commercial map.
 *
 * Coordinates: Y up, attack spawn south (+Z), defend spawn north (-Z).
 */
export const RELAY_MAP: MapDefinition = {
  id: "relay",
  name: "Relay",
  brushes: [
    box("ground", "floor", 0, -0.5, 0, 72, 1, 72),
    box("wall-n", "wall", 0, 3, -36, 72, 6, 1),
    box("wall-s", "wall", 0, 3, 36, 72, 6, 1),
    box("wall-w", "wall", -36, 3, 0, 1, 6, 72),
    box("wall-e", "wall", 36, 3, 0, 1, 6, 72),

    // Attack spawn
    box("t-back", "wall", 0, 2, 32, 18, 4, 1),
    box("t-west", "wall", -9, 2, 28, 1, 4, 8),
    box("t-east", "wall", 9, 2, 28, 1, 4, 8),
    box("t-crate-a", "crate", -4, 0.6, 26, 1.4, 1.2, 1.4),
    box("t-crate-b", "crate", 4.2, 0.5, 25.4, 1.2, 1, 1.8),

    // Defend spawn
    box("ct-back", "wall", 0, 2, -32, 18, 4, 1),
    box("ct-west", "wall", -9, 2, -28, 1, 4, 8),
    box("ct-east", "wall", 9, 2, -28, 1, 4, 8),
    box("ct-crate", "metal", 0, 0.7, -26, 2.2, 1.4, 1.2),

    // Mid corridor
    box("mid-west", "wall", -5, 2.2, 4, 1, 4.4, 28),
    box("mid-east", "wall", 5, 2.2, 4, 1, 4.4, 28),
    box("mid-cover", "crate", 0, 0.7, 2, 2.4, 1.4, 1.2),
    box("mid-step-1", "trim", 0, 0.15, 10, 4, 0.3, 1.2),
    box("mid-step-2", "trim", 0, 0.3, 11.2, 4, 0.3, 1.2),

    // West lane to A
    box("a-outer", "wall", -22, 2.4, 8, 1, 4.8, 36),
    box("a-inner-n", "wall", -14, 2.4, -8, 14, 4.8, 1),
    box("a-site-floor", "site", -20, 0.2, -16, 16, 0.4, 14),
    box("a-site-step", "trim", -14, 0.1, -8.8, 4, 0.2, 1.4),
    box("a-crate-1", "crate", -22, 1.1, -16, 2, 1.4, 2),
    box("a-crate-2", "crate", -17.5, 0.9, -19, 1.6, 1.2, 1.6),
    box("a-metal", "metal", -24, 1, -12, 1.4, 2, 3.2),
    box("a-heaven", "wall", -20, 3.4, -22.5, 16, 0.4, 3),

    // East lane to B
    box("b-outer", "wall", 22, 2.4, 8, 1, 4.8, 36),
    box("b-inner-n", "wall", 14, 2.4, -8, 14, 4.8, 1),
    box("b-site-floor", "site", 20, 0.2, -16, 16, 0.4, 14),
    box("b-site-step", "trim", 14, 0.1, -8.8, 4, 0.2, 1.4),
    box("b-crate-1", "crate", 21, 1.05, -15, 2.2, 1.5, 1.8),
    box("b-crate-2", "metal", 16.8, 0.8, -19.2, 1.5, 1.6, 1.5),
    box("b-long-cover", "crate", 18, 0.7, 6, 1.6, 1.4, 2.4),

    // Connector blocks
    box("t-mid-arch-l", "wall", -8, 2.2, 18, 6, 4.4, 1),
    box("t-mid-arch-r", "wall", 8, 2.2, 18, 6, 4.4, 1),
    box("ct-mid-arch-l", "wall", -8, 2.2, -12, 6, 4.4, 1),
    box("ct-mid-arch-r", "wall", 8, 2.2, -12, 6, 4.4, 1),
    box("catwalk-support", "metal", 0, 1.6, -4, 1.2, 3.2, 1.2),
  ],
  spawns: [
    { id: "range", team: "range", position: [0, 0.05, 26], yaw: 0 },
    { id: "attack", team: "attack", position: [0, 0.05, 27], yaw: 0 },
    { id: "defend", team: "defend", position: [0, 0.05, -27], yaw: Math.PI },
  ],
};
