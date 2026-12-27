import type { MapMaterialId } from "./mapDocument";

export interface MeshBucket {
  material: MapMaterialId;
  sector: string;
  positions: number[];
  normals: number[];
  uvs: number[];
  indices: number[];
}

const UV_METERS = 2;

export function createBucket(material: MapMaterialId, sector: string): MeshBucket {
  return { material, sector, positions: [], normals: [], uvs: [], indices: [] };
}

export function addBox(
  bucket: MeshBucket,
  min: [number, number, number],
  max: [number, number, number],
): void {
  const [x0, y0, z0] = min;
  const [x1, y1, z1] = max;
  face(bucket, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1]);
  face(bucket, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1]);
  face(bucket, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0]);
  face(bucket, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0]);
  face(bucket, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0]);
  face(bucket, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [0, -1, 0]);
}

export function addYawBox(
  bucket: MeshBucket,
  center: [number, number, number],
  size: [number, number, number],
  yaw: number,
): void {
  const hx = size[0] / 2;
  const hy = size[1] / 2;
  const hz = size[2] / 2;
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const corner = (lx: number, ly: number, lz: number): [number, number, number] => [
    center[0] + lx * c + lz * s,
    center[1] + ly,
    center[2] - lx * s + lz * c,
  ];
  const p = [
    corner(-hx, -hy, -hz),
    corner(hx, -hy, -hz),
    corner(hx, -hy, hz),
    corner(-hx, -hy, hz),
    corner(-hx, hy, -hz),
    corner(hx, hy, -hz),
    corner(hx, hy, hz),
    corner(-hx, hy, hz),
  ];
  const n = (x: number, z: number): [number, number, number] => [x * c + z * s, 0, -x * s + z * c];
  face(bucket, p[3], p[2], p[6], p[7], n(0, 1));
  face(bucket, p[1], p[0], p[4], p[5], n(0, -1));
  face(bucket, p[0], p[3], p[7], p[4], n(-1, 0));
  face(bucket, p[2], p[1], p[5], p[6], n(1, 0));
  face(bucket, p[7], p[6], p[5], p[4], [0, 1, 0]);
  face(bucket, p[0], p[1], p[2], p[3], [0, -1, 0]);
}

function face(
  bucket: MeshBucket,
  a: [number, number, number],
  b: [number, number, number],
  c: [number, number, number],
  d: [number, number, number],
  normal: [number, number, number],
): void {
  const base = bucket.positions.length / 3;
  for (const point of [a, b, c, d]) {
    bucket.positions.push(point[0], point[1], point[2]);
    bucket.normals.push(normal[0], normal[1], normal[2]);
    const uv = uvFor(point, normal);
    bucket.uvs.push(uv[0], uv[1]);
  }
  bucket.indices.push(base, base + 1, base + 2, base, base + 2, base + 3);
}

function uvFor(
  point: [number, number, number],
  normal: [number, number, number],
): [number, number] {
  if (Math.abs(normal[1]) > 0.5) {
    return [point[0] / UV_METERS, point[2] / UV_METERS];
  }
  if (Math.abs(normal[0]) > 0.5) {
    return [point[2] / UV_METERS, point[1] / UV_METERS];
  }
  return [point[0] / UV_METERS, point[1] / UV_METERS];
}
