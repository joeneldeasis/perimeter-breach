import type RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import { createStaticColliders } from "../physics/StaticColliders";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { MapCulling } from "../render/MapCulling";
import { buildMap, disposeMap } from "../world/MapBuilder";
import type { Brush, MapDefinition } from "../world/mapTypes";
import { getMap, isDocumentMap } from "./MapRegistry";
import type { CollisionBox, MapDocument, MapSpawn } from "./mapDocument";
import { buildNavMesh, buildNavMeshFromBounds, type NavMesh } from "./NavMesh";
import { applyProductionTextures, dressMap } from "./ProductionDressing";
import { prepareProductionObject } from "../assets/prepareProductionObject";
import { assembleFoundry } from "./FoundryLoader";
import type { FoundryDocument } from "./foundry/foundryDocument";

export interface LoadedMap {
  id: string;
  name: string;
  group: THREE.Group;
  spawns: MapSpawn[];
  document: MapDocument | null;
  navmesh: NavMesh | null;
  culling: MapCulling | null;
  colliders: RAPIER.Collider[];
  dispose: () => void;
}

interface MapFile extends MapDocument {
  colliders: CollisionBox[];
}

export async function loadMap(
  id: string,
  physics: PhysicsWorld,
  assets: AssetManager,
): Promise<LoadedMap> {
  if (id === "foundry") {
    const doc = await assets.loadJson<FoundryDocument>("/maps/foundry/foundry.json");
    const group = await assembleFoundry(doc, assets);
    const colliders = createStaticColliders(physics, doc.colliders);
    return {
      id: doc.id,
      name: doc.name,
      group,
      spawns: doc.spawns,
      document: doc,
      navmesh: buildNavMesh(doc, doc.colliders, 4.2),
      culling: new MapCulling(doc, group),
      colliders,
      dispose: () => disposeLoaded(group),
    };
  }

  if (!isDocumentMap(id)) {
    const definition = getMap(id);
    const built = buildMap(definition, physics);
    await applyProductionTextures(built.group, assets);
    await dressMap(built.group, assets, definition.id);
    const boxes = definition.brushes.map(brushToBox);
    const bounds = boundsFromBoxes(boxes);
    return {
      id: definition.id,
      name: definition.name,
      group: built.group,
      spawns: definition.spawns,
      document: null,
      navmesh: buildNavMeshFromBounds(bounds.min, bounds.max, boxes),
      culling: null,
      colliders: built.colliders,
      dispose: () => disposeMap(built),
    };
  }

  const doc = await assets.loadJson<MapFile>(`/maps/${id}/${id}.json`);
  const gltf = await assets.loadGltf(doc.glb);
  const group = new THREE.Group();
  group.name = doc.id;
  const visual = gltf.scene;
  visual.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = true;
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (material instanceof THREE.MeshStandardMaterial) {
          material.envMapIntensity = 0.6;
          if (material.map) {
            material.map.colorSpace = THREE.SRGBColorSpace;
            material.map.anisotropy = 4;
          }
        }
      }
    }
  });
  group.add(visual);
  prepareProductionObject(visual);
  await applyProductionTextures(group, assets);
  await dressMap(group, assets, doc.id);

  const colliders = createStaticColliders(physics, doc.colliders);
  const navmesh = buildNavMesh(doc, doc.colliders);
  const culling = new MapCulling(doc, group);

  return {
    id: doc.id,
    name: doc.name,
    group,
    spawns: doc.spawns,
    document: doc,
    navmesh,
    culling,
    colliders,
    dispose: () => disposeLoaded(group),
  };
}

export function chooseSpawn(spawns: MapSpawn[]): MapSpawn {
  return (
    spawns.find((spawn) => spawn.team === "range") ??
    spawns.find((spawn) => spawn.team === "attack") ??
    spawns[0]
  );
}

function brushToBox(brush: Brush): CollisionBox {
  return {
    id: brush.id,
    min: [
      brush.position[0] - brush.size[0] / 2,
      brush.position[1] - brush.size[1] / 2,
      brush.position[2] - brush.size[2] / 2,
    ],
    max: [
      brush.position[0] + brush.size[0] / 2,
      brush.position[1] + brush.size[1] / 2,
      brush.position[2] + brush.size[2] / 2,
    ],
  };
}

function boundsFromBoxes(boxes: CollisionBox[]): {
  min: [number, number, number];
  max: [number, number, number];
} {
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (const box of boxes) {
    min[0] = Math.min(min[0], box.min[0]);
    min[1] = Math.min(min[1], box.min[1]);
    min[2] = Math.min(min[2], box.min[2]);
    max[0] = Math.max(max[0], box.max[0]);
    max[1] = Math.max(max[1], box.max[1]);
    max[2] = Math.max(max[2], box.max[2]);
  }
  return { min, max };
}

function disposeLoaded(group: THREE.Group): void {
  group.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    object.geometry.dispose();
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      material.dispose();
    }
  });
}

export type { MapDefinition };
