import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join } from "node:path";

const ROOT = new URL("..", import.meta.url).pathname;

function glbJson(path) {
  const bytes = readFileSync(path);
  const jsonLength = bytes.readUInt32LE(12);
  return JSON.parse(bytes.subarray(20, 20 + jsonLength).toString());
}

function triangleCount(path) {
  if (!path.endsWith(".glb")) {
    return 0;
  }
  const json = glbJson(path);
  let triangles = 0;
  for (const mesh of json.meshes ?? []) {
    for (const primitive of mesh.primitives ?? []) {
      const accessor = primitive.indices ?? primitive.attributes?.POSITION;
      const count = json.accessors?.[accessor]?.count ?? 0;
      triangles += primitive.indices !== undefined ? count / 3 : count / 3;
    }
  }
  return Math.round(triangles);
}

function walk(dir, files = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) {
      walk(path, files);
    } else {
      files.push(path);
    }
  }
  return files;
}

const sources = {
  "assets/weapons/service_pistol.glb": {
    id: "weapon.service_pistol",
    sourceUrl: "https://polyhaven.com/a/service_pistol",
    author: "Mateusz Sadek",
    license: "CC0-1.0",
    attribution: "Poly Haven asset, CC0. Credit Poly Haven when using the live asset API.",
    textureResolution: "1024",
  },
  "assets/characters/vesper.glb": {
    id: "character.vesper",
    sourceUrl: "https://github.com/microsoft/Microsoft-Rocketbox",
    author: "Microsoft",
    license: "MIT",
    attribution: "Microsoft Rocketbox Avatar Library, MIT License. Converted by ch-bas/rocketbox-threejs.",
    textureResolution: "1024",
  },
  "assets/characters/aegis.glb": {
    id: "character.aegis",
    sourceUrl: "https://github.com/microsoft/Microsoft-Rocketbox",
    author: "Microsoft",
    license: "MIT",
    attribution: "Microsoft Rocketbox Avatar Library, MIT License. Converted by ch-bas/rocketbox-threejs.",
    textureResolution: "1024",
  },
  "assets/viewmodels/tactical_arms.glb": {
    id: "viewmodel.tactical_arms",
    sourceUrl: "https://github.com/microsoft/Microsoft-Rocketbox",
    author: "Microsoft",
    license: "MIT",
    attribution: "Extracted from Microsoft Rocketbox Military Male 01, including uniform gloves.",
    textureResolution: "1024",
  },
  "assets/animations/rocketbox-combat.glb": {
    id: "animation.locomotion_combat",
    sourceUrl: "https://github.com/microsoft/Microsoft-Rocketbox",
    author: "Microsoft; Quaternius; codepawl",
    license: "MIT and CC0-1.0",
    attribution: "Rocketbox locomotion MIT. Quaternius Universal Animation Library combat clips CC0. Crouch idle from Rocketbox motions.",
    textureResolution: "n/a",
  },
  "assets/hdri/abandoned_hopper_terminal_02_1k.hdr": {
    id: "hdri.abandoned_hopper_terminal_02",
    sourceUrl: "https://polyhaven.com/a/abandoned_hopper_terminal_02",
    author: "Sergej Majboroda",
    license: "CC0-1.0",
    attribution: "Poly Haven HDRI, CC0. Runtime uses the 1K map.",
    textureResolution: "1024",
  },
  "assets/hdri/abandoned_hopper_terminal_02_sky.jpg": {
    id: "skybox.abandoned_hopper_terminal_02",
    sourceUrl: "https://polyhaven.com/a/abandoned_hopper_terminal_02",
    author: "Sergej Majboroda",
    license: "CC0-1.0",
    attribution: "Poly Haven tonemapped panorama from the abandoned hopper terminal HDRI, CC0. Resized to 2048x1024 for runtime skybox use.",
    textureResolution: "2048",
  },
  "assets/hdri/abandoned_hopper_terminal_02_2k.hdr": {
    id: "hdri.abandoned_hopper_terminal_02_2k",
    sourceUrl: "https://polyhaven.com/a/abandoned_hopper_terminal_02",
    author: "Sergej Majboroda",
    license: "CC0-1.0",
    attribution: "Poly Haven HDRI, CC0.",
    textureResolution: "2048",
  },
};

const polyhaven = {
  "wooden_crate_01.glb": ["prop.wooden_crate_01", "James Ray Cock", "https://polyhaven.com/a/wooden_crate_01"],
  "wooden_military_crate.glb": ["prop.wooden_military_crate", "Prabhjinder Singh", "https://polyhaven.com/a/wooden_military_crate"],
  "old_military_crate.glb": ["prop.old_military_crate", "Jack Mavar", "https://polyhaven.com/a/old_military_crate"],
  "concrete_road_barrier_02.glb": ["prop.concrete_road_barrier_02", "Amal Kumar", "https://polyhaven.com/a/concrete_road_barrier_02"],
  "barrel_01.glb": ["prop.barrel_01", "Jorge Camacho", "https://polyhaven.com/a/Barrel_01"],
  "portable_generator.glb": ["prop.portable_generator", "James Ray Cock", "https://polyhaven.com/a/portable_generator"],
  "steel_frame_shelves_01.glb": ["prop.steel_frame_shelves_01", "James Ray Cock", "https://polyhaven.com/a/steel_frame_shelves_01"],
  "ammo_box.glb": ["prop.ammo_box", "DanKit", "https://polyhaven.com/a/ammo_box"],
  "utility_box_01.glb": ["prop.utility_box_01", "James Ray Cock", "https://polyhaven.com/a/utility_box_01"],
  "metal_trash_can.glb": ["prop.metal_trash_can", "GurJas Studios", "https://polyhaven.com/a/metal_trash_can"],
  "hanging_industrial_lamp.glb": ["prop.hanging_industrial_lamp", "Kuutti Siitonen", "https://polyhaven.com/a/hanging_industrial_lamp"],
  "rollershutter_door.glb": ["environment.rollershutter_door", "MP", "https://polyhaven.com/a/rollershutter_door"],
  "large_iron_gate.glb": ["environment.large_iron_gate", "Josh Dean", "https://polyhaven.com/a/large_iron_gate"],
  "modular_factory_facade.glb": ["environment.modular_factory_facade", "James Ray Cock", "https://polyhaven.com/a/modular_factory_facade"],
  "modular_industrial_pipes_01.glb": ["environment.modular_industrial_pipes_01", "Jorge Camacho", "https://polyhaven.com/a/modular_industrial_pipes_01"],
  "modular_chainlink_fence.glb": ["environment.modular_chainlink_fence", "James Ray Cock, Amal Kumar", "https://polyhaven.com/a/modular_chainlink_fence"],
};

const textures = {
  Concrete034: "https://ambientcg.com/view?id=Concrete034",
  Metal032: "https://ambientcg.com/view?id=Metal032",
  Wood051: "https://ambientcg.com/view?id=Wood051",
  Plaster001: "https://ambientcg.com/view?id=Plaster001",
  Asphalt012: "https://ambientcg.com/view?id=Asphalt012",
  CorrugatedSteel005: "https://ambientcg.com/view?id=CorrugatedSteel005",
};

const assets = [];
for (const file of walk(join(ROOT, "assets"))) {
  const rel = file.slice(ROOT.length).replace(/^\//, "");
  if (rel.endsWith("manifest.json") || rel.endsWith(".md")) {
    continue;
  }
  const base = rel.split("/").pop();
  let meta = sources[rel];
  if (!meta && polyhaven[base]) {
    const [id, author, sourceUrl] = polyhaven[base];
    meta = {
      id,
      sourceUrl,
      author,
      license: "CC0-1.0",
      attribution: "Poly Haven asset, CC0.",
      textureResolution: "1024",
    };
  }
  if (!meta && rel.startsWith("assets/decals/")) {
    meta = {
      id: `decal.${base.replace(".jpg", "")}`,
      sourceUrl: "https://ambientcg.com",
      author: "ambientCG",
      license: "CC0-1.0",
      attribution: "ambientCG SurfaceImperfections texture, CC0. Used as Foundry dirt and stain decals.",
      textureResolution: "1024",
    };
  }
  if (!meta && rel.startsWith("assets/textures/")) {
    const set = base.split("_")[0];
    meta = {
      id: `texture.${base.replace(".jpg", "")}`,
      sourceUrl: textures[set] ?? "https://ambientcg.com/",
      author: "ambientCG",
      license: "CC0-1.0",
      attribution: "ambientCG texture, CC0.",
      textureResolution: "1024",
    };
  }
  if (!meta && rel.includes("-lod")) {
    meta = {
      id: rel.includes("vesper") ? `character.${base.replace(".glb", "")}` : `character.${base.replace(".glb", "")}`,
      sourceUrl: "https://github.com/microsoft/Microsoft-Rocketbox",
      author: "Microsoft",
      license: "MIT",
      attribution: "Microsoft Rocketbox Avatar Library, MIT License.",
      textureResolution: "512",
    };
  }
  if (!meta) {
    continue;
  }
  assets.push({
    id: meta.id,
    path: rel,
    sourceUrl: meta.sourceUrl,
    author: meta.author,
    license: meta.license,
    attribution: meta.attribution,
    textureResolution: meta.textureResolution,
    triangleCount: triangleCount(file),
  });
}

assets.sort((a, b) => a.id.localeCompare(b.id));
writeFileSync(
  join(ROOT, "assets/manifest.json"),
  `${JSON.stringify(
    {
      version: 1,
      generatedAt: new Date().toISOString(),
      assets,
      blockers: [
        {
          asset: "Mixamo combat and locomotion clips",
          url: "https://www.mixamo.com/",
          reason: "Mixamo downloads require an Adobe account login.",
        },
        {
          asset: "Sketchfab realistic first-person arms",
          url: "https://sketchfab.com/3d-models",
          reason: "Sketchfab download API returned HTTP 401 without an authenticated session.",
        },
      ],
    },
    null,
    2,
  )}\n`,
);
console.log(`Wrote ${assets.length} manifest entries.`);
