import type * as THREE from "three/webgpu";

declare global {
  interface Performance {
    memory?: {
      usedJSHeapSize: number;
      totalJSHeapSize: number;
      jsHeapSizeLimit: number;
    };
  }
}

export interface HeapSnapshot {
  usedMb: number | null;
  limitMb: number | null;
}

export function readJsHeap(): HeapSnapshot {
  const memory = performance.memory;
  if (!memory) {
    return { usedMb: null, limitMb: null };
  }
  return {
    usedMb: memory.usedJSHeapSize / (1024 * 1024),
    limitMb: memory.jsHeapSizeLimit / (1024 * 1024),
  };
}

/** Rough GPU texture footprint from loaded image sources (not mip chains). */
export function estimateTextureMemoryMb(root: THREE.Object3D): number {
  const seen = new Set<THREE.Texture>();
  let bytes = 0;
  root.traverse((object) => {
    if (!("material" in object)) {
      return;
    }
    const raw = (object as THREE.Mesh).material;
    const materials = Array.isArray(raw) ? raw : [raw];
    for (const material of materials) {
      if (!material) {
        continue;
      }
      for (const key of Object.keys(material) as Array<keyof THREE.Material>) {
        const value = material[key];
        if (value && typeof value === "object" && "isTexture" in value && (value as THREE.Texture).isTexture) {
          const texture = value as THREE.Texture;
          if (seen.has(texture)) {
            continue;
          }
          seen.add(texture);
          bytes += textureByteSize(texture);
        }
      }
    }
  });
  return bytes / (1024 * 1024);
}

function textureByteSize(texture: THREE.Texture): number {
  const image = texture.image as { width?: number; height?: number; data?: ArrayLike<number> } | undefined;
  if (!image) {
    return 0;
  }
  const width = image.width ?? 0;
  const height = image.height ?? 0;
  if (width <= 0 || height <= 0) {
    return 0;
  }
  if (image.data) {
    return image.data.length;
  }
  return width * height * 4;
}