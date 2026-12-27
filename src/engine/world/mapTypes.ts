export type BrushKind = "floor" | "wall" | "crate" | "metal" | "site" | "trim";

export interface Brush {
  id: string;
  kind: BrushKind;
  /** Center position in meters. */
  position: [number, number, number];
  /** Full size in meters. */
  size: [number, number, number];
  /** Optional Euler rotation in radians. */
  rotation?: [number, number, number];
}

export interface SpawnPoint {
  id: string;
  team: "attack" | "defend" | "range";
  position: [number, number, number];
  yaw: number;
}

export interface MapDefinition {
  id: string;
  name: string;
  brushes: Brush[];
  spawns: SpawnPoint[];
}
