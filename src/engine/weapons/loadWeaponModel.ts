import * as THREE from "three/webgpu";
import type { GLTF } from "three/addons/loaders/GLTFLoader.js";
import { EngineError } from "../core/EngineError";
import type { PistolModel } from "./createPistolModel";

export function weaponModelFromGltf(gltf: GLTF): PistolModel {
  const root = new THREE.Group();
  root.name = "service_pistol";
  const scene = gltf.scene.clone(true);
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      object.castShadow = true;
      object.receiveShadow = true;
      object.frustumCulled = false;
    }
  });
  root.add(scene);

  const slide = scene.getObjectByName("slide") ?? scene.getObjectByName("service_pistol_slide_a");
  const magazine = scene.getObjectByName("magazine") ?? scene.getObjectByName("service_pistol_magazine_loaded");
  const muzzle = scene.getObjectByName("muzzle");
  const eject = scene.getObjectByName("eject");
  if (!slide || !magazine || !muzzle || !eject) {
    throw new EngineError("asset_load", "Service pistol is missing slide, magazine, muzzle, or eject nodes.");
  }

  let triangles = 0;
  scene.traverse((object) => {
    if (object instanceof THREE.Mesh) {
      const geometry = object.geometry;
      const index = geometry.getIndex();
      triangles += index ? index.count / 3 : geometry.getAttribute("position").count / 3;
    }
  });
  if (triangles < 1000) {
    throw new EngineError("asset_load", "Service pistol mesh is not a production model.");
  }

  return { root, slide, magazine, muzzle, eject };
}
