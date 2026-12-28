import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import { prepareProductionObject } from "../assets/prepareProductionObject";
import { EngineError } from "../core/EngineError";
import { FOUNDRY_KITS, type FoundryDocument, type ModulePlacement } from "./foundry/foundryDocument";
import { createSurfaceMesh, type SurfaceMaterialId } from "./surfaceMesh";

const SURFACE_TEXTURE: Record<SurfaceMaterialId, { set: string; metal: number }> = {
  floor: { set: "Concrete015", metal: 0.04 },
  yard: { set: "Asphalt012", metal: 0.02 },
  roof: { set: "CorrugatedSteel005", metal: 0.16 },
  walkway: { set: "MetalWalkway013", metal: 0.22 },
  dock: { set: "Concrete034", metal: 0.05 },
  concrete: { set: "Concrete034", metal: 0.05 },
};

export async function assembleFoundry(
  doc: FoundryDocument,
  assets: AssetManager,
): Promise<THREE.Group> {
  const group = new THREE.Group();
  group.name = doc.id;
  const materials = await loadSurfaceMaterials(assets);
  for (const surface of doc.surfaces) {
    group.add(createSurfaceMesh(surface, materials[surface.material]));
  }

  const kits = new Map<string, THREE.Object3D>();
  const batches = new Map<string, ModulePlacement[]>();
  for (const placement of doc.modules) {
    const key = batchKey(placement);
    const list = batches.get(key) ?? [];
    list.push(placement);
    batches.set(key, list);
  }

  for (const placements of batches.values()) {
    const placement = placements[0];
    const kit = await loadKit(placement.kit, kits, assets);
    const source = placement.node === "*" ? kit : kit.getObjectByName(placement.node);
    if (!source) {
      throw new EngineError("asset_load", `Foundry kit ${placement.kit} is missing ${placement.node}.`);
    }
    if (needsDoubleSide(placement.kit)) {
      enableDoubleSided(source);
    }
    if (placements.length >= 4 && canInstance(source)) {
      group.add(instanceBatch(source, placements));
      continue;
    }
    for (const item of placements) {
      const instance = source.clone(true);
      instance.name = `${item.sector}:${item.id}`;
      instance.position.set(...item.position);
      instance.rotation.set(item.rotationX ?? 0, item.rotationY ?? 0, 0);
      prepareProductionObject(instance);
      group.add(instance);
    }
  }
  return group;
}

async function loadKit(
  kitId: string,
  cache: Map<string, THREE.Object3D>,
  assets: AssetManager,
): Promise<THREE.Object3D> {
  const cached = cache.get(kitId);
  if (cached) {
    return cached;
  }
  const url = FOUNDRY_KITS[kitId];
  if (!url) {
    throw new EngineError("asset_load", `Unknown Foundry kit ${kitId}.`);
  }
  const gltf = await assets.loadGltf(url);
  prepareProductionObject(gltf.scene);
  cache.set(kitId, gltf.scene);
  return gltf.scene;
}

async function loadSurfaceMaterials(
  assets: AssetManager,
): Promise<Record<SurfaceMaterialId, THREE.MeshStandardMaterial>> {
  const entries = await Promise.all(
    (Object.keys(SURFACE_TEXTURE) as SurfaceMaterialId[]).map(async (id) => {
      const spec = SURFACE_TEXTURE[id];
      const color = await assets.loadTexture(`/assets/textures/${spec.set}_Color.jpg`);
      const normal = await assets.loadTexture(`/assets/textures/${spec.set}_NormalGL.jpg`);
      const roughness = await assets.loadTexture(`/assets/textures/${spec.set}_Roughness.jpg`);
      const ao = await assets.loadTexture(`/assets/textures/${spec.set}_AmbientOcclusion.jpg`);
      color.colorSpace = THREE.SRGBColorSpace;
      normal.colorSpace = THREE.NoColorSpace;
      roughness.colorSpace = THREE.NoColorSpace;
      ao.colorSpace = THREE.NoColorSpace;
      ao.channel = 0;
      for (const texture of [color, normal, roughness, ao]) {
        texture.wrapS = THREE.RepeatWrapping;
        texture.wrapT = THREE.RepeatWrapping;
      }
      const material = new THREE.MeshStandardMaterial({
        map: color,
        normalMap: normal,
        roughnessMap: roughness,
        aoMap: ao,
        aoMapIntensity: 0.85,
        metalness: spec.metal,
        roughness: 1,
        envMapIntensity: spec.metal >= 0.15 ? 1.1 : 0.72,
        side: id === "roof" || id === "walkway" ? THREE.DoubleSide : THREE.FrontSide,
      });
      if (spec.set === "CorrugatedSteel005" || spec.set === "MetalWalkway013") {
        const metalness = await assets.loadTexture(`/assets/textures/${spec.set}_Metalness.jpg`);
        metalness.colorSpace = THREE.NoColorSpace;
        metalness.wrapS = THREE.RepeatWrapping;
        metalness.wrapT = THREE.RepeatWrapping;
        material.metalnessMap = metalness;
      }
      return [id, material] as const;
    }),
  );
  return Object.fromEntries(entries) as Record<SurfaceMaterialId, THREE.MeshStandardMaterial>;
}

function batchKey(placement: ModulePlacement): string {
  return [
    placement.sector,
    placement.kit,
    placement.node,
    placement.rotationX ?? 0,
    placement.rotationY ?? 0,
  ].join("|");
}

function canInstance(source: THREE.Object3D): boolean {
  let meshes = 0;
  let blocked = false;
  source.traverse((object) => {
    if (object instanceof THREE.SkinnedMesh) {
      blocked = true;
    } else if (object instanceof THREE.Mesh) {
      meshes += 1;
    }
  });
  return !blocked && meshes > 0;
}

function instanceBatch(source: THREE.Object3D, placements: ModulePlacement[]): THREE.Group {
  const batch = new THREE.Group();
  batch.name = `${placements[0].sector}:${placements[0].kit}:${placements[0].node}`;
  source.updateWorldMatrix(true, true);
  const rootInverse = new THREE.Matrix4().copy(source.matrixWorld).invert();
  const meshes: THREE.Mesh[] = [];
  source.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      meshes.push(object);
    }
  });

  const placementMatrix = new THREE.Matrix4();
  const localMatrix = new THREE.Matrix4();
  const instanceMatrix = new THREE.Matrix4();
  const position = new THREE.Vector3();
  const quaternion = new THREE.Quaternion();
  const scale = new THREE.Vector3(1, 1, 1);
  const euler = new THREE.Euler();

  for (const mesh of meshes) {
    const instanced = new THREE.InstancedMesh(mesh.geometry, mesh.material, placements.length);
    instanced.name = batch.name;
    instanced.castShadow = true;
    instanced.receiveShadow = true;
    instanced.frustumCulled = false;
    localMatrix.multiplyMatrices(rootInverse, mesh.matrixWorld);
    placements.forEach((placement, index) => {
      position.set(...placement.position);
      euler.set(placement.rotationX ?? 0, placement.rotationY ?? 0, 0);
      quaternion.setFromEuler(euler);
      placementMatrix.compose(position, quaternion, scale);
      instanceMatrix.multiplyMatrices(placementMatrix, localMatrix);
      instanced.setMatrixAt(index, instanceMatrix);
    });
    instanced.instanceMatrix.needsUpdate = true;
    instanced.computeBoundingSphere();
    batch.add(instanced);
  }
  return batch;
}

function needsDoubleSide(kit: string): boolean {
  return kit === "facade" || kit === "fence" || kit === "duct" || kit === "ductRound" || kit === "gutter" || kit === "shutter" || kit === "shutterWindow";
}

function enableDoubleSided(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      material.side = THREE.DoubleSide;
    }
  });
}

export function foundryModuleCount(modules: ModulePlacement[]): number {
  return modules.length;
}
