import type RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import { createStaticColliders } from "../physics/StaticColliders";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import { MapCulling } from "../render/MapCulling";
import { buildMap, disposeMap } from "../world/MapBuilder";
import type { MapDefinition } from "../world/mapTypes";
import { getMap, isDocumentMap } from "./MapRegistry";
import type { CollisionBox, MapDocument, MapSpawn } from "./mapDocument";
import { buildNavMesh, type NavMesh } from "./NavMesh";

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
  if (!isDocumentMap(id)) {
    const definition = getMap(id);
    const built = buildMap(definition, physics);
    return {
      id: definition.id,
      name: definition.name,
      group: built.group,
      spawns: definition.spawns,
      document: null,
      navmesh: null,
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
