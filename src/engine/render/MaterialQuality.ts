import * as THREE from "three/webgpu";
import { applyMaterialSurfaceResponse } from "./ColorManagement";
import type { GraphicsPreset } from "./GraphicsPresets";

/** Applies quality-tier PBR response without altering gameplay collision or logic. */
export function applyMapMaterialQuality(root: THREE.Object3D, preset: GraphicsPreset): void {
  root.traverse((object) => {
    if (!(object instanceof THREE.Mesh)) {
      return;
    }
    object.castShadow = preset.shadows;
    object.receiveShadow = preset.shadows;
    const materials = Array.isArray(object.material) ? object.material : [object.material];
    for (const material of materials) {
      if (!(material instanceof THREE.MeshStandardMaterial)) {
        continue;
      }
      if (material.aoMap) {
        material.aoMapIntensity = preset.aoMapIntensity;
      }
      applyMaterialSurfaceResponse(material);
    }
  });
}