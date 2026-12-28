export const PRODUCTION = {
  manifest: "/assets/manifest.json",
  pistol: "/assets/weapons/service_pistol.glb",
  arms: "/assets/viewmodels/tactical_arms.glb",
  animations: "/assets/animations/rocketbox-combat.glb",
  hdri: "/assets/hdri/abandoned_hopper_terminal_02_1k.hdr",
  hdri2k: "/assets/hdri/abandoned_hopper_terminal_02_2k.hdr",
  skybox: "/assets/hdri/abandoned_hopper_terminal_02_sky.jpg",
  characters: {
    vesper: {
      lod0: "/assets/characters/vesper.glb",
      lod1: "/assets/characters/vesper-lod1.glb",
      lod2: "/assets/characters/vesper-lod2.glb",
    },
    aegis: {
      lod0: "/assets/characters/aegis.glb",
      lod1: "/assets/characters/aegis-lod1.glb",
      lod2: "/assets/characters/aegis-lod2.glb",
    },
  },
  textures: {
    plaster: "Plaster001",
    concrete: "Concrete034",
    sand: "Asphalt012",
    wood: "Wood051",
    metal: "Metal032",
    trim: "CorrugatedSteel005",
    site: "Concrete034",
  },
} as const;

export const REQUIRED_CHARACTER_CLIPS = [
  "idle",
  "walk_fwd",
  "walk_back",
  "walk_left",
  "walk_right",
  "run_fwd",
  "run_back",
  "run_left",
  "run_right",
  "crouch_idle",
  "crouch_walk",
  "jump",
  "death",
  "hold",
  "aim",
  "shoot",
  "reload",
  "aim_full",
  "shoot_full",
  "reload_full",
] as const;

export interface DressingPlacement {
  id: string;
  url: string;
  position: [number, number, number];
  rotationY?: number;
  scale?: number;
}

export const MAP_DRESSING: Record<string, DressingPlacement[]> = {
  "dev-yard": [
    { id: "crate-a", url: "/assets/props/wooden_crate_01.glb", position: [-4.2, 0, 3.4], rotationY: 0.3 },
    { id: "crate-b", url: "/assets/props/wooden_military_crate.glb", position: [3.8, 0, 2.2], rotationY: -0.4 },
    { id: "crate-c", url: "/assets/props/old_military_crate.glb", position: [-2.6, 0, -6.4], rotationY: 1.1 },
    { id: "barrier-a", url: "/assets/props/concrete_road_barrier_02.glb", position: [0.2, 0, 1.2], rotationY: 0.1 },
    { id: "door-a", url: "/assets/environments/rollershutter_door.glb", position: [0, 0, -12.4], rotationY: 0 },
    { id: "gate-a", url: "/assets/environments/large_iron_gate.glb", position: [12.2, 0, 0], rotationY: Math.PI / 2 },
    { id: "facade-a", url: "/assets/environments/modular_factory_facade.glb", position: [-12.2, 0, -4.5], rotationY: Math.PI / 2 },
    { id: "pipes-a", url: "/assets/environments/modular_industrial_pipes_01.glb", position: [8.5, 0, -8.2], rotationY: 0.2 },
    { id: "fence-a", url: "/assets/environments/modular_chainlink_fence.glb", position: [-8, 0, 11.6], rotationY: 0 },
    { id: "barrel-a", url: "/assets/props/barrel_01.glb", position: [5.4, 0, -3.1] },
    { id: "generator-a", url: "/assets/props/portable_generator.glb", position: [-6.8, 0, -8.8], rotationY: 0.6 },
    { id: "shelves-a", url: "/assets/props/steel_frame_shelves_01.glb", position: [9.2, 0, 6.4], rotationY: -Math.PI / 2 },
    { id: "ammo-a", url: "/assets/props/ammo_box.glb", position: [-3.4, 0, 4.6] },
    { id: "utility-a", url: "/assets/props/utility_box_01.glb", position: [11.4, 0, 4.2], rotationY: -Math.PI / 2 },
    { id: "trash-a", url: "/assets/props/metal_trash_can.glb", position: [6.2, 0, 8.4] },
    { id: "lamp-a", url: "/assets/props/hanging_industrial_lamp.glb", position: [0, 3.2, 0] },
  ],
  sirocco: [
    { id: "crate-a", url: "/assets/props/wooden_crate_01.glb", position: [-2.2, 0, 4.4], rotationY: 0.2 },
    { id: "crate-b", url: "/assets/props/wooden_military_crate.glb", position: [2.6, 0, -2.8], rotationY: 0.8 },
    { id: "barrier-a", url: "/assets/props/concrete_road_barrier_02.glb", position: [0, 0, 0.4] },
    { id: "door-a", url: "/assets/environments/rollershutter_door.glb", position: [-8.4, 0, 12.2], rotationY: 0.3 },
    { id: "barrel-a", url: "/assets/props/barrel_01.glb", position: [4.8, 0, 3.2] },
    { id: "shelves-a", url: "/assets/props/steel_frame_shelves_01.glb", position: [-6.5, 0, -4.2], rotationY: 1.2 },
    { id: "generator-a", url: "/assets/props/portable_generator.glb", position: [7.2, 0, -6.4] },
    { id: "pipes-a", url: "/assets/environments/modular_industrial_pipes_01.glb", position: [10.4, 0, 2.2] },
  ],
};
