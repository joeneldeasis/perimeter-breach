export type MapMaterialId = "plaster" | "concrete" | "sand" | "wood" | "metal" | "trim" | "site";

export interface MapSpawn {
  id: string;
  team: "attack" | "defend" | "range";
  position: [number, number, number];
  yaw: number;
}

export interface BombSite {
  id: string;
  name: string;
  position: [number, number, number];
  radius: number;
}

export interface MapSector {
  id: string;
  min: [number, number, number];
  max: [number, number, number];
}

export interface MapPortal {
  from: string;
  to: string;
}

export interface MapLighting {
  sky: number;
  fog: number;
  fogNear: number;
  fogFar: number;
  sunColor: number;
  sunIntensity: number;
  sunPosition: [number, number, number];
  hemiSky: number;
  hemiGround: number;
}

export interface SolidDef {
  id: string;
  material: MapMaterialId;
  sector: string;
  min: [number, number, number];
  max: [number, number, number];
  collide?: boolean;
}

export interface WallOpening {
  center: number;
  width: number;
  height: number;
  kind: "door" | "arch";
}

export interface WallDef {
  id: string;
  material: MapMaterialId;
  sector: string;
  axis: "x" | "z";
  fixed: number;
  from: number;
  to: number;
  y0: number;
  y1: number;
  thickness: number;
  openings?: WallOpening[];
}

export interface StairDef {
  id: string;
  material: MapMaterialId;
  sector: string;
  origin: [number, number, number];
  yaw: number;
  steps: number;
  rise: number;
  run: number;
  width: number;
}

export interface PropDef {
  id: string;
  kind: "crate" | "cover";
  material: MapMaterialId;
  sector: string;
  position: [number, number, number];
  size: [number, number, number];
  yaw?: number;
}

export interface MapDocument {
  id: string;
  name: string;
  theme: "desert" | "dev";
  glb: string;
  bounds: { min: [number, number, number]; max: [number, number, number] };
  lighting: MapLighting;
  spawns: MapSpawn[];
  sites: BombSite[];
  sectors: MapSector[];
  portals: MapPortal[];
  solids: SolidDef[];
  walls: WallDef[];
  stairs: StairDef[];
  props: PropDef[];
}

export interface CollisionBox {
  id: string;
  min: [number, number, number];
  max: [number, number, number];
}
