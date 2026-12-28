import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { compileMap } from "../src/engine/maps/compileMap";
import { DEV_YARD_MAP } from "../src/engine/maps/definitions/devYard";
import { SIROCCO_MAP } from "../src/engine/maps/definitions/sirocco";
import { FOUNDRY_MAP } from "../src/engine/maps/foundry/foundryDocument";
import { writeGlb, type TextureSet } from "../src/engine/maps/glbWrite";
import type { MapDocument } from "../src/engine/maps/mapDocument";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

function loadTexture(name: string): TextureSet {
  return {
    albedo: readFileSync(join(root, "public", "textures", `${name}_albedo.png`)),
    normal: readFileSync(join(root, "public", "textures", `${name}_normal.png`)),
  };
}

const textures = {
  plaster: loadTexture("plaster"),
  concrete: loadTexture("concrete"),
  sand: loadTexture("sand"),
  wood: loadTexture("wood"),
  metal: loadTexture("metal"),
  trim: loadTexture("trim"),
};

function emit(doc: MapDocument): void {
  const compiled = compileMap(doc);
  const dir = join(root, "public", "maps", doc.id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, `${doc.id}.json`), `${JSON.stringify({ ...doc, colliders: compiled.colliders }, null, 2)}\n`);
  writeFileSync(join(dir, `${doc.id}.glb`), writeGlb(compiled.buckets, textures));
  console.log(`${doc.id}: ${compiled.buckets.length} meshes, ${compiled.colliders.length} colliders`);
}

emit(SIROCCO_MAP);
emit(DEV_YARD_MAP);

const foundryDir = join(root, "public", "maps", "foundry");
mkdirSync(foundryDir, { recursive: true });
writeFileSync(join(foundryDir, "foundry.json"), `${JSON.stringify(FOUNDRY_MAP, null, 2)}\n`);
console.log(`foundry: ${FOUNDRY_MAP.modules.length} modules, ${FOUNDRY_MAP.colliders.length} colliders`);
