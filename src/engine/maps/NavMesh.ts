import type { CollisionBox, MapDocument } from "./mapDocument";

export interface NavMesh {
  cellSize: number;
  originX: number;
  originZ: number;
  width: number;
  height: number;
  walkable: Uint8Array;
  heights: Float32Array;
}

const CELL = 0.35;
const AGENT_HEIGHT = 1.85;
const MAX_STEP = 0.5;

export function buildNavMesh(doc: MapDocument, colliders: CollisionBox[]): NavMesh {
  const minX = doc.bounds.min[0];
  const minZ = doc.bounds.min[2];
  const width = Math.ceil((doc.bounds.max[0] - minX) / CELL);
  const height = Math.ceil((doc.bounds.max[2] - minZ) / CELL);
  const walkable = new Uint8Array(width * height);
  const heights = new Float32Array(width * height);

  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const wx = minX + (x + 0.5) * CELL;
      const wz = minZ + (z + 0.5) * CELL;
      const ground = groundHeight(colliders, wx, wz);
      if (ground === null) {
        continue;
      }
      if (!hasHeadroom(colliders, wx, ground, wz)) {
        continue;
      }
      const index = z * width + x;
      walkable[index] = 1;
      heights[index] = ground;
    }
  }

  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const index = z * width + x;
      if (!walkable[index]) {
        continue;
      }
      if (!hasWalkableNeighbor(walkable, heights, width, height, x, z)) {
        walkable[index] = 0;
      }
    }
  }

  return { cellSize: CELL, originX: minX, originZ: minZ, width, height, walkable, heights };
}

export function navReachable(
  mesh: NavMesh,
  from: [number, number, number],
  to: [number, number, number],
): boolean {
  const start = cellIndex(mesh, from[0], from[2]);
  const goal = cellIndex(mesh, to[0], to[2]);
  if (start < 0 || goal < 0 || !mesh.walkable[start] || !mesh.walkable[goal]) {
    return false;
  }
  const seen = new Uint8Array(mesh.walkable.length);
  const queue = [start];
  seen[start] = 1;
  while (queue.length > 0) {
    const current = queue.pop()!;
    if (current === goal) {
      return true;
    }
    const x = current % mesh.width;
    const z = Math.floor(current / mesh.width);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= mesh.width || nz >= mesh.height) {
        continue;
      }
      const next = nz * mesh.width + nx;
      if (seen[next] || !mesh.walkable[next]) {
        continue;
      }
      if (Math.abs(mesh.heights[next] - mesh.heights[current]) > MAX_STEP) {
        continue;
      }
      seen[next] = 1;
      queue.push(next);
    }
  }
  return false;
}

export function navWalkableCount(mesh: NavMesh): number {
  let count = 0;
  for (const value of mesh.walkable) {
    count += value;
  }
  return count;
}

function groundHeight(colliders: CollisionBox[], x: number, z: number): number | null {
  let best: number | null = null;
  for (const box of colliders) {
    if (x < box.min[0] || x > box.max[0] || z < box.min[2] || z > box.max[2]) {
      continue;
    }
    const top = box.max[1];
    if (top > 3.2) {
      continue;
    }
    if (best === null || top > best) {
      best = top;
    }
  }
  return best;
}

function hasHeadroom(colliders: CollisionBox[], x: number, ground: number, z: number): boolean {
  for (const box of colliders) {
    if (x < box.min[0] - 0.2 || x > box.max[0] + 0.2 || z < box.min[2] - 0.2 || z > box.max[2] + 0.2) {
      continue;
    }
    if (box.min[1] >= ground + AGENT_HEIGHT) {
      continue;
    }
    if (box.max[1] <= ground + 0.05) {
      continue;
    }
    if (box.min[1] > ground + 0.2) {
      return false;
    }
  }
  return true;
}

function hasWalkableNeighbor(
  walkable: Uint8Array,
  heights: Float32Array,
  width: number,
  height: number,
  x: number,
  z: number,
): boolean {
  const index = z * width + x;
  for (const [dx, dz] of [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
  ]) {
    const nx = x + dx;
    const nz = z + dz;
    if (nx < 0 || nz < 0 || nx >= width || nz >= height) {
      continue;
    }
    const next = nz * width + nx;
    if (walkable[next] && Math.abs(heights[next] - heights[index]) <= MAX_STEP) {
      return true;
    }
  }
  return false;
}

function cellIndex(mesh: NavMesh, x: number, z: number): number {
  const cx = Math.floor((x - mesh.originX) / mesh.cellSize);
  const cz = Math.floor((z - mesh.originZ) / mesh.cellSize);
  if (cx < 0 || cz < 0 || cx >= mesh.width || cz >= mesh.height) {
    return -1;
  }
  return cz * mesh.width + cx;
}
