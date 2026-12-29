import type { MapMaterialId } from "./mapDocument";
import type { MeshBucket } from "./meshBuild";

export interface TextureSet {
  albedo: Uint8Array;
  normal: Uint8Array;
}

const MATERIAL_LOOK: Record<MapMaterialId, { texture: string; metallic: number; roughness: number; color: [number, number, number, number] }> = {
  plaster: { texture: "plaster", metallic: 0.02, roughness: 0.84, color: [1, 1, 1, 1] },
  concrete: { texture: "concrete", metallic: 0.04, roughness: 0.78, color: [1, 1, 1, 1] },
  sand: { texture: "sand", metallic: 0, roughness: 0.94, color: [1, 1, 1, 1] },
  wood: { texture: "wood", metallic: 0.02, roughness: 0.66, color: [1, 1, 1, 1] },
  metal: { texture: "metal", metallic: 0.72, roughness: 0.42, color: [1, 1, 1, 1] },
  trim: { texture: "trim", metallic: 0.03, roughness: 0.7, color: [1, 1, 1, 1] },
  site: { texture: "concrete", metallic: 0.03, roughness: 0.8, color: [0.78, 0.86, 0.62, 1] },
};

export function writeGlb(
  buckets: MeshBucket[],
  textures: Record<string, TextureSet>,
): Uint8Array {
  const bin: number[] = [];
  const bufferViews: object[] = [];
  const accessors: object[] = [];
  const images: object[] = [];
  const gltfTextures: object[] = [];
  const materials: object[] = [];
  const meshes: object[] = [];
  const nodes: object[] = [];
  const textureIndex = new Map<string, { albedo: number; normal: number }>();

  const align = () => {
    while (bin.length % 4 !== 0) {
      bin.push(0);
    }
  };

  const pushBytes = (bytes: Uint8Array): number => {
    align();
    const offset = bin.length;
    for (const value of bytes) {
      bin.push(value);
    }
    const view = bufferViews.length;
    bufferViews.push({ buffer: 0, byteOffset: offset, byteLength: bytes.length });
    return view;
  };

  const pushFloats = (values: number[], type: "VEC2" | "VEC3"): number => {
    const bytes = new Uint8Array(new Float32Array(values).buffer);
    const view = pushBytes(bytes);
    const accessor = accessors.length;
    const comps = type === "VEC2" ? 2 : 3;
    const min = Array.from({ length: comps }, () => Infinity);
    const max = Array.from({ length: comps }, () => -Infinity);
    for (let i = 0; i < values.length; i += comps) {
      for (let c = 0; c < comps; c += 1) {
        min[c] = Math.min(min[c], values[i + c]);
        max[c] = Math.max(max[c], values[i + c]);
      }
    }
    accessors.push({
      bufferView: view,
      componentType: 5126,
      count: values.length / comps,
      type,
      min,
      max,
    });
    return accessor;
  };

  const pushIndices = (values: number[]): number => {
    const bytes = new Uint8Array(new Uint32Array(values).buffer);
    const view = pushBytes(bytes);
    const accessor = accessors.length;
    accessors.push({
      bufferView: view,
      componentType: 5125,
      count: values.length,
      type: "SCALAR",
    });
    return accessor;
  };

  const materialIndex = (id: MapMaterialId): number => {
    const existing = materials.findIndex((entry) => (entry as { name: string }).name === id);
    if (existing >= 0) {
      return existing;
    }
    const look = MATERIAL_LOOK[id];
    let maps = textureIndex.get(look.texture);
    if (!maps) {
      const set = textures[look.texture];
      const albedoImage = images.length;
      images.push({ mimeType: "image/png", bufferView: pushBytes(set.albedo) });
      const normalImage = images.length;
      images.push({ mimeType: "image/png", bufferView: pushBytes(set.normal) });
      maps = { albedo: gltfTextures.length, normal: gltfTextures.length + 1 };
      gltfTextures.push({ source: albedoImage }, { source: normalImage });
      textureIndex.set(look.texture, maps);
    }
    const index = materials.length;
    materials.push({
      name: id,
      pbrMetallicRoughness: {
        baseColorFactor: look.color,
        metallicFactor: look.metallic,
        roughnessFactor: look.roughness,
        baseColorTexture: { index: maps.albedo },
      },
      normalTexture: { index: maps.normal },
    });
    return index;
  };

  for (const bucket of buckets) {
    const meshIndex = meshes.length;
    meshes.push({
      name: `${bucket.sector}:${bucket.material}`,
      primitives: [
        {
          attributes: {
            POSITION: pushFloats(bucket.positions, "VEC3"),
            NORMAL: pushFloats(bucket.normals, "VEC3"),
            TEXCOORD_0: pushFloats(bucket.uvs, "VEC2"),
          },
          indices: pushIndices(bucket.indices),
          material: materialIndex(bucket.material),
        },
      ],
    });
    nodes.push({ name: `${bucket.sector}:${bucket.material}`, mesh: meshIndex });
  }

  align();
  const json = {
    asset: { version: "2.0", generator: "Perimeter Breach map compiler" },
    scene: 0,
    scenes: [{ nodes: nodes.map((_, index) => index) }],
    nodes,
    meshes,
    materials,
    textures: gltfTextures,
    images,
    accessors,
    bufferViews,
    buffers: [{ byteLength: bin.length }],
  };

  const jsonBytes = new TextEncoder().encode(JSON.stringify(json));
  const jsonPad = (4 - (jsonBytes.length % 4)) % 4;
  const binBytes = Uint8Array.from(bin);
  const total = 12 + 8 + jsonBytes.length + jsonPad + 8 + binBytes.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, jsonBytes.length + jsonPad, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(jsonBytes, 20);
  out.fill(0x20, 20 + jsonBytes.length, 20 + jsonBytes.length + jsonPad);
  const binHeader = 20 + jsonBytes.length + jsonPad;
  view.setUint32(binHeader, binBytes.length, true);
  view.setUint32(binHeader + 4, 0x004e4942, true);
  out.set(binBytes, binHeader + 8);
  return out;
}
