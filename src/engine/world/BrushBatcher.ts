import * as THREE from "three/webgpu";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Brush, BrushKind } from "./mapTypes";

/**
 * Merges axis-aligned brushes per material kind to cut draw calls on procedural maps.
 * Rotated brushes stay as individual meshes.
 */
export function batchBrushMeshes(
  brushes: Brush[],
  materialFor: (kind: BrushKind) => THREE.MeshStandardMaterial,
): THREE.Object3D[] {
  const mergedByKind = new Map<BrushKind, THREE.BufferGeometry[]>();
  const objects: THREE.Object3D[] = [];

  for (const brush of brushes) {
    if (brush.rotation && (brush.rotation[0] !== 0 || brush.rotation[2] !== 0)) {
      objects.push(singleBrushMesh(brush, materialFor));
      continue;
    }
    const geometry = new THREE.BoxGeometry(brush.size[0], brush.size[1], brush.size[2]);
    const matrix = new THREE.Matrix4();
    matrix.makeRotationFromEuler(
      new THREE.Euler(brush.rotation?.[0] ?? 0, brush.rotation?.[1] ?? 0, brush.rotation?.[2] ?? 0),
    );
    matrix.setPosition(brush.position[0], brush.position[1], brush.position[2]);
    geometry.applyMatrix4(matrix);
    const list = mergedByKind.get(brush.kind) ?? [];
    list.push(geometry);
    mergedByKind.set(brush.kind, list);
  }

  for (const [kind, geometries] of mergedByKind) {
    if (geometries.length === 0) {
      continue;
    }
    const merged = mergeGeometries(geometries, false);
    geometries.forEach((geometry) => geometry.dispose());
    if (!merged) {
      continue;
    }
    const mesh = new THREE.Mesh(merged, materialFor(kind));
    mesh.name = `batch:${kind}`;
    mesh.castShadow = kind !== "floor";
    mesh.receiveShadow = true;
    objects.push(mesh);
  }

  return objects;
}

function singleBrushMesh(
  brush: Brush,
  materialFor: (kind: BrushKind) => THREE.MeshStandardMaterial,
): THREE.Mesh {
  const geometry = new THREE.BoxGeometry(brush.size[0], brush.size[1], brush.size[2]);
  const mesh = new THREE.Mesh(geometry, materialFor(brush.kind));
  mesh.position.set(brush.position[0], brush.position[1], brush.position[2]);
  if (brush.rotation) {
    mesh.rotation.set(brush.rotation[0], brush.rotation[1], brush.rotation[2]);
  }
  mesh.castShadow = brush.kind !== "floor";
  mesh.receiveShadow = true;
  mesh.name = brush.id;
  return mesh;
}