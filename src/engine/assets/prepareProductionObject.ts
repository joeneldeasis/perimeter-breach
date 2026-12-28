import * as THREE from "three/webgpu";
import { applyMaterialColorManagement, applyMaterialSurfaceResponse } from "../render/ColorManagement";
import { capTextureResolution } from "./textureBudget";

export function prepareProductionObject(root: THREE.Object3D): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    object.castShadow = true;
    object.receiveShadow = true;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    const next = materials.map((material) => stabilizeMaterial(material));
    object.material = Array.isArray(object.material) ? next : next[0];
  });
}

function stabilizeMaterial(material: THREE.Material): THREE.Material {
  const source = material as THREE.MeshStandardMaterial;
  const stabilized =
    material instanceof THREE.MeshPhysicalMaterial ? toStandardMaterial(material) : source;

  if ("map" in stabilized) {
    capTexture(stabilized.map);
    capTexture(stabilized.normalMap);
    capTexture(stabilized.roughnessMap);
    capTexture(stabilized.metalnessMap);
    capTexture(stabilized.aoMap);
    capTexture(stabilized.emissiveMap);
  }

  if (stabilized.transparent && (stabilized.opacity < 1 || stabilized.map)) {
    stabilized.transparent = false;
    stabilized.opacity = 1;
    stabilized.alphaTest = Math.max(stabilized.alphaTest, 0.35);
    stabilized.depthWrite = true;
  }

  applyMaterialColorManagement(stabilized);
  applyMaterialSurfaceResponse(stabilized);
  return stabilized;
}

function toStandardMaterial(material: THREE.MeshPhysicalMaterial): THREE.MeshStandardMaterial {
  const next = new THREE.MeshStandardMaterial({
    name: material.name,
    color: material.color,
    map: material.map,
    normalMap: material.normalMap,
    roughnessMap: material.roughnessMap,
    metalnessMap: material.metalnessMap,
    aoMap: material.aoMap,
    emissive: material.emissive,
    emissiveMap: material.emissiveMap,
    roughness: material.roughness,
    metalness: material.metalness,
    transparent: material.transparent,
    opacity: material.opacity,
    alphaTest: material.alphaTest,
    side: material.side,
    depthWrite: material.depthWrite,
  });
  next.normalScale.copy(material.normalScale);
  return next;
}

function capTexture(texture: THREE.Texture | null | undefined): void {
  if (!texture) {
    return;
  }
  capTextureResolution(texture);
}
