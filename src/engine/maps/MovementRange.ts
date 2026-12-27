import type { Brush, MapDefinition } from "../world/mapTypes";

function box(
  id: string,
  kind: Brush["kind"],
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
  rotation?: [number, number, number],
): Brush {
  return { id, kind, position: [x, y, z], size: [sx, sy, sz], rotation };
}

function stairs(
  prefix: string,
  originX: number,
  originZ: number,
  steps: number,
  rise: number,
  run: number,
  width: number,
): Brush[] {
  const brushes: Brush[] = [];
  for (let i = 0; i < steps; i += 1) {
    const height = rise * (i + 1);
    brushes.push(
      box(
        `${prefix}-${i}`,
        "trim",
        originX,
        height / 2,
        originZ - i * run,
        width,
        height,
        run,
      ),
    );
  }
  return brushes;
}

const rampAngle = (18 * Math.PI) / 180;
const steepAngle = (52 * Math.PI) / 180;
const rampLength = 8;
const steepLength = 6;
const rampThickness = 0.35;

/** Place a +X-rotated ramp so its low (+Z) top edge meets the floor. */
function rampCenterY(angle: number, length: number, thickness: number): number {
  return (length / 2) * Math.sin(angle) - (thickness / 2) * Math.cos(angle) + 0.02;
}

/**
 * Original movement proving ground: stairs, ramps, walls, corridors, and obstacles.
 */
export const MOVEMENT_RANGE: MapDefinition = {
  id: "movement-range",
  name: "Movement Range",
  brushes: [
    box("ground", "floor", 0, -0.5, 0, 56, 1, 56),
    box("wall-n", "wall", 0, 2.5, -28, 56, 5, 1),
    box("wall-s", "wall", 0, 2.5, 28, 56, 5, 1),
    box("wall-w", "wall", -28, 2.5, 0, 1, 5, 56),
    box("wall-e", "wall", 28, 2.5, 0, 1, 5, 56),

    // Spawn pad and lane markers
    box("spawn-crate", "crate", -3.2, 0.6, 20, 1.4, 1.2, 1.4),
    box("lane-wall", "wall", 0, 1.6, 12, 10, 3.2, 0.6),

    // Stairs
    ...stairs("stair", -16, 8, 8, 0.18, 0.38, 3.2),
    box("stair-landing", "site", -16, 1.44, 4.3, 3.2, 0.18, 2.4),

    // Walkable ramp
    box(
      "ramp-walk",
      "metal",
      14,
      rampCenterY(rampAngle, rampLength, rampThickness),
      4,
      3.4,
      rampThickness,
      rampLength,
      [rampAngle, 0, 0],
    ),
    box("ramp-top", "site", 14, 2.42, -0.55, 3.4, 0.3, 2.2),

    // Steep ramp that should reject climbing
    box(
      "ramp-steep",
      "metal",
      20,
      rampCenterY(steepAngle, steepLength, rampThickness),
      4,
      2.6,
      rampThickness,
      steepLength,
      [steepAngle, 0, 0],
    ),

    // Narrow corridor
    box("corridor-l", "wall", -5.1, 1.5, -6, 0.4, 3, 12),
    box("corridor-r", "wall", -3.5, 1.5, -6, 0.4, 3, 12),
    box("corridor-ceil", "wall", -4.3, 2.85, -6, 2.0, 0.3, 12),

    // Crouch tunnel
    box("crouch-l", "wall", 4.7, 1.2, -8, 0.4, 2.4, 8),
    box("crouch-r", "wall", 6.5, 1.2, -8, 0.4, 2.4, 8),
    box("crouch-ceil", "wall", 5.6, 1.55, -8, 2.2, 0.3, 8),

    // Obstacle field
    box("block-a", "crate", -8, 0.7, -14, 1.6, 1.4, 1.6),
    box("block-b", "crate", -5.6, 0.55, -16.2, 1.2, 1.1, 2.2),
    box("block-c", "metal", -10.4, 0.9, -17, 1.1, 1.8, 1.1),
    box("low-bar", "trim", 8, 0.55, -16, 4.5, 1.1, 0.45),
    box("high-bar", "trim", 8, 2.3, -18.5, 4.5, 0.35, 0.45),
    box("pillar", "wall", 0, 1.8, -18, 1.1, 3.6, 1.1),
  ],
  spawns: [{ id: "range", team: "range", position: [0, 0.05, 22], yaw: 0 }],
};
