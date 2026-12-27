import type {
  CollisionBox,
  MapDocument,
  MapMaterialId,
  StairDef,
  WallDef,
} from "./mapDocument";
import { addBox, addYawBox, createBucket, type MeshBucket } from "./meshBuild";

export interface CompiledMap {
  buckets: MeshBucket[];
  colliders: CollisionBox[];
}

export function compileMap(doc: MapDocument): CompiledMap {
  const buckets = new Map<string, MeshBucket>();
  const colliders: CollisionBox[] = [];

  const bucketFor = (material: MapMaterialId, sector: string): MeshBucket => {
    const key = `${sector}:${material}`;
    const existing = buckets.get(key);
    if (existing) {
      return existing;
    }
    const created = createBucket(material, sector);
    buckets.set(key, created);
    return created;
  };

  for (const solid of doc.solids) {
    addDetailedSolid(bucketFor(solid.material, solid.sector), solid.min, solid.max, solid.material);
    if (solid.collide !== false) {
      colliders.push({ id: solid.id, min: solid.min, max: solid.max });
    }
  }

  for (const wall of doc.walls) {
    compileWall(wall, bucketFor, colliders);
  }

  for (const stair of doc.stairs) {
    compileStair(stair, bucketFor, colliders);
  }

  for (const prop of doc.props) {
    const bucket = bucketFor(prop.material, prop.sector);
    if (prop.kind === "crate") {
      addCrate(bucket, prop.position, prop.size, prop.yaw ?? 0);
    } else {
      addYawBox(bucket, prop.position, prop.size, prop.yaw ?? 0);
    }
    colliders.push(propCollider(prop.id, prop.position, prop.size, prop.yaw ?? 0));
  }

  return { buckets: [...buckets.values()].filter((bucket) => bucket.indices.length > 0), colliders };
}

function addDetailedSolid(
  bucket: MeshBucket,
  min: [number, number, number],
  max: [number, number, number],
  material: MapMaterialId,
): void {
  addBox(bucket, min, max);
  if (material === "plaster" || material === "concrete") {
    const cap: [number, number, number] = [min[0] - 0.04, max[1], min[2] - 0.04];
    const capMax: [number, number, number] = [max[0] + 0.04, max[1] + 0.08, max[2] + 0.04];
    addBox(bucket, cap, capMax);
  }
}

function compileWall(
  wall: WallDef,
  bucketFor: (material: MapMaterialId, sector: string) => MeshBucket,
  colliders: CollisionBox[],
): void {
  const openings = [...(wall.openings ?? [])].sort((a, b) => a.center - b.center);
  const start = Math.min(wall.from, wall.to);
  const end = Math.max(wall.from, wall.to);
  let cursor = start;
  let part = 0;

  const emitSegment = (a: number, b: number, y0: number, y1: number, collide: boolean) => {
    if (b - a < 0.04 || y1 - y0 < 0.04) {
      return;
    }
    const box = wallBox(wall, a, b, y0, y1);
    const bucket = bucketFor(wall.material, wall.sector);
    addBox(bucket, box.min, box.max);
    addWallTrim(bucketFor("trim", wall.sector), wall, a, b, y0, y1);
    if (collide) {
      colliders.push({ id: `${wall.id}-${part}`, min: box.min, max: box.max });
      part += 1;
    }
  };

  for (const opening of openings) {
    const left = opening.center - opening.width / 2;
    const right = opening.center + opening.width / 2;
    emitSegment(cursor, left, wall.y0, wall.y1, true);
    emitSegment(left, right, wall.y0 + opening.height, wall.y1, true);
    addOpeningDressing(wall, opening, bucketFor);
    cursor = right;
  }
  emitSegment(cursor, end, wall.y0, wall.y1, true);
}

function addWallTrim(
  bucket: MeshBucket,
  wall: WallDef,
  a: number,
  b: number,
  y0: number,
  y1: number,
): void {
  const base = wallBox(wall, a, b, y0, Math.min(y1, y0 + 0.18), 0.06);
  const cap = wallBox(wall, a, b, Math.max(y0, y1 - 0.12), y1 + 0.06, 0.08);
  addBox(bucket, base.min, base.max);
  addBox(bucket, cap.min, cap.max);
}

function addOpeningDressing(
  wall: WallDef,
  opening: NonNullable<WallDef["openings"]>[number],
  bucketFor: (material: MapMaterialId, sector: string) => MeshBucket,
): void {
  const trim = bucketFor("trim", wall.sector);
  const wood = bucketFor("wood", wall.sector);
  const left = opening.center - opening.width / 2;
  const right = opening.center + opening.width / 2;
  const jamb = 0.12;
  addBox(trim, wallBox(wall, left - jamb, left, wall.y0, wall.y0 + opening.height, 0.05).min, wallBox(wall, left - jamb, left, wall.y0, wall.y0 + opening.height, 0.05).max);
  addBox(trim, wallBox(wall, right, right + jamb, wall.y0, wall.y0 + opening.height, 0.05).min, wallBox(wall, right, right + jamb, wall.y0, wall.y0 + opening.height, 0.05).max);
  addBox(trim, wallBox(wall, left - jamb, right + jamb, wall.y0 + opening.height, wall.y0 + opening.height + 0.14, 0.06).min, wallBox(wall, left - jamb, right + jamb, wall.y0 + opening.height, wall.y0 + opening.height + 0.14, 0.06).max);

  if (opening.kind === "arch") {
    addArch(trim, wall, opening.center, opening.width, wall.y0 + opening.height);
  } else {
    const leafWidth = opening.width * 0.46;
    const leaf = wallBox(wall, left + 0.04, left + 0.04 + leafWidth, wall.y0, wall.y0 + opening.height - 0.06, -0.08);
    addBox(wood, leaf.min, leaf.max);
  }
}

function addArch(
  bucket: MeshBucket,
  wall: WallDef,
  center: number,
  width: number,
  springY: number,
): void {
  const radius = width / 2;
  const segments = 8;
  for (let i = 0; i < segments; i += 1) {
    const t0 = Math.PI * (i / segments);
    const t1 = Math.PI * ((i + 1) / segments);
    const a = center + Math.cos(t0) * radius;
    const b = center + Math.cos(t1) * radius;
    const yA = springY + Math.sin(t0) * radius * 0.55;
    const yB = springY + Math.sin(t1) * radius * 0.55;
    const y0 = Math.min(yA, yB);
    const y1 = Math.max(yA, yB) + 0.16;
    const box = wallBox(wall, Math.min(a, b), Math.max(a, b), y0, y1, 0.07);
    addBox(bucket, box.min, box.max);
  }
}

function compileStair(
  stair: StairDef,
  bucketFor: (material: MapMaterialId, sector: string) => MeshBucket,
  colliders: CollisionBox[],
): void {
  const bucket = bucketFor(stair.material, stair.sector);
  const trim = bucketFor("trim", stair.sector);
  const forward = { x: -Math.sin(stair.yaw), z: -Math.cos(stair.yaw) };
  const right = { x: Math.cos(stair.yaw), z: -Math.sin(stair.yaw) };

  for (let i = 0; i < stair.steps; i += 1) {
    const height = stair.rise * (i + 1);
    const along = stair.run * i + stair.run / 2;
    const center: [number, number, number] = [
      stair.origin[0] + forward.x * along,
      stair.origin[1] + height / 2,
      stair.origin[2] + forward.z * along,
    ];
    addYawBox(bucket, center, [stair.width, height, stair.run], stair.yaw);
    const nose: [number, number, number] = [
      center[0] + forward.x * (stair.run / 2 + 0.03),
      stair.origin[1] + height + 0.025,
      center[2] + forward.z * (stair.run / 2 + 0.03),
    ];
    addYawBox(trim, nose, [stair.width + 0.04, 0.05, 0.08], stair.yaw);

    const hx = Math.abs(right.x) * stair.width * 0.5 + Math.abs(forward.x) * stair.run * 0.5;
    const hz = Math.abs(right.z) * stair.width * 0.5 + Math.abs(forward.z) * stair.run * 0.5;
    colliders.push({
      id: `${stair.id}-${i}`,
      min: [center[0] - hx, stair.origin[1], center[2] - hz],
      max: [center[0] + hx, stair.origin[1] + height, center[2] + hz],
    });
  }
}

function addCrate(
  bucket: MeshBucket,
  position: [number, number, number],
  size: [number, number, number],
  yaw: number,
): void {
  addYawBox(bucket, position, size, yaw);
  const band = 0.06;
  addYawBox(bucket, [position[0], position[1] + size[1] / 2 - band, position[2]], [size[0] + 0.02, band, size[2] + 0.02], yaw);
  addYawBox(bucket, [position[0], position[1] - size[1] / 2 + band, position[2]], [size[0] + 0.02, band, size[2] + 0.02], yaw);
}

function wallBox(
  wall: WallDef,
  a: number,
  b: number,
  y0: number,
  y1: number,
  extra = 0,
): { min: [number, number, number]; max: [number, number, number] } {
  const half = wall.thickness / 2 + extra;
  if (wall.axis === "x") {
    return {
      min: [a, y0, wall.fixed - half],
      max: [b, y1, wall.fixed + half],
    };
  }
  return {
    min: [wall.fixed - half, y0, a],
    max: [wall.fixed + half, y1, b],
  };
}

function propCollider(
  id: string,
  position: [number, number, number],
  size: [number, number, number],
  yaw: number,
): CollisionBox {
  const c = Math.abs(Math.cos(yaw));
  const s = Math.abs(Math.sin(yaw));
  const hx = (size[0] * c + size[2] * s) / 2;
  const hz = (size[0] * s + size[2] * c) / 2;
  return {
    id,
    min: [position[0] - hx, position[1] - size[1] / 2, position[2] - hz],
    max: [position[0] + hx, position[1] + size[1] / 2, position[2] + hz],
  };
}
