import type { CollisionBox, MapDocument, MapSpawn } from "../mapDocument";
import type { SurfaceDef } from "../surfaceMesh";

export interface ModulePlacement {
  id: string;
  sector: string;
  kit: string;
  node: string;
  position: [number, number, number];
  rotationY?: number;
  rotationX?: number;
}

export interface FoundryDocument extends MapDocument {
  kind: "foundry";
  modules: ModulePlacement[];
  surfaces: SurfaceDef[];
  colliders: CollisionBox[];
  views: MapSpawn[];
}

export const FOUNDRY_KITS: Record<string, string> = {
  facade: "/assets/environments/foundry_facade_kit.glb",
  escape: "/assets/environments/modular_fire_escape.glb",
  duct: "/assets/environments/modular_airduct_rectangular_01.glb",
  ductRound: "/assets/environments/modular_airduct_circular_01.glb",
  pipes: "/assets/environments/modular_pipes.glb",
  cables: "/assets/environments/modular_electric_cables.glb",
  gutter: "/assets/environments/modular_metal_gutter.glb",
  crane: "/assets/environments/overhead_crane.glb",
  fence: "/assets/environments/modular_chainlink_fence.glb",
  shutter: "/assets/environments/rollershutter_door.glb",
  shutterWindow: "/assets/environments/rollershutter_window_01.glb",
  gate: "/assets/environments/large_iron_gate.glb",
  industrialPipes: "/assets/environments/modular_industrial_pipes_01.glb",
  crate: "/assets/props/wooden_crate_01.glb",
  crateLong: "/assets/props/wooden_crate_02.glb",
  crateMilitary: "/assets/props/wooden_military_crate.glb",
  crateOld: "/assets/props/old_military_crate.glb",
  shelf: "/assets/props/steel_frame_shelves_01.glb",
  shelfNarrow: "/assets/props/steel_frame_shelves_02.glb",
  rack: "/assets/props/worn_metal_rack.glb",
  barrel: "/assets/props/barrel_01.glb",
  barrelWorn: "/assets/props/barrel_02.glb",
  barrier: "/assets/props/concrete_road_barrier_02.glb",
  barrierWorn: "/assets/props/concrete_road_barrier.glb",
  generator: "/assets/props/portable_generator.glb",
  lamp: "/assets/props/hanging_industrial_lamp.glb",
  fluorescent: "/assets/props/mounted_fluorescent_lights.glb",
  wallLamp: "/assets/props/industrial_wall_lamp.glb",
  sconce: "/assets/props/industrial_caged_sconce.glb",
  cageLamp: "/assets/props/caged_hanging_light.glb",
  ammo: "/assets/props/ammo_box.glb",
  utility: "/assets/props/utility_box_01.glb",
  utilityWorn: "/assets/props/utility_box_02.glb",
  power: "/assets/props/power_box_01.glb",
  trash: "/assets/props/metal_trash_can.glb",
  cart: "/assets/props/industrial_storage_cart.glb",
  handTruck: "/assets/props/hand_truck.glb",
  cardboard: "/assets/props/cardboard_box_01.glb",
  cement: "/assets/props/cement_bag.glb",
  plastic: "/assets/props/plastic_crate_02.glb",
  camera: "/assets/props/security_camera_01.glb",
  alarm: "/assets/props/fire_alarm.glb",
  aircon: "/assets/props/exterior_aircon_unit.glb",
  securityLight: "/assets/props/security_light.glb",
  ladder: "/assets/props/ladder_sectioned_01.glb",
};

const MODULE = 3;

export function buildFoundryDocument(): FoundryDocument {
  const modules: ModulePlacement[] = [];
  const surfaces: SurfaceDef[] = [];
  const colliders: CollisionBox[] = [];
  let serial = 0;
  const nextId = (prefix: string) => `${prefix}-${serial++}`;

  const addModule = (
    sector: string,
    kit: string,
    node: string,
    position: [number, number, number],
    rotationY = 0,
    rotationX = 0,
  ) => {
    modules.push({
      id: nextId(node),
      sector,
      kit,
      node,
      position,
      rotationY,
      rotationX,
    });
  };

  const addBox = (id: string, min: [number, number, number], max: [number, number, number]) => {
    colliders.push({ id, min, max });
  };

  const addSurface = (surface: SurfaceDef) => {
    surfaces.push(surface);
  };

  // Floors and yard. Visual slabs stay separate from the collision hulls below.
  addSurface({ id: "hall-floor", sector: "hall", material: "floor", min: [-12, -0.08, -9], max: [12, 0, 9], uvMeters: 1.35 });
  addSurface({ id: "west-floor", sector: "west", material: "floor", min: [-21, -0.08, -6], max: [-12, 0, 6], uvMeters: 1.35 });
  addSurface({ id: "dock-floor", sector: "dock", material: "dock", min: [12, 0.97, -6], max: [18, 1.05, 6], uvMeters: 2 });
  addSurface({ id: "dock-base", sector: "dock", material: "concrete", min: [12, -0.08, -6], max: [18, 0.97, 6], uvMeters: 2 });
  addSurface({ id: "yard-floor", sector: "yard", material: "yard", min: [-18, -0.08, 9], max: [18, 0, 21], uvMeters: 2.5 });
  addSurface({ id: "alley-floor", sector: "alley", material: "yard", min: [-21, -0.08, -18], max: [18, 0, -9], uvMeters: 2.5 });
  addSurface({ id: "mezz-deck", sector: "hall", material: "walkway", min: [-8, 3.88, -8.7], max: [4.2, 4.0, -5.5], uvMeters: 1.2 });
  addRoofWithSkylights(addSurface);
  addSurface({ id: "west-roof", sector: "west", material: "roof", min: [-21.3, 6.15, -6.3], max: [-11.8, 6.28, 6.3], uvMeters: 1.6 });
  addSurface({ id: "dock-roof", sector: "dock", material: "roof", min: [11.8, 6.15, -6.3], max: [18.3, 6.28, 6.3], uvMeters: 1.6 });

  addBox("hall-floor", [-12.2, -0.4, -9.2], [12.2, 0, 9.2]);
  addBox("west-floor", [-21.2, -0.4, -6.2], [-11.8, 0, 6.2]);
  addBox("dock-floor", [11.8, -0.4, -6.2], [18.2, 1.05, 6.2]);
  addBox("yard-floor", [-18.2, -0.4, 8.8], [18.2, 0, 21.2]);
  addBox("alley-floor", [-21.2, -0.4, -18.2], [18.2, 0, -8.8]);
  addBox("mezz-deck", [-8, 3.82, -8.7], [4.2, 4.0, -5.5]);

  // Perimeter containment. These hulls sit behind the fence and exterior walls.
  addBox("bound-s", [-18.4, 0, 21.0], [18.4, 3.2, 21.4]);
  addBox("bound-n", [-21.4, 0, -18.4], [18.4, 3.2, -18.0]);
  addBox("bound-w", [-21.4, 0, -18.2], [-21.0, 3.2, 21.2]);
  addBox("bound-e", [18.0, 0, -18.2], [18.4, 3.2, 21.2]);

  placeWallRun(addModule, "hall", "x", 9, -12, 12, 0, [
    { from: -3, to: 3, kind: "garage" },
    { from: 6, to: 9, kind: "door" },
  ]);
  placeWallRun(addModule, "hall", "x", 9, -12, 12, 3, [
    { from: -9, to: -6, kind: "window" },
    { from: -3, to: 0, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "x", 9, -12, 12, 6, [
    { from: -9, to: -6, kind: "window" },
    { from: 0, to: 3, kind: "window" },
    { from: 6, to: 9, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "x", -9, -12, 12, 0, [
    { from: -3, to: 0, kind: "door" },
    { from: -9, to: -6, kind: "window" },
    { from: 6, to: 9, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "x", -9, -12, 12, 3, [
    { from: -6, to: -3, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "x", -9, -12, 12, 6, [
    { from: -9, to: -6, kind: "window" },
    { from: -3, to: 0, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "z", -12, -9, 9, 0, [{ from: 0, to: 3, kind: "door" }]);
  placeWallRun(addModule, "hall", "z", -12, -9, 9, 3, [
    { from: -6, to: -3, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "z", -12, -9, 9, 6, [
    { from: -3, to: 0, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "z", 12, -9, 9, 0, [{ from: -3, to: 3, kind: "garage" }]);
  placeWallRun(addModule, "hall", "z", 12, -9, 9, 3, [
    { from: -6, to: -3, kind: "window" },
    { from: 3, to: 6, kind: "window" },
  ]);
  placeWallRun(addModule, "hall", "z", 12, -9, 9, 6, [
    { from: -6, to: -3, kind: "window" },
    { from: 0, to: 3, kind: "window" },
  ]);

  placeWallRun(addModule, "west", "z", -21, -6, 6, 0, [{ from: 0, to: 3, kind: "door" }]);
  placeWallRun(addModule, "west", "z", -21, -6, 6, 3, [{ from: 1.5, to: 4.5, kind: "window" }]);
  placeWallRun(addModule, "west", "x", -6, -21, -12, 0, []);
  placeWallRun(addModule, "west", "x", -6, -21, -12, 3, [{ from: -18, to: -15, kind: "window" }]);
  placeWallRun(addModule, "west", "x", 6, -21, -12, 0, []);
  placeWallRun(addModule, "west", "x", 6, -21, -12, 3, [{ from: -18, to: -15, kind: "window" }]);

  placeWallRun(addModule, "dock", "z", 18, -6, 6, 0, [{ from: 0, to: 3, kind: "door" }]);
  placeWallRun(addModule, "dock", "z", 18, -6, 6, 3, [{ from: 1.5, to: 4.5, kind: "window" }]);
  placeWallRun(addModule, "dock", "x", -6, 12, 18, 0, []);
  placeWallRun(addModule, "dock", "x", -6, 12, 18, 3, []);
  placeWallRun(addModule, "dock", "x", 6, 12, 18, 0, [{ from: 12, to: 18, kind: "garage" }]);
  placeWallRun(addModule, "dock", "x", 6, 12, 18, 3, []);

  // Collision walls follow the same openings as the facade modules.
  wallCollider(addBox, "hall-s", "x", 9, -12, 12, 0, 9.2, [
    { from: -3, to: 3 },
    { from: 6.2, to: 8.8 },
  ]);
  wallCollider(addBox, "hall-n", "x", -9, -12, 12, 0, 9.2, [{ from: -2.8, to: -0.2 }]);
  wallCollider(addBox, "hall-w", "z", -12, -9, 9, 0, 9.2, [{ from: 0.2, to: 2.8 }]);
  wallCollider(addBox, "hall-e", "z", 12, -9, 9, 0, 9.2, [{ from: -2.8, to: 2.8 }]);
  wallCollider(addBox, "west-w", "z", -21, -6, 6, 0, 6.2, [{ from: 0.2, to: 2.8 }]);
  wallCollider(addBox, "west-n", "x", -6, -21, -12, 0, 6.2, []);
  wallCollider(addBox, "west-s", "x", 6, -21, -12, 0, 6.2, []);
  wallCollider(addBox, "dock-e", "z", 18, -6, 6, 0, 6.2, [{ from: 0.2, to: 2.8 }]);
  wallCollider(addBox, "dock-n", "x", -6, 12, 18, 0, 6.2, []);
  wallCollider(addBox, "dock-s", "x", 6, 12, 18, 1.05, 6.2, [{ from: 12.2, to: 17.8 }]);

  // Mezzanine stair: fire-escape flight rises 4.01 m over 3 m.
  addModule("hall", "escape", "modular_fire_escape_stairs", [5.9, 0.9, -7.1], Math.PI);
  addModule("hall", "escape", "modular_fire_escape_platform_middle", [3.3, -0.08, -7.1], Math.PI);
  addModule("hall", "escape", "modular_fire_escape_platform_middle", [-1.4, -0.08, -7.1], Math.PI);
  addModule("hall", "escape", "modular_fire_escape_platform_middle", [-5.8, -0.08, -7.1], Math.PI);
  addModule("hall", "escape", "modular_fire_escape_railing_middle", [-1.2, -1.12, -5.7], 0);
  addModule("hall", "escape", "modular_fire_escape_railing_middle", [-5.6, -1.12, -5.7], 0);
  for (let step = 0; step < 24; step += 1) {
    const y = (step + 1) * (4 / 24);
    const x1 = 8.0 - step * (4 / 24);
    const x0 = x1 - 4 / 24;
    addBox(`stair-${step}`, [x0, 0, -7.75], [x1, y, -6.45]);
  }
  addBox("mezz-rail-s", [-8, 4.0, -5.62], [3.4, 5.05, -5.46]);
  addBox("mezz-rail-w", [-8.12, 4.0, -8.7], [-7.96, 5.05, -5.5]);

  // Hall-to-dock steps, because the loading platform sits 1.05 m above the hall floor.
  for (let step = 0; step < 3; step += 1) {
    const y = (step + 1) * 0.35;
    const x0 = 10.82 + step * 0.4;
    const x1 = x0 + 0.4;
    addBox(`dock-hall-step-${step}`, [x0, 0, -1.3], [x1, y, 1.3]);
    addSurface({
      id: `dock-hall-step-${step}`,
      sector: "hall",
      material: "concrete",
      min: [x0, y - 0.35, -1.3],
      max: [x1, y, 1.3],
      uvMeters: 1.2,
    });
  }

  // Dock steps from the yard up to the 1.05 m platform.
  for (let step = 0; step < 3; step += 1) {
    const y = (step + 1) * 0.35;
    const z0 = 6.05 + step * 0.38;
    addBox(`dock-step-${step}`, [13.7, 0, z0], [16.3, y, z0 + 0.38]);
    addSurface({
      id: `dock-step-${step}`,
      sector: "yard",
      material: "concrete",
      min: [13.7, y - 0.35, z0],
      max: [16.3, y, z0 + 0.38],
      uvMeters: 1.2,
    });
  }

  placeCorners(addModule);
  placeTrim(addModule);
  placeOpenings(addModule);
  placeColumns(addModule, addBox);
  placeRoofServices(addModule);
  placeProps(addModule, addBox);
  placeHallCover(addModule, addBox);
  placeFence(addModule, addBox);
  placeSkylights(addModule, surfaces);

  const spawns: MapSpawn[] = [
    { id: "attack-yard-w", team: "attack", position: [-8, 0.05, 16.5], yaw: 0 },
    { id: "attack-yard-c", team: "attack", position: [0, 0.05, 17.2], yaw: 0 },
    { id: "attack-yard-e", team: "attack", position: [8.5, 0.05, 16.2], yaw: 0 },
    { id: "attack-dock", team: "attack", position: [15.2, 1.1, 0.4], yaw: Math.PI / 2 },
    { id: "attack-gate", team: "attack", position: [-14.5, 0.05, 14.2], yaw: 0.3 },
    { id: "attack-apron", team: "attack", position: [4.2, 0.05, 12.4], yaw: 0 },
    { id: "defend-alley-w", team: "defend", position: [-8, 0.05, -14.2], yaw: Math.PI },
    { id: "defend-alley-e", team: "defend", position: [7.5, 0.05, -14.4], yaw: Math.PI },
    { id: "defend-west", team: "defend", position: [-16.5, 0.05, 0.2], yaw: -Math.PI / 2 },
    { id: "defend-mezz", team: "defend", position: [-2.2, 4.05, -7.1], yaw: Math.PI },
    { id: "defend-alley-n", team: "defend", position: [0.4, 0.05, -16.2], yaw: Math.PI },
    { id: "defend-east-alley", team: "defend", position: [14.6, 0.05, -12.5], yaw: Math.PI },
  ];

  return {
    kind: "foundry",
    id: "foundry",
    name: "Foundry",
    theme: "dev",
    glb: "",
    bounds: { min: [-22, -1, -19], max: [19, 12, 22] },
    lighting: {
      sky: 0x8ea0b5,
      fog: 0x9aabbc,
      fogNear: 36,
      fogFar: 90,
      sunColor: 0xffe2b8,
      sunIntensity: 2.4,
      sunPosition: [14, 22, 18],
      hemiSky: 0xd5e2ef,
      hemiGround: 0x5c564c,
    },
    spawns,
    sites: [{ id: "foundry-floor", name: "Foundry Floor", position: [0, 0.05, 0], radius: 4 }],
    sectors: [
      { id: "hall", min: [-12.4, -1, -9.4], max: [12.4, 11, 9.4] },
      { id: "west", min: [-21.4, -1, -6.4], max: [-11.6, 8, 6.4] },
      { id: "dock", min: [11.6, -1, -6.4], max: [18.4, 8, 6.4] },
      { id: "yard", min: [-18.4, -1, 8.6], max: [18.4, 8, 21.4] },
      { id: "alley", min: [-21.4, -1, -18.4], max: [18.4, 8, -8.6] },
    ],
    portals: [
      { from: "hall", to: "west" },
      { from: "hall", to: "dock" },
      { from: "hall", to: "yard" },
      { from: "hall", to: "alley" },
      { from: "dock", to: "yard" },
      { from: "west", to: "alley" },
      { from: "dock", to: "alley" },
    ],
    solids: [],
    walls: [],
    stairs: [],
    props: [],
    modules,
    surfaces,
    colliders,
    views: [
      { id: "view-yard", team: "range", position: [-2.2, 0.05, 18.4], yaw: -0.08 },
      { id: "view-hall", team: "range", position: [-0.6, 0.05, 7.1], yaw: 0.02 },
      { id: "view-west", team: "range", position: [-17.6, 0.05, 0.8], yaw: 0.28 },
      { id: "view-dock", team: "range", position: [16.6, 1.1, 0.4], yaw: 0.18 },
      { id: "view-mezz", team: "range", position: [3.1, 4.05, -7.0], yaw: -1.42 },
    ],
  };
}

type AddModule = (
  sector: string,
  kit: string,
  node: string,
  position: [number, number, number],
  rotationY?: number,
  rotationX?: number,
) => void;

type AddBox = (id: string, min: [number, number, number], max: [number, number, number]) => void;

interface Opening {
  from: number;
  to: number;
  kind: "door" | "window" | "garage";
}

function placeWallRun(
  add: AddModule,
  sector: string,
  axis: "x" | "z",
  fixed: number,
  from: number,
  to: number,
  y: number,
  openings: Opening[],
): void {
  for (let cursor = from; cursor < to - 0.01; cursor += MODULE) {
    const end = Math.min(to, cursor + MODULE);
    const width = end - cursor;
    if (width < 2.9) {
      continue;
    }
    const opening = openings.find((item) => item.from < end - 0.05 && item.to > cursor + 0.05);
    if (opening?.kind === "garage") {
      if (Math.abs(cursor - opening.from) < 0.05) {
        placeGarage(add, sector, axis, fixed, opening, y);
      }
      if (opening.to > end + 0.05) {
        cursor = opening.to - MODULE;
      }
      continue;
    }
    const node =
      opening?.kind === "door" && y === 0
        ? "wall_door_centered_large_01"
        : opening?.kind === "window"
          ? "wall_window_centered_large_01"
          : "wall_standard_standard_01";
    placeFacade(add, sector, axis, fixed, end, y, node);
    if (node === "wall_window_centered_large_01") {
      placeFacade(add, sector, axis, fixed, end, y, "window_centered_large_01");
    }
  }
}

function placeGarage(
  add: AddModule,
  sector: string,
  axis: "x" | "z",
  fixed: number,
  opening: Opening,
  y: number,
): void {
  placeFacade(add, sector, axis, fixed, opening.to, y, "wall_door_garage_door_01");
  placeFacade(add, sector, axis, fixed, opening.to, y + 2.15, "door_garage_door_01");
}

function placeFacade(
  add: AddModule,
  sector: string,
  axis: "x" | "z",
  fixed: number,
  rightEdge: number,
  y: number,
  node: string,
): void {
  if (axis === "x") {
    add(sector, "facade", node, [rightEdge, y, fixed], 0);
  } else {
    add(sector, "facade", node, [fixed, y, rightEdge - MODULE], Math.PI / 2);
  }
}

function placeCorners(add: AddModule): void {
  const corners: Array<[string, number, number, number]> = [
    ["hall", -12, -9, 0],
    ["hall", 12, -9, Math.PI / 2],
    ["hall", 12, 9, Math.PI],
    ["hall", -12, 9, -Math.PI / 2],
    ["west", -21, -6, 0],
    ["west", -21, 6, -Math.PI / 2],
    ["dock", 18, -6, Math.PI / 2],
    ["dock", 18, 6, Math.PI],
  ];
  for (const [sector, x, z, yaw] of corners) {
    add(sector, "facade", "wall_standard_corner_large_01", [x, 0, z], yaw);
    add(sector, "facade", "wall_standard_corner_large_01", [x, 3, z], yaw);
    if (sector === "hall") {
      add(sector, "facade", "wall_standard_corner_large_01", [x, 6, z], yaw);
    }
  }
}

function placeTrim(add: AddModule): void {
  for (let x = -9; x <= 12; x += MODULE) {
    add("hall", "facade", "base_standard_standard_01", [x, 0, 9.02], 0);
    add("hall", "facade", "cornice01_standard_standard_01", [x, 9, 9.02], 0);
    add("hall", "facade", "base_standard_standard_01", [x, 0, -9.02], Math.PI);
    add("hall", "facade", "cornice01_standard_standard_01", [x, 9, -9.02], Math.PI);
  }
}

function placeOpenings(add: AddModule): void {
  add("hall", "facade", "door_centered_large_01", [9, 0, 9], 1.35);
  add("hall", "facade", "door_centered_large_01", [0, 0, -9], Math.PI + 1.2);
  add("hall", "facade", "door_centered_large_01", [-12, 0, 3], Math.PI / 2 + 1.2);
  add("west", "facade", "door_centered_large_01", [-21, 0, 3], Math.PI / 2 + 1.2);
  add("dock", "facade", "door_centered_large_01", [18, 0, 3], -Math.PI / 2 + 1.2);
  add("yard", "gate", "*", [0, 0, 20.4], 0);
  add("dock", "shutterWindow", "rollershutter_window_01", [18.05, 1.4, -3.2], -Math.PI / 2);
  add("west", "shutterWindow", "rollershutter_window_01", [-21.05, 1.4, 3.2], Math.PI / 2);
}

function placeColumns(add: AddModule, addBox: AddBox): void {
  const spots: Array<[number, number]> = [
    [-6.4, -2.4],
    [6.4, -2.4],
    [-6.4, 3.4],
    [6.4, 3.4],
  ];
  spots.forEach(([x, z], index) => {
    add("hall", "facade", "wall_pier_standard_01", [x, 0, z], 0);
    add("hall", "facade", "wall_pier_standard_01", [x, 3, z], 0);
    add("hall", "facade", "wall_pier_standard_01", [x, 6, z], 0);
    addBox(`column-${index}`, [x - 0.24, 0, z - 0.08], [x + 0.24, 9.15, z + 0.2]);
  });
}

function placeRoofServices(add: AddModule): void {
  for (let z = -5.4; z <= 5.4; z += 3.6) {
    add("hall", "duct", "modular_airduct_rectangular_01_tripple_01", [-4.5, 8.35, z], 0);
    add("hall", "duct", "modular_airduct_rectangular_01_tripple_01", [4.5, 8.35, z], 0);
  }
  for (let z = -6.2; z <= 6.2; z += 2.2) {
    add("hall", "ductRound", "modular_airduct_circular_triple", [-1.6, 8.05, z], Math.PI / 2);
    add("hall", "ductRound", "modular_airduct_circular_triple", [1.6, 8.05, z], Math.PI / 2);
  }
  for (let x = -6; x <= 6; x += 4) {
    add("hall", "pipes", "pipe_thin_200cm_metal", [x, 8.55, -8.55], 0);
    add("hall", "pipes", "pipe_200cm_metal", [x, 2.2, 8.7], 0);
    add("hall", "pipes", "pipe_200cm_metal", [x, 7.6, -8.55], 0);
  }
  for (const [x, z] of [
    [-6, -3],
    [0, -3],
    [6, -3],
    [-6, 3],
    [0, 3],
    [6, 3],
  ] as Array<[number, number]>) {
    add("hall", "fluorescent", "mounted_fluorescent_lights_a", [x, 8.95, z], 0);
    add("hall", "cageLamp", "*", [x, 8.05, z + 1.15], 0);
  }
  add("west", "fluorescent", "mounted_fluorescent_lights_a", [-16.5, 5.7, -2.4], Math.PI / 2);
  add("west", "fluorescent", "mounted_fluorescent_lights_a", [-16.5, 5.7, 2.4], Math.PI / 2);
  add("dock", "fluorescent", "mounted_fluorescent_lights_a", [15.2, 5.7, -2.2], Math.PI / 2);
  add("dock", "fluorescent", "mounted_fluorescent_lights_a", [15.2, 5.7, 2.2], Math.PI / 2);
  add("hall", "gutter", "modular_metal_gutter", [0, 9.05, 9.15], 0);
  add("hall", "crane", "overhead_crane_rails", [0, 8.82, -1.4], Math.PI / 2);
  add("hall", "crane", "overhead_crane_rails", [0, 8.82, 2.6], Math.PI / 2);
  add("hall", "crane", "overhead_crane_winch", [0.1, 8.35, 0.5], Math.PI / 2);
  add("hall", "cables", "cable_box_4way", [-11.7, 3.4, -6.2], Math.PI / 2);
  add("hall", "cables", "cable_box_4way", [11.7, 3.4, 6.4], -Math.PI / 2);
  add("west", "duct", "modular_airduct_rectangular_01_tripple_01", [-16.4, 5.2, 0], Math.PI / 2);
  add("dock", "duct", "modular_airduct_rectangular_01_tripple_01", [15.1, 5.2, 0], Math.PI / 2);
}

function placeProps(add: AddModule, addBox: AddBox): void {
  const crates: Array<[string, number, number, number, number]> = [
    ["crate", -7.4, 0, 4.6, 0.3],
    ["crateLong", -6.2, 0, 5.5, -0.2],
    ["crate", 7.2, 0, 4.2, 0.5],
    ["crateLong", 6.1, 0, 5.3, -0.4],
    ["crate", -2.4, 0, -2.2, 0.1],
    ["crateLong", 2.6, 0, 1.8, 1.2],
    ["crate", 1.4, 0, -3.4, 0.7],
    ["crate", -8.6, 0, -1.2, 0.2],
    ["crate", -16.4, 0, -3.4, 0.4],
    ["crateLong", -17.2, 0, 2.8, -0.3],
    ["crate", 16.6, 1.05, -4.6, 0.2],
    ["crate", 15.8, 1.05, 3.4, -0.5],
    ["crate", -5.5, 0, 14.6, 0.3],
    ["crateLong", 6.2, 0, 15.1, -0.2],
    ["crate", -4.8, 0, 2.4, 0.2],
    ["crateLong", -3.6, 0, 3.1, -0.5],
    ["crate", 4.6, 0, -1.6, 0.4],
    ["crateLong", 5.5, 0, -0.6, 1.1],
    ["crate", -1.6, 0, -4.4, 0.15],
    ["crate", 2.2, 0, 4.6, -0.3],
    ["crateMilitary", -6.6, 0, -0.2, 0.6],
    ["crateOld", 6.8, 0, 2.6, -0.2],
    ["crate", -15.4, 0, 1.2, 0.25],
    ["crateLong", -18.6, 0, -0.6, 0.8],
    ["crateMilitary", -14.2, 0, 3.6, -0.4],
    ["crateOld", -17.6, 0, 4.4, 0.2],
    ["barrel", 14.6, 1.05, 1.6, 0],
    ["barrelWorn", 16.4, 1.05, -1.4, 0],
    ["barrelWorn", -14.8, 0, -1.8, 0],
    ["crateMilitary", 14.2, 1.05, 4.2, 0.3],
    ["crate", -10.6, 0, -12.2, 0.4],
    ["crateLong", 6.8, 0, -13.2, -0.3],
  ];
  crates.forEach(([kit, x, y, z, yaw], index) => {
    const sector = y > 0.5 ? "dock" : Math.abs(x) > 12 ? (x < 0 ? "west" : "dock") : z > 9 ? "yard" : "hall";
    add(sector, kit, "*", [x, y, z], yaw);
    const tall = kit === "barrel" || kit === "barrelWorn" ? 0.9 : 0.7;
    addBox(`crate-${index}`, [x - 0.45, y, z - 0.45], [x + 0.45, y + tall, z + 0.45]);
  });

  const shelves: Array<[number, number, number]> = [
    [-10.6, 0, -4.5],
    [-10.6, 0, 4.4],
    [-18.8, 0, -3.2],
    [-18.8, 0, 3.4],
    [-13.4, 0, -4.8],
    [10.5, 0, -5.2],
    [16.6, 1.05, -4.6],
    [-3.5, 4.0, -7.4],
  ];
  shelves.forEach(([x, y, z], index) => {
    const sector = y > 3 ? "hall" : x < -12 ? "west" : x > 12 ? "dock" : "hall";
    add(sector, "shelf", "*", [x, y, z], x < 0 ? Math.PI / 2 : -Math.PI / 2);
    addBox(`shelf-${index}`, [x - 0.35, y, z - 0.6], [x + 0.35, y + 2.1, z + 0.6]);
  });

  add("west", "rack", "*", [-15.2, 0, -4.6], 0);
  addBox("rack-west", [-15.7, 0, -4.95], [-14.7, 1.9, -4.25]);
  add("west", "shelfNarrow", "*", [-13.5, 0, 4.7], Math.PI / 2);
  addBox("shelf-west-narrow", [-13.9, 0, 4.15], [-13.1, 2.0, 5.25]);
  add("alley", "shelfNarrow", "*", [3.4, 0, -16.6], 0);
  addBox("shelf-alley-narrow", [2.8, 0, -17.0], [4.0, 2.0, -16.2]);
  add("hall", "rack", "*", [8.4, 0, -6.6], Math.PI / 2);
  addBox("rack-hall", [8.05, 0, -7.1], [8.75, 1.9, -6.1]);

  const yardProps: Array<[string, string, number, number, number]> = [
    ["cart", "industrial_storage_cart", -12.4, 12.2, 0.6],
    ["barrel", "barrel_01", -1.6, 11.2, 0],
    ["barrelWorn", "barrel_02", 1.8, 11.5, 0],
    ["barrel", "barrel_01", 14.8, 18.4, 0],
    ["trash", "metal_trash_can", -16.2, 18.6, 0],
    ["cement", "cement_bag", 2.2, 15.6, 0.3],
    ["cardboard", "cardboard_box_01", -4.8, 15.2, 0.2],
    ["plastic", "plastic_crate_02", 5.1, 14.4, -0.3],
    ["generator", "portable_generator", -9.6, 17.4, 0.4],
    ["barrier", "concrete_road_barrier_02", 9.4, 13.6, 0.1],
    ["barrierWorn", "concrete_road_barrier", -3.2, 18.2, 0],
    ["crateMilitary", "wooden_military_crate", 11.6, 16.8, -0.4],
    ["handTruck", "hand_truck", 13.4, 12.6, 1.1],
  ];
  yardProps.forEach(([kit, _node, x, z, yaw], index) => {
    add("yard", kit, "*", [x, 0, z], yaw);
    addBox(`yard-prop-${index}`, [x - 0.55, 0, z - 0.4], [x + 0.55, 0.9, z + 0.4]);
  });

  add("hall", "ammo", "*", [-1.2, 0, 3.4], 0.2);
  add("hall", "utility", "*", [-11.7, 1.2, -7.4], Math.PI / 2);
  add("hall", "power", "*", [11.7, 1.1, 7.2], -Math.PI / 2);
  add("hall", "alarm", "*", [-11.75, 1.6, 2.4], Math.PI / 2);
  add("hall", "camera", "*", [11.6, 4.6, -8.4], -Math.PI / 2);
  add("hall", "wallLamp", "*", [-11.75, 2.4, 4.5], Math.PI / 2);
  add("west", "utilityWorn", "*", [-20.7, 1.2, -4.4], Math.PI / 2);
  add("alley", "industrialPipes", "modular_industrial_pipes_01_pipe01", [-6, 0, -12.5], 0.2);
  add("alley", "ladder", "ladder_section_01", [10.5, 0, -10.2], 0);
  add("yard", "securityLight", "*", [-17.4, 2.6, 20.4], 0);
  add("yard", "securityLight", "*", [17.4, 2.6, 20.4], Math.PI);
}

function placeHallCover(add: AddModule, addBox: AddBox): void {
  const shelves: Array<[number, number, number, number]> = [
    [-8.7, 0, -5.6, Math.PI / 2],
    [-8.7, 0, -4.2, Math.PI / 2],
    [-8.7, 0, 4.8, Math.PI / 2],
    [-8.7, 0, 6.2, Math.PI / 2],
    [8.7, 0, -5.8, -Math.PI / 2],
    [8.7, 0, -4.4, -Math.PI / 2],
    [8.7, 0, 5.0, -Math.PI / 2],
    [8.7, 0, 6.4, -Math.PI / 2],
    [-3.8, 0, -6.6, 0],
    [-2.6, 0, -6.6, 0],
    [3.6, 0, 6.8, Math.PI],
    [2.4, 0, 6.8, Math.PI],
    [-3.4, 0, 1.8, Math.PI / 2],
    [-3.4, 0, 3.0, Math.PI / 2],
    [3.4, 0, -1.8, -Math.PI / 2],
    [3.4, 0, -3.0, -Math.PI / 2],
  ];
  shelves.forEach(([x, y, z, yaw], index) => {
    add("hall", "shelf", "*", [x, y, z], yaw);
    const alongX = Math.abs(Math.sin(yaw)) > 0.5;
    const hx = alongX ? 0.32 : 0.62;
    const hz = alongX ? 0.62 : 0.32;
    addBox(`hall-shelf-${index}`, [x - hx, y, z - hz], [x + hx, y + 2.15, z + hz]);
  });

  const stacks: Array<[string, number, number, number]> = [
    ["crateMilitary", -2.2, 0, 0.4],
    ["crateLong", 2.1, 0, 0.6],
    ["crateOld", -5.4, 0, -1.6],
    ["crateMilitary", 5.2, 0, 1.8],
    ["crate", -1.1, 0, -3.6],
    ["crateLong", 1.0, 0, 3.8],
    ["crateMilitary", -6.8, 0, 2.4],
    ["crateOld", 6.6, 0, -2.6],
    ["crate", -16.6, 0, -2.2],
    ["crateMilitary", -17.4, 0, 2.4],
    ["crateLong", -15.2, 0, 3.8],
    ["crate", 16.4, 1.05, -3.6],
    ["crateMilitary", 16.2, 1.05, 3.2],
    ["crateLong", 14.6, 1.05, -1.8],
    ["crate", -6.4, 0, -12.6],
    ["crateMilitary", 5.2, 0, -12.4],
    ["crateLong", -3.2, 0, 13.6],
    ["crate", 9.4, 0, 14.6],
    ["crateMilitary", -5.4, 4.0, -7.4],
    ["crateLong", 1.6, 4.0, -7.2],
  ];
  stacks.forEach(([kit, x, y, z], index) => {
    placeCrateStack(add, addBox, kit, x, y, z, index);
  });

  const barrels: Array<[string, number, number, number]> = [
    ["barrel", -5.2, 0, 0.6],
    ["barrelWorn", 5.6, 0, -4.2],
    ["barrel", -9.6, 0, 1.6],
    ["barrelWorn", 9.8, 0, -0.8],
    ["barrel", -18.8, 0, -0.4],
    ["barrelWorn", 15.4, 1.05, 1.4],
    ["barrel", 2.2, 0, -11.4],
    ["barrelWorn", -11.2, 0, 12.8],
  ];
  barrels.forEach(([kit, x, y, z], index) => {
    const sector = sectorFor(x, y, z);
    add(sector, kit, "*", [x, y, z], 0);
    addBox(`barrel-cover-${index}`, [x - 0.32, y, z - 0.32], [x + 0.32, y + 0.9, z + 0.32]);
  });

  add("hall", "rack", "*", [-9.4, 0, -7.4], 0);
  addBox("rack-hall-west", [-9.9, 0, -7.75], [-8.9, 1.9, -7.05]);
  add("hall", "rack", "*", [9.4, 0, 7.3], Math.PI);
  addBox("rack-hall-east", [8.9, 0, 6.95], [9.9, 1.9, 7.65]);
  add("hall", "cart", "*", [-7.4, 0, -2.8], 0.4);
  addBox("cart-hall", [-8.1, 0, -3.4], [-6.7, 1.4, -2.2]);
  add("hall", "cardboard", "*", [-8.2, 0, 3.6], 0.3);
  addBox("cardboard-hall", [-8.55, 0, 3.3], [-7.85, 0.45, 3.9]);
  add("hall", "plastic", "*", [7.6, 0, 3.8], -0.2);
  addBox("plastic-hall", [7.25, 0, 3.5], [7.95, 0.4, 4.1]);
  add("hall", "cement", "*", [7.2, 0, -7.2], 0.2);
  addBox("cement-hall", [6.9, 0, -7.5], [7.5, 0.35, -6.9]);

  const westShelves: Array<[number, number, number]> = [
    [-19.4, 0, -4.4],
    [-19.4, 0, -3.2],
    [-19.4, 0, 3.2],
    [-19.4, 0, 4.4],
    [-13.2, 0, -4.6],
    [-13.2, 0, 4.6],
  ];
  westShelves.forEach(([x, y, z], index) => {
    add("west", "shelf", "*", [x, y, z], Math.PI / 2);
    addBox(`west-aisle-${index}`, [x - 0.32, y, z - 0.62], [x + 0.32, y + 2.15, z + 0.62]);
  });
  add("west", "rack", "*", [-18.6, 0, 4.9], Math.PI / 2);
  addBox("rack-west-south", [-18.95, 0, 4.4], [-18.25, 1.9, 5.4]);
  add("west", "cart", "*", [-16.8, 0, -4.8], 1.2);
  addBox("cart-west", [-17.5, 0, -5.4], [-16.1, 1.4, -4.2]);

  add("dock", "shelfNarrow", "*", [16.8, 1.05, -1.6], -Math.PI / 2);
  addBox("shelf-dock-narrow", [16.45, 1.05, -2.15], [17.15, 3.1, -1.05]);
  add("dock", "shelf", "*", [17.1, 1.05, 4.4], -Math.PI / 2);
  addBox("shelf-dock-north", [16.78, 1.05, 3.78], [17.42, 3.2, 5.02]);
  add("dock", "handTruck", "*", [14.2, 1.05, 4.6], 0.4);
  addBox("handtruck-dock", [13.85, 1.05, 4.25], [14.55, 2.45, 4.95]);

  add("yard", "barrierWorn", "*", [-6.4, 0, 12.6], 0.1);
  addBox("yard-barrier-w", [-7.2, 0, 12.25], [-5.6, 0.85, 12.95]);
  add("yard", "barrier", "*", [6.8, 0, 12.4], -0.1);
  addBox("yard-barrier-e", [6.0, 0, 12.05], [7.6, 0.85, 12.75]);
  add("yard", "generator", "*", [-10.8, 0, 18.6], 0.3);
  addBox("yard-generator-b", [-11.3, 0, 18.2], [-10.3, 0.7, 19.0]);
  add("yard", "aircon", "*", [-11.7, 2.4, 8.4], 0);
  add("yard", "aircon", "*", [11.7, 2.4, 8.4], Math.PI);
}

function placeCrateStack(
  add: AddModule,
  addBox: AddBox,
  kit: string,
  x: number,
  y: number,
  z: number,
  index: number,
): void {
  const sector = sectorFor(x, y, z);
  const rise = kit === "crateLong" ? 0.47 : kit === "crateMilitary" || kit === "crateOld" ? 0.42 : 0.35;
  const layers = kit === "crateLong" ? 2 : 3;
  for (let layer = 0; layer < layers; layer += 1) {
    add(sector, kit, "*", [x, y + layer * rise, z], layer * 0.08);
  }
  const wide = kit === "crateOld" || kit === "crateMilitary" ? 0.7 : kit === "crateLong" ? 0.62 : 0.48;
  addBox(`stack-${index}`, [x - wide, y, z - wide], [x + wide, y + layers * rise, z + wide]);
}

function sectorFor(x: number, y: number, z: number): string {
  if (y > 3) {
    return "hall";
  }
  if (y > 0.5) {
    return "dock";
  }
  if (Math.abs(x) > 12) {
    return x < 0 ? "west" : "dock";
  }
  if (z > 9) {
    return "yard";
  }
  if (z < -9) {
    return "alley";
  }
  return "hall";
}

function placeFence(add: AddModule, addBox: AddBox): void {
  for (let x = -16; x <= 16; x += 2) {
    if (Math.abs(x) < 2.2) {
      continue;
    }
    add("yard", "fence", "modular_chainlink_fence_double", [x, 0, 20.6], 0);
  }
  for (let z = 10; z <= 20; z += 2) {
    add("yard", "fence", "modular_chainlink_fence_double", [-17.6, 0, z], Math.PI / 2);
    add("yard", "fence", "modular_chainlink_fence_double", [17.6, 0, z], Math.PI / 2);
  }
  addBox("fence-s-w", [-17.8, 0, 20.45], [-2.1, 2.4, 20.75]);
  addBox("fence-s-e", [2.1, 0, 20.45], [17.8, 2.4, 20.75]);
  addBox("fence-w", [-17.85, 0, 9.2], [-17.5, 2.4, 20.6]);
  addBox("fence-e", [17.5, 0, 9.2], [17.85, 2.4, 20.6]);
}

const SKYLIGHTS: Array<[number, number]> = [
  [-6, -2],
  [0, -2],
  [6, -2],
  [-6, 3.5],
  [0, 3.5],
  [6, 3.5],
];

function addRoofWithSkylights(addSurface: (surface: SurfaceDef) => void): void {
  const holes = SKYLIGHTS.map(([x, z]) => ({
    minX: x - 0.2,
    maxX: x + 2.4,
    minZ: z - 1.0,
    maxZ: z + 1.0,
  }));
  const xs = [-12.3, 12.3, ...holes.flatMap((hole) => [hole.minX, hole.maxX])].sort((a, b) => a - b);
  const zs = [-9.3, 9.3, ...holes.flatMap((hole) => [hole.minZ, hole.maxZ])].sort((a, b) => a - b);
  let index = 0;
  for (let ix = 0; ix < xs.length - 1; ix += 1) {
    for (let iz = 0; iz < zs.length - 1; iz += 1) {
      const minX = xs[ix];
      const maxX = xs[ix + 1];
      const minZ = zs[iz];
      const maxZ = zs[iz + 1];
      if (maxX - minX < 0.05 || maxZ - minZ < 0.05) {
        continue;
      }
      const midX = (minX + maxX) / 2;
      const midZ = (minZ + maxZ) / 2;
      if (holes.some((hole) => midX > hole.minX && midX < hole.maxX && midZ > hole.minZ && midZ < hole.maxZ)) {
        continue;
      }
      addSurface({
        id: `roof-${index++}`,
        sector: "hall",
        material: "roof",
        min: [minX, 9.15, minZ],
        max: [maxX, 9.28, maxZ],
        uvMeters: 1.6,
      });
    }
  }
}

function placeSkylights(add: AddModule, _surfaces: SurfaceDef[]): void {
  for (const [x, z] of SKYLIGHTS) {
    add("hall", "facade", "window_centered_large_01", [x + 1.5, 9.22, z], 0, -Math.PI / 2);
  }
}

function wallCollider(
  addBox: AddBox,
  id: string,
  axis: "x" | "z",
  fixed: number,
  from: number,
  to: number,
  y0: number,
  y1: number,
  openings: Array<{ from: number; to: number }>,
): void {
  const cuts = [from, ...openings.flatMap((opening) => [opening.from, opening.to]), to].sort((a, b) => a - b);
  for (let i = 0; i < cuts.length - 1; i += 1) {
    const a = cuts[i];
    const b = cuts[i + 1];
    if (b - a < 0.05) {
      continue;
    }
    const mid = (a + b) / 2;
    if (openings.some((opening) => mid > opening.from && mid < opening.to)) {
      continue;
    }
    if (axis === "x") {
      addBox(`${id}-${i}`, [a, y0, fixed - 0.18], [b, y1, fixed + 0.18]);
    } else {
      addBox(`${id}-${i}`, [fixed - 0.18, y0, a], [fixed + 0.18, y1, b]);
    }
  }
}

export const FOUNDRY_MAP = buildFoundryDocument();
