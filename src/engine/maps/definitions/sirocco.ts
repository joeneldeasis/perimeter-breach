import type { MapDocument, PropDef, SolidDef, StairDef, WallDef } from "../mapDocument";

const plaster = "plaster" as const;
const concrete = "concrete" as const;

function wall(
  id: string,
  sector: string,
  axis: "x" | "z",
  fixed: number,
  from: number,
  to: number,
  openings?: WallDef["openings"],
  y1 = 4.4,
): WallDef {
  return {
    id,
    material: plaster,
    sector,
    axis,
    fixed,
    from,
    to,
    y0: 0,
    y1,
    thickness: 0.46,
    openings,
  };
}

function solid(
  id: string,
  sector: string,
  material: SolidDef["material"],
  min: [number, number, number],
  max: [number, number, number],
): SolidDef {
  return { id, sector, material, min, max };
}

function crate(
  id: string,
  sector: string,
  x: number,
  z: number,
  sx = 1.2,
  sy = 1.15,
  sz = 1.2,
  y = sy / 2,
): PropDef {
  return { id, kind: "crate", material: "wood", sector, position: [x, y, z], size: [sx, sy, sz] };
}

function stairs(
  id: string,
  sector: string,
  origin: [number, number, number],
  yaw: number,
  steps: number,
): StairDef {
  return { id, sector, material: concrete, origin, yaw, steps, rise: 0.18, run: 0.32, width: 2.4 };
}

/**
 * Original desert compound. Attack enters from the south, defend from the north.
 * Long is the east sightline, West Halls are the close-quarter route, and both sites sit north of mid.
 */
export const SIROCCO_MAP: MapDocument = {
  id: "sirocco",
  name: "Sirocco",
  theme: "desert",
  glb: "/maps/sirocco/sirocco.glb",
  bounds: { min: [-41, -1, -41], max: [41, 10, 41] },
  lighting: {
    sky: 0xc4b49a,
    fog: 0xcbb89a,
    fogNear: 48,
    fogFar: 130,
    sunColor: 0xffe2b0,
    sunIntensity: 2.15,
    sunPosition: [28, 36, 12],
    hemiSky: 0xf0e2c8,
    hemiGround: 0x8a7048,
  },
  spawns: [
    { id: "attack-a", team: "attack", position: [-1.1, 0.05, 35.2], yaw: 0 },
    { id: "attack-b", team: "attack", position: [1.1, 0.05, 35.2], yaw: 0 },
    { id: "defend-a", team: "defend", position: [-1.1, 0.05, -35.2], yaw: Math.PI },
    { id: "defend-b", team: "defend", position: [1.1, 0.05, -35.2], yaw: Math.PI },
  ],
  sites: [
    { id: "site-a", name: "Site A", position: [24, 1.25, -25], radius: 5.5 },
    { id: "site-b", name: "Site B", position: [-24, 0.05, -24], radius: 5.5 },
  ],
  sectors: [
    { id: "attack", min: [-16, -1, 28], max: [16, 8, 41] },
    { id: "defend", min: [-16, -1, -41], max: [16, 8, -28] },
    { id: "mid", min: [-12, -1, -16], max: [12, 8, 28] },
    { id: "long", min: [16, -1, -20], max: [34, 8, 30] },
    { id: "site-a", min: [14, -1, -34], max: [36, 8, -16] },
    { id: "west", min: [-36, -1, -16], max: [-14, 8, 30] },
    { id: "site-b", min: [-36, -1, -34], max: [-14, 8, -14] },
    { id: "bounds", min: [-42, -1, -42], max: [42, 10, 42] },
  ],
  portals: [
    { from: "attack", to: "mid" },
    { from: "attack", to: "long" },
    { from: "attack", to: "west" },
    { from: "mid", to: "defend" },
    { from: "mid", to: "site-a" },
    { from: "mid", to: "site-b" },
    { from: "long", to: "site-a" },
    { from: "west", to: "site-b" },
    { from: "defend", to: "site-a" },
    { from: "defend", to: "site-b" },
    { from: "bounds", to: "attack" },
    { from: "bounds", to: "defend" },
    { from: "bounds", to: "mid" },
    { from: "bounds", to: "long" },
    { from: "bounds", to: "west" },
    { from: "bounds", to: "site-a" },
    { from: "bounds", to: "site-b" },
  ],
  solids: [
    solid("ground", "bounds", "sand", [-40.5, -0.45, -40.5], [40.5, 0, 40.5]),
    solid("a-platform", "site-a", "concrete", [18.2, 0, -30.2], [30.4, 1.2, -19.6]),
    solid("terrace", "defend", "concrete", [-3.4, 1.9, -18.6], [3.4, 2.15, -14.4]),
    solid("mid-cover-a", "mid", "concrete", [-2.4, 0, 1.2], [-0.6, 1.15, 3.4]),
    solid("mid-cover-b", "mid", "concrete", [1.1, 0, -3.6], [3.2, 1.05, -1.8]),
    solid("b-cover", "site-b", "concrete", [-27.5, 0, -26.5], [-25.6, 1.2, -23.8]),
    solid("west-ceiling", "west", "plaster", [-29.2, 3.15, -8], [-22.6, 3.4, 16]),
    solid("attack-ceiling", "attack", "plaster", [-12.2, 3.6, 30.2], [12.2, 3.85, 38.6]),
    solid("defend-ceiling", "defend", "plaster", [-12.2, 3.6, -38.6], [12.2, 3.85, -30.2]),
  ],
  walls: [
    wall("bound-n", "bounds", "x", -40.2, -40.5, 40.5, undefined, 5.6),
    wall("bound-s", "bounds", "x", 40.2, -40.5, 40.5, undefined, 5.6),
    wall("bound-w", "bounds", "z", -40.2, -40.5, 40.5, undefined, 5.6),
    wall("bound-e", "bounds", "z", 40.2, -40.5, 40.5, undefined, 5.6),

    wall("atk-back", "attack", "x", 38.4, -12, 12),
    wall("atk-west", "attack", "z", -12, 30, 38.4),
    wall("atk-east", "attack", "z", 12, 30, 38.4),
    wall("atk-front", "attack", "x", 30, -12, 12, [{ center: 0, width: 3.4, height: 2.6, kind: "door" }]),

    wall("def-back", "defend", "x", -38.4, -12, 12),
    wall("def-west", "defend", "z", -12, -38.4, -30),
    wall("def-east", "defend", "z", 12, -38.4, -30),
    wall("def-front", "defend", "x", -30, -12, 12, [{ center: 0, width: 3.4, height: 2.6, kind: "door" }]),

    wall("mid-west", "mid", "z", -10, -10, 16, [{ center: 2, width: 3.2, height: 2.7, kind: "arch" }]),
    wall("mid-east", "mid", "z", 10, -10, 16, [{ center: 2, width: 3.2, height: 2.7, kind: "arch" }]),
    wall("mid-south", "mid", "x", 16, -10, 10, [{ center: 0, width: 4.2, height: 3.1, kind: "arch" }]),
    wall("mid-north", "mid", "x", -10, -10, 10, [{ center: 0, width: 4.2, height: 3.1, kind: "arch" }]),

    wall("long-inner", "long", "z", 18.5, -18, 26, [
      { center: 22, width: 3.4, height: 2.7, kind: "door" },
      { center: 2, width: 3.2, height: 2.7, kind: "arch" },
    ]),
    wall("long-outer", "long", "z", 31.2, -30, 28),
    wall("long-south", "long", "x", 27.5, 18.5, 31.2, [{ center: 24.8, width: 3.2, height: 2.6, kind: "door" }]),

    wall("west-inner", "west", "z", -18.5, -16, 26, [
      { center: 20, width: 3.2, height: 2.6, kind: "door" },
      { center: 0, width: 2.8, height: 2.5, kind: "arch" },
    ]),
    wall("west-outer", "west", "z", -31.2, -30, 28),
    wall("west-south", "west", "x", 27.5, -31.2, -18.5, [{ center: -24.8, width: 3.0, height: 2.5, kind: "door" }]),
    wall("west-ceil-s", "west", "x", 16, -29.2, -22.6, [{ center: -25.9, width: 2.8, height: 2.5, kind: "arch" }], 3.15),

    wall("a-north", "site-a", "x", -31.4, 18, 31.2, [{ center: 24.5, width: 3.4, height: 2.7, kind: "arch" }]),
    wall("a-west", "site-a", "z", 16.5, -31.4, -18, [{ center: -24, width: 3.2, height: 2.7, kind: "arch" }]),
    wall("b-north", "site-b", "x", -31.4, -31.2, -16, [{ center: -23.5, width: 3.2, height: 2.6, kind: "arch" }]),
    wall("b-east", "site-b", "z", -16.2, -31.4, -16, [{ center: -23, width: 3.0, height: 2.6, kind: "arch" }]),

    wall("terrace-rail", "defend", "x", -14.4, -3.4, 3.4, undefined, 2.7),
  ],
  stairs: [
    stairs("a-stairs", "site-a", [23.2, 0, -17.36], 0, 7),
    stairs("terrace-stairs", "defend", [0, 0, -22.44], Math.PI, 12),
  ],
  props: [
    crate("atk-crate-1", "attack", -6.5, 34.5),
    crate("atk-crate-2", "attack", 6.8, 33.8, 1.4, 1.0, 1.6),
    crate("def-crate-1", "defend", -6.2, -34.4),
    crate("def-crate-2", "defend", 6.4, -33.6, 1.5, 1.05, 1.3),
    crate("mid-crate", "mid", 4.6, 6.2, 1.3, 1.2, 1.3),
    crate("long-crate", "long", 25.2, 8.5, 1.4, 1.25, 1.8),
    crate("a-crate-1", "site-a", 21.2, -26.4, 1.5, 1.3, 1.5, 1.2 + 0.65),
    crate("a-crate-2", "site-a", 27.6, -23.2, 1.3, 1.1, 1.3, 1.2 + 0.55),
    crate("b-crate-1", "site-b", -21.4, -22.5, 1.4, 1.2, 1.4),
    crate("b-crate-2", "site-b", -28.2, -20.6, 1.2, 1.05, 1.6),
    crate("west-crate", "west", -25.6, 8.2),
    {
      id: "long-barrier",
      kind: "cover",
      material: "metal",
      sector: "long",
      position: [24.6, 0.7, -6],
      size: [2.4, 1.4, 0.45],
    },
  ],
};
