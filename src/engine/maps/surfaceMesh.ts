import * as THREE from "three/webgpu";

export type SurfaceMaterialId = "floor" | "yard" | "roof" | "walkway" | "dock" | "concrete";

export interface SurfaceDef {
  id: string;
  sector: string;
  material: SurfaceMaterialId;
  min: [number, number, number];
  max: [number, number, number];
  uvMeters?: number;
}

/** Builds a UV-mapped slab whose texture scale stays in real meters. */
export function createSurfaceMesh(surface: SurfaceDef, material: THREE.Material): THREE.Mesh {
  const [minX, minY, minZ] = surface.min;
  const [maxX, maxY, maxZ] = surface.max;
  const sizeX = Math.max(0.02, maxX - minX);
  const sizeY = Math.max(0.02, maxY - minY);
  const sizeZ = Math.max(0.02, maxZ - minZ);
  const geometry = new THREE.BoxGeometry(sizeX, sizeY, sizeZ);
  const uvMeters = surface.uvMeters ?? 2;
  applyMeterUvs(geometry, sizeX, sizeY, sizeZ, uvMeters);
  const mesh = new THREE.Mesh(geometry, material);
  mesh.name = `${surface.sector}:${surface.id}`;
  mesh.position.set((minX + maxX) / 2, (minY + maxY) / 2, (minZ + maxZ) / 2);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

function applyMeterUvs(
  geometry: THREE.BufferGeometry,
  sizeX: number,
  sizeY: number,
  sizeZ: number,
  uvMeters: number,
): void {
  const position = geometry.getAttribute("position");
  const normal = geometry.getAttribute("normal");
  const uv = geometry.getAttribute("uv");
  for (let i = 0; i < position.count; i += 1) {
    const x = position.getX(i);
    const y = position.getY(i);
    const z = position.getZ(i);
    const nx = Math.abs(normal.getX(i));
    const ny = Math.abs(normal.getY(i));
    const nz = Math.abs(normal.getZ(i));
    if (ny >= nx && ny >= nz) {
      uv.setXY(i, (x + sizeX / 2) / uvMeters, (z + sizeZ / 2) / uvMeters);
    } else if (nx >= nz) {
      uv.setXY(i, (z + sizeZ / 2) / uvMeters, (y + sizeY / 2) / uvMeters);
    } else {
      uv.setXY(i, (x + sizeX / 2) / uvMeters, (y + sizeY / 2) / uvMeters);
    }
  }
  uv.needsUpdate = true;
  geometry.setAttribute("uv2", uv.clone());
}
