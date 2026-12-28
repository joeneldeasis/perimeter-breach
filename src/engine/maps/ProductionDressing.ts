import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import { MAP_DRESSING, PRODUCTION } from "../assets/ProductionCatalog";
import { EngineError } from "../core/EngineError";
import type { MapMaterialId } from "./mapDocument";
import { prepareProductionObject } from "../assets/prepareProductionObject";

const MATERIAL_TEXTURE: Record<string, string> = {
  ...PRODUCTION.textures,
  floor: PRODUCTION.textures.concrete,
  wall: PRODUCTION.textures.plaster,
  crate: PRODUCTION.textures.wood,
};

export async function applyProductionTextures(root: THREE.Object3D, assets: AssetManager): Promise<void> {
  const cache = new Map<string, THREE.MeshStandardMaterial>();
  const meshes: THREE.Mesh[] = [];
  root.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      meshes.push(object);
    }
  });

  for (const mesh of meshes) {
    const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    const next = [];
    for (const material of materials) {
      const key = materialName(material, mesh);
      const set = MATERIAL_TEXTURE[key];
      if (!set) {
        next.push(material);
        continue;
      }
      next.push(await productionMaterial(set, key, assets, cache));
    }
    mesh.material = Array.isArray(mesh.material) ? next : next[0];
  }
}

export async function dressMap(group: THREE.Group, assets: AssetManager, mapId: string): Promise<void> {
  const placements = MAP_DRESSING[mapId] ?? MAP_DRESSING["dev-yard"];
  if (!placements?.length) {
    throw new EngineError("asset_load", `No production dressing is registered for map ${mapId}.`);
  }
  const dressing = new THREE.Group();
  dressing.name = "production-dressing";
  for (const placement of placements) {
    const gltf = await assets.loadGltf(placement.url);
    prepareProductionObject(gltf.scene);
    const instance = gltf.scene.clone(true);
    instance.name = placement.id;
    instance.position.set(...placement.position);
    instance.rotation.y = placement.rotationY ?? 0;
    if (placement.scale) {
      instance.scale.setScalar(placement.scale);
    }
    prepareProductionObject(instance);
    dressing.add(instance);
  }
  group.add(dressing);
}

async function productionMaterial(
  set: string,
  key: string,
  assets: AssetManager,
  cache: Map<string, THREE.MeshStandardMaterial>,
): Promise<THREE.MeshStandardMaterial> {
  const existing = cache.get(key);
  if (existing) {
    return existing;
  }
  const color = await assets.loadTexture(`/assets/textures/${set}_Color.jpg`);
  const normal = await assets.loadTexture(`/assets/textures/${set}_NormalGL.jpg`);
  const roughness = await assets.loadTexture(`/assets/textures/${set}_Roughness.jpg`);
  color.colorSpace = THREE.SRGBColorSpace;
  normal.colorSpace = THREE.NoColorSpace;
  roughness.colorSpace = THREE.NoColorSpace;
  color.wrapS = THREE.RepeatWrapping;
  color.wrapT = THREE.RepeatWrapping;
  normal.wrapS = THREE.RepeatWrapping;
  normal.wrapT = THREE.RepeatWrapping;
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  color.repeat.set(2, 2);
  normal.repeat.set(2, 2);
  roughness.repeat.set(2, 2);

  const material = new THREE.MeshStandardMaterial({
    map: color,
    normalMap: normal,
    roughnessMap: roughness,
    metalness: key === "metal" || key === "trim" ? 0.72 : 0.04,
    roughness: 1,
    envMapIntensity: key === "metal" || key === "trim" ? 1.1 : 0.7,
  });
  if (set === "Metal032" || set === "CorrugatedSteel005") {
    const metalnessPath = `/assets/textures/${set}_Metalness.jpg`;
    material.metalnessMap = await assets.loadTexture(metalnessPath);
    material.metalnessMap.colorSpace = THREE.NoColorSpace;
    material.metalnessMap.wrapS = THREE.RepeatWrapping;
    material.metalnessMap.wrapT = THREE.RepeatWrapping;
  }
  cache.set(key, material);
  return material;
}

function materialName(material: THREE.Material, mesh: THREE.Mesh): string {
  const raw = material.name || mesh.name || "";
  const token = raw.includes(":") ? raw.split(":").pop() ?? raw : raw;
  return token as MapMaterialId | string;
}
