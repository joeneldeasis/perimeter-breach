import type RAPIER from "@dimforge/rapier3d-compat";
import * as THREE from "three/webgpu";
import type { PhysicsWorld } from "../physics/PhysicsWorld";
import type { Brush, BrushKind, MapDefinition } from "./mapTypes";

const KIND_COLOR: Record<BrushKind, number> = {
  floor: 0x8a8376,
  wall: 0xa39888,
  crate: 0xa56b34,
  metal: 0x73828b,
  site: 0x7f8d5a,
  trim: 0xb0a592,
};

export interface BuiltMap {
  group: THREE.Group;
  colliders: RAPIER.Collider[];
}

export function buildMap(map: MapDefinition, physics: PhysicsWorld): BuiltMap {
  const group = new THREE.Group();
  group.name = map.id;
  const colliders: RAPIER.Collider[] = [];
  const materials = new Map<BrushKind, THREE.MeshStandardMaterial>();

  for (const brush of map.brushes) {
    const mesh = createBrushMesh(brush, materials);
    group.add(mesh);
    colliders.push(createBrushCollider(brush, physics));
  }

  return { group, colliders };
}

function materialFor(
  kind: BrushKind,
  cache: Map<BrushKind, THREE.MeshStandardMaterial>,
): THREE.MeshStandardMaterial {
  const existing = cache.get(kind);
  if (existing) {
    return existing;
  }
  const material = new THREE.MeshStandardMaterial({
    color: KIND_COLOR[kind],
    roughness: kind === "metal" ? 0.38 : 0.86,
    metalness: kind === "metal" ? 0.55 : 0.04,
  });
  cache.set(kind, material);
  return material;
}

function createBrushMesh(
  brush: Brush,
  cache: Map<BrushKind, THREE.MeshStandardMaterial>,
): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(brush.size[0], brush.size[1], brush.size[2]);
  const mesh = new THREE.Mesh(geometry, materialFor(brush.kind, cache));
  mesh.position.set(brush.position[0], brush.position[1], brush.position[2]);
  mesh.castShadow = brush.kind !== "floor";
  mesh.receiveShadow = true;
  mesh.name = brush.id;
  return mesh;
}

function createBrushCollider(brush: Brush, physics: PhysicsWorld): RAPIER.Collider {
  const body = physics.world.createRigidBody(
    physics.rapier.RigidBodyDesc.fixed().setTranslation(
      brush.position[0],
      brush.position[1],
      brush.position[2],
    ),
  );
  const desc = physics.rapier.ColliderDesc.cuboid(
    brush.size[0] / 2,
    brush.size[1] / 2,
    brush.size[2] / 2,
  ).setFriction(0.9);
  return physics.world.createCollider(desc, body);
}

export function disposeMap(built: BuiltMap): void {
  built.group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.geometry.dispose();
    }
  });
  const materials = new Set<THREE.Material>();
  built.group.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const material = object.material;
      if (Array.isArray(material)) {
        material.forEach((entry) => materials.add(entry));
      } else {
        materials.add(material);
      }
    }
  });
  materials.forEach((material) => material.dispose());
}
