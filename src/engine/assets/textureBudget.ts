import * as THREE from "three/webgpu";

let maxTextureSize = 2048;
let runtimeAnisotropy = 4;

export function setRuntimeTextureLimit(softwareRenderer: boolean): void {
  maxTextureSize = softwareRenderer ? 256 : 2048;
}

export function setRuntimeAnisotropy(value: number): void {
  runtimeAnisotropy = Math.max(1, Math.round(value));
}

export function runtimeTextureLimit(): number {
  return maxTextureSize;
}

export function capTextureResolution(texture: THREE.Texture | null | undefined): void {
  if (!texture) {
    return;
  }
  texture.anisotropy = runtimeAnisotropy;
  const image = texture.image as { width?: number; height?: number } | undefined;
  const width = image?.width ?? 0;
  const height = image?.height ?? 0;
  if (!width || !height) {
    return;
  }
  const longest = Math.max(width, height);
  if (longest <= maxTextureSize) {
    return;
  }
  const scale = maxTextureSize / longest;
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width * scale));
  canvas.height = Math.max(1, Math.round(height * scale));
  const context = canvas.getContext("2d");
  if (!context) {
    return;
  }
  context.drawImage(image as CanvasImageSource, 0, 0, canvas.width, canvas.height);
  texture.image = canvas;
  texture.needsUpdate = true;
}

export function capObjectTextures(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      const standard = material as THREE.MeshStandardMaterial;
      capTextureResolution(standard.map);
      capTextureResolution(standard.normalMap);
      capTextureResolution(standard.roughnessMap);
      capTextureResolution(standard.metalnessMap);
      capTextureResolution(standard.aoMap);
      capTextureResolution(standard.emissiveMap);
      capTextureResolution(standard.alphaMap);
    }
  });
}
