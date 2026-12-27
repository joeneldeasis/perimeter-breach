import type { MapDefinition } from "../world/mapTypes";

/**
 * Compact original test yard used to verify renderer, physics, and camera.
 * Relay remains the playable Phase 1 range.
 */
export const TEST_ENVIRONMENT: MapDefinition = {
  id: "test-yard",
  name: "Test Yard",
  brushes: [
    { id: "ground", kind: "floor", position: [0, -0.5, 0], size: [32, 1, 32] },
    { id: "wall-n", kind: "wall", position: [0, 2, -16], size: [32, 4, 1] },
    { id: "wall-s", kind: "wall", position: [0, 2, 16], size: [32, 4, 1] },
    { id: "wall-w", kind: "wall", position: [-16, 2, 0], size: [1, 4, 32] },
    { id: "wall-e", kind: "wall", position: [16, 2, 0], size: [1, 4, 32] },
    { id: "crate", kind: "crate", position: [0, 0.6, 0], size: [1.6, 1.2, 1.6] },
    { id: "step", kind: "trim", position: [3, 0.2, 2], size: [2.4, 0.4, 1.2] },
  ],
  spawns: [{ id: "range", team: "range", position: [0, 0.05, 8], yaw: 0 }],
};
