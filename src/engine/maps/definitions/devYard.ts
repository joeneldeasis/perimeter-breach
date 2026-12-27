import type { MapDocument } from "../mapDocument";

/** Lightweight textured yard for movement, collision, and material checks. */
export const DEV_YARD_MAP: MapDocument = {
  id: "dev-yard",
  name: "Dev Yard",
  theme: "dev",
  glb: "/maps/dev-yard/dev-yard.glb",
  bounds: { min: [-14, -1, -14], max: [14, 8, 14] },
  lighting: {
    sky: 0xb7c4b0,
    fog: 0xb7c4b0,
    fogNear: 28,
    fogFar: 70,
    sunColor: 0xfff1d2,
    sunIntensity: 1.9,
    sunPosition: [10, 18, 8],
    hemiSky: 0xe7f0ea,
    hemiGround: 0x6d7358,
  },
  spawns: [
    { id: "range", team: "range", position: [0, 0.05, 9], yaw: 0 },
    { id: "attack", team: "attack", position: [0, 0.05, 9], yaw: 0 },
    { id: "defend", team: "defend", position: [0, 0.05, -9], yaw: Math.PI },
  ],
  sites: [{ id: "site-a", name: "Practice Site", position: [0, 0.05, -4], radius: 3 }],
  sectors: [{ id: "yard", min: [-14, -1, -14], max: [14, 8, 14] }],
  portals: [],
  solids: [
    { id: "ground", sector: "yard", material: "sand", min: [-13.2, -0.4, -13.2], max: [13.2, 0, 13.2] },
    { id: "platform", sector: "yard", material: "concrete", min: [-3, 0, -8.2], max: [3, 0.9, -5.2] },
  ],
  walls: [
    { id: "n", material: "plaster", sector: "yard", axis: "x", fixed: -13, from: -13.2, to: 13.2, y0: 0, y1: 3.6, thickness: 0.4 },
    { id: "s", material: "plaster", sector: "yard", axis: "x", fixed: 13, from: -13.2, to: 13.2, y0: 0, y1: 3.6, thickness: 0.4 },
    { id: "w", material: "plaster", sector: "yard", axis: "z", fixed: -13, from: -13.2, to: 13.2, y0: 0, y1: 3.6, thickness: 0.4 },
    { id: "e", material: "plaster", sector: "yard", axis: "z", fixed: 13, from: -13.2, to: 13.2, y0: 0, y1: 3.6, thickness: 0.4 },
    {
      id: "arch-wall",
      material: "concrete",
      sector: "yard",
      axis: "x",
      fixed: 2,
      from: -6,
      to: 6,
      y0: 0,
      y1: 3.4,
      thickness: 0.4,
      openings: [{ center: 0, width: 2.6, height: 2.5, kind: "arch" }],
    },
  ],
  stairs: [
    { id: "steps", material: "concrete", sector: "yard", origin: [0, 0, -3.6], yaw: 0, steps: 5, rise: 0.18, run: 0.32, width: 2.2 },
  ],
  props: [
    { id: "crate-a", kind: "crate", material: "wood", sector: "yard", position: [-4.2, 0.55, 5.5], size: [1.1, 1.1, 1.1] },
    { id: "crate-b", kind: "crate", material: "wood", sector: "yard", position: [4.4, 0.5, 4.8], size: [1.3, 1.0, 1.1] },
  ],
};
