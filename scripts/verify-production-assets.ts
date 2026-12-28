import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

const required = [
  "assets/manifest.json",
  "assets/weapons/service_pistol.glb",
  "assets/viewmodels/tactical_arms.glb",
  "assets/characters/vesper.glb",
  "assets/characters/aegis.glb",
  "assets/animations/rocketbox-combat.glb",
  "assets/hdri/abandoned_hopper_terminal_02_1k.hdr",
  "assets/hdri/abandoned_hopper_terminal_02_sky.jpg",
  "assets/props/wooden_crate_01.glb",
  "assets/props/concrete_road_barrier_02.glb",
  "assets/environments/rollershutter_door.glb",
  "assets/environments/modular_factory_facade.glb",
  "assets/environments/foundry_facade_kit.glb",
  "assets/environments/modular_fire_escape.glb",
  "assets/textures/Concrete034_Color.jpg",
  "assets/textures/Concrete015_Color.jpg",
  "assets/textures/MetalWalkway013_Color.jpg",
  "assets/textures/Concrete015_AmbientOcclusion.jpg",
  "assets/textures/Asphalt012_AmbientOcclusion.jpg",
  "assets/decals/dirt_color.jpg",
  "assets/decals/stain_color.jpg",
  "assets/hdri/abandoned_hopper_terminal_02_2k.hdr",
  "public/maps/foundry/foundry.json",
];

for (const file of required) {
  if (!existsSync(file)) {
    throw new Error(`Missing production asset: ${file}`);
  }
}

const manifest = JSON.parse(readFileSync("assets/manifest.json", "utf8")) as {
  assets?: Array<{ id: string; path: string }>;
};
if (!manifest.assets?.length) {
  throw new Error("assets/manifest.json has no assets.");
}
for (const asset of manifest.assets) {
  if (!existsSync(asset.path) && !existsSync(join(".", asset.path))) {
    throw new Error(`Manifest path missing: ${asset.path}`);
  }
}

console.log(`Verified ${manifest.assets.length} production assets.`);
