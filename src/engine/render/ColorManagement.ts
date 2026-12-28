import * as THREE from "three/webgpu";

const COLOR_SLOTS = ["map", "emissiveMap"] as const;
const DATA_SLOTS = ["normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "bumpMap", "displacementMap"] as const;

export function configureTextureColorSpace(texture: THREE.Texture | null | undefined, color: boolean): void {
  if (!texture) {
    return;
  }
  texture.colorSpace = color ? THREE.SRGBColorSpace : THREE.NoColorSpace;
}

export function applyMaterialColorManagement(material: THREE.Material): void {
  const standard = material as THREE.MeshStandardMaterial;
  for (const slot of COLOR_SLOTS) {
    configureTextureColorSpace(standard[slot], true);
  }
  for (const slot of DATA_SLOTS) {
    configureTextureColorSpace(standard[slot], false);
  }
}

export function applyObjectColorManagement(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      applyMaterialColorManagement(material);
    }
  });
}

export function applyMaterialSurfaceResponse(material: THREE.Material): void {
  const standard = material as THREE.MeshStandardMaterial;
  if (!("metalness" in standard)) {
    return;
  }
  const metal = standard.metalness ?? 0;
  const name = `${standard.name} ${material.name}`.toLowerCase();
  if (standard.metalnessMap || metal >= 0.45 || /metal|steel|iron|chrome|gun|pistol/.test(name)) {
    standard.envMapIntensity = 1.15;
    standard.roughness = Math.min(standard.roughness ?? 1, 0.72);
  } else if (/wood|crate|cloth|fabric|acu|uniform/.test(name)) {
    standard.envMapIntensity = 0.55;
  } else if (/skin|face|head/.test(name)) {
    standard.envMapIntensity = 0.7;
  } else {
    standard.envMapIntensity = 0.78;
  }
}
