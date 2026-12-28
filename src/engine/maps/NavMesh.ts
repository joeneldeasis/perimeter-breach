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

export function buildNavMesh(doc: MapDocument, colliders: CollisionBox[], maxGround = 3.2): NavMesh {
  return buildNavMeshFromBounds(doc.bounds.min, doc.bounds.max, colliders, maxGround);
}

export function buildNavMeshFromBounds(
  min: [number, number, number],
  max: [number, number, number],
  colliders: CollisionBox[],
  maxGround = 3.2,
): NavMesh {
  const minX = min[0];
  const minZ = min[2];
  const width = Math.ceil((max[0] - minX) / CELL);
  const height = Math.ceil((max[2] - minZ) / CELL);
  const walkable = new Uint8Array(width * height);
  const heights = new Float32Array(width * height);

  for (let z = 0; z < height; z += 1) {
    for (let x = 0; x < width; x += 1) {
      const wx = minX + (x + 0.5) * CELL;
      const wz = minZ + (z + 0.5) * CELL;
      const ground = groundHeight(colliders, wx, wz, maxGround);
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

export function navCellIndex(mesh: NavMesh, x: number, z: number): number {
  return cellIndex(mesh, x, z);
}

export function navWorldCenter(mesh: NavMesh, index: number): { x: number; y: number; z: number } {
  const x = index % mesh.width;
  const z = Math.floor(index / mesh.width);
  return {
    x: mesh.originX + (x + 0.5) * mesh.cellSize,
    y: mesh.heights[index] ?? 0,
    z: mesh.originZ + (z + 0.5) * mesh.cellSize,
  };
}

export function navNearestWalkable(mesh: NavMesh, x: number, z: number): number {
  const start = cellIndex(mesh, x, z);
  if (start >= 0 && mesh.walkable[start]) {
    return start;
  }
  let best = -1;
  let bestDist = Infinity;
  for (let i = 0; i < mesh.walkable.length; i += 1) {
    if (!mesh.walkable[i]) {
      continue;
    }
    const world = navWorldCenter(mesh, i);
    const dist = (world.x - x) ** 2 + (world.z - z) ** 2;
    if (dist < bestDist) {
      bestDist = dist;
      best = i;
    }
  }
  return best;
}

export function findNavPath(
  mesh: NavMesh,
  from: { x: number; z: number },
  to: { x: number; z: number },
): Array<{ x: number; y: number; z: number }> {
  const start = navNearestWalkable(mesh, from.x, from.z);
  const goal = navNearestWalkable(mesh, to.x, to.z);
  if (start < 0 || goal < 0) {
    return [];
  }
  if (start === goal) {
    return [navWorldCenter(mesh, goal)];
  }

  const scratch = pathScratch(mesh.walkable.length);
  const searchId = scratch.nextSearch();
  const closedId = (searchId + 0x80000000) >>> 0;
  const { cameFrom, gScore, fScore, heap, stamp } = scratch;
  gScore[start] = 0;
  fScore[start] = heuristic(mesh, start, goal);
  stamp[start] = searchId;
  heap.reset();
  heap.push(start);

  while (heap.size > 0) {
    const current = heap.pop();
    if (stamp[current] === closedId) {
      continue;
    }
    stamp[current] = closedId;
    if (current === goal) {
      break;
    }
    const x = current % mesh.width;
    const z = Math.floor(current / mesh.width);
    for (const [dx, dz] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
      [1, 1],
      [1, -1],
      [-1, 1],
      [-1, -1],
    ]) {
      const nx = x + dx;
      const nz = z + dz;
      if (nx < 0 || nz < 0 || nx >= mesh.width || nz >= mesh.height) {
        continue;
      }
      const next = nz * mesh.width + nx;
      if (!mesh.walkable[next] || stamp[next] === closedId) {
        continue;
      }
      if (Math.abs(mesh.heights[next] - mesh.heights[current]) > 0.5) {
        continue;
      }
      if (dx !== 0 && dz !== 0) {
        const sideA = z * mesh.width + nx;
        const sideB = nz * mesh.width + x;
        if (!mesh.walkable[sideA] || !mesh.walkable[sideB]) {
          continue;
        }
      }
      const step = dx !== 0 && dz !== 0 ? 1.414 : 1;
      const tentative = gScore[current] + step;
      const seen = stamp[next] === searchId;
      if (seen && tentative >= gScore[next]) {
        continue;
      }
      stamp[next] = searchId;
      cameFrom[next] = current;
      gScore[next] = tentative;
      fScore[next] = tentative + heuristic(mesh, next, goal);
      heap.push(next);
    }
  }

  if (stamp[goal] !== searchId && stamp[goal] !== closedId) {
    return [];
  }
  const path: Array<{ x: number; y: number; z: number }> = [];
  let cursor = goal;
  while (cursor >= 0) {
    path.push(navWorldCenter(mesh, cursor));
    if (cursor === start) {
      break;
    }
    cursor = cameFrom[cursor];
  }
  path.reverse();
  return simplifyNavPath(path);
}

export function simplifyNavPath(
  path: Array<{ x: number; y: number; z: number }>,
): Array<{ x: number; y: number; z: number }> {
  if (path.length <= 2) {
    return path;
  }
  const simplified = [path[0]];
  for (let i = 1; i < path.length - 1; i += 1) {
    const prev = simplified[simplified.length - 1];
    const current = path[i];
    const next = path[i + 1];
    const ax = Math.sign(current.x - prev.x);
    const az = Math.sign(current.z - prev.z);
    const bx = Math.sign(next.x - current.x);
    const bz = Math.sign(next.z - current.z);
    if (ax !== bx || az !== bz) {
      simplified.push(current);
    }
  }
  simplified.push(path[path.length - 1]);
  return simplified;
}

export function buildOpenNavMesh(
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
  height = 0,
): NavMesh {
  const cellSize = 0.5;
  const width = Math.max(2, Math.ceil((maxX - minX) / cellSize));
  const depth = Math.max(2, Math.ceil((maxZ - minZ) / cellSize));
  const walkable = new Uint8Array(width * depth);
  const heights = new Float32Array(width * depth);
  walkable.fill(1);
  heights.fill(height);
  return { cellSize, originX: minX, originZ: minZ, width, height: depth, walkable, heights };
}

export function navWalkableCount(mesh: NavMesh): number {
  let count = 0;
  for (const value of mesh.walkable) {
    count += value;
  }
  return count;
}

function groundHeight(colliders: CollisionBox[], x: number, z: number, maxGround: number): number | null {
  let best: number | null = null;
  for (const box of colliders) {
    if (x < box.min[0] || x > box.max[0] || z < box.min[2] || z > box.max[2]) {
      continue;
    }
    const top = box.max[1];
    if (top > maxGround) {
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

function heuristic(mesh: NavMesh, index: number, goal: number): number {
  const a = navWorldCenter(mesh, index);
  const b = navWorldCenter(mesh, goal);
  return Math.hypot(a.x - b.x, a.z - b.z);
}

interface PathScratch {
  cameFrom: Int32Array;
  gScore: Float32Array;
  fScore: Float32Array;
  stamp: Uint32Array;
  heap: MinHeap;
  search: number;
  nextSearch(): number;
}

let scratch: PathScratch | null = null;

function pathScratch(length: number): PathScratch {
  if (!scratch || scratch.cameFrom.length !== length) {
    const fScore = new Float32Array(length);
    scratch = {
      cameFrom: new Int32Array(length),
      gScore: new Float32Array(length),
      fScore,
      stamp: new Uint32Array(length),
      heap: new MinHeap(fScore),
      search: 1,
      nextSearch() {
        this.search += 1;
        if (this.search >= 0x70000000) {
          this.stamp.fill(0);
          this.search = 1;
        }
        return this.search;
      },
    };
  }
  return scratch;
}

class MinHeap {
  size = 0;
  private readonly items: number[] = [];

  constructor(private readonly scores: Float32Array) {}

  reset(): void {
    this.size = 0;
  }

  push(index: number): void {
    this.items[this.size] = index;
    this.size += 1;
    this.bubbleUp(this.size - 1);
  }

  pop(): number {
    const top = this.items[0];
    this.size -= 1;
    if (this.size > 0) {
      this.items[0] = this.items[this.size];
      this.bubbleDown(0);
    }
    return top;
  }

  private bubbleUp(index: number): void {
    let i = index;
    while (i > 0) {
      const parent = Math.floor((i - 1) / 2);
      if (this.scores[this.items[i]] >= this.scores[this.items[parent]]) {
        break;
      }
      this.swap(i, parent);
      i = parent;
    }
  }

  private bubbleDown(index: number): void {
    let i = index;
    while (true) {
      const left = i * 2 + 1;
      const right = left + 1;
      let smallest = i;
      if (left < this.size && this.scores[this.items[left]] < this.scores[this.items[smallest]]) {
        smallest = left;
      }
      if (right < this.size && this.scores[this.items[right]] < this.scores[this.items[smallest]]) {
        smallest = right;
      }
      if (smallest === i) {
        break;
      }
      this.swap(i, smallest);
      i = smallest;
    }
  }

  private swap(a: number, b: number): void {
    const tmp = this.items[a];
    this.items[a] = this.items[b];
    this.items[b] = tmp;
  }
}

function cellIndex(mesh: NavMesh, x: number, z: number): number {
  const cx = Math.floor((x - mesh.originX) / mesh.cellSize);
  const cz = Math.floor((z - mesh.originZ) / mesh.cellSize);
  if (cx < 0 || cz < 0 || cx >= mesh.width || cz >= mesh.height) {
    return -1;
  }
  return cz * mesh.width + cx;
}
