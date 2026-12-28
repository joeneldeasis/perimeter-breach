import * as THREE from "three/webgpu";
import { equirectUV, texture } from "three/tsl";
import { EngineError } from "../core/EngineError";
import { PRODUCTION } from "../assets/ProductionCatalog";
import { capTextureResolution } from "../assets/textureBudget";

export async function applyHdriEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGPURenderer,
): Promise<void> {
  const sky = await new THREE.TextureLoader().loadAsync(PRODUCTION.skybox);
  if (!sky) {
    throw new EngineError("asset_load", `Failed to load skybox: ${PRODUCTION.skybox}`);
  }
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  capTextureResolution(sky);
  sky.needsUpdate = true;
  scene.backgroundNode = texture(sky, equirectUV());
  void renderer;
}
