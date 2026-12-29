import * as THREE from "three/webgpu";
import { equirectUV, texture } from "three/tsl";
import { HDRLoader } from "three/addons/loaders/HDRLoader.js";
import { EngineError } from "../core/EngineError";
import { PRODUCTION } from "../assets/ProductionCatalog";
import { capTextureResolution } from "../assets/textureBudget";
import type { GraphicsPreset } from "./GraphicsPresets";

export interface HdriEnvironment {
  sky: THREE.Texture;
  environment: THREE.Texture;
  dispose: () => void;
}

export async function applyHdriEnvironment(
  scene: THREE.Scene,
  renderer: THREE.WebGPURenderer,
  preset: GraphicsPreset,
  softwareRenderer = false,
): Promise<HdriEnvironment> {
  const sky = await new THREE.TextureLoader().loadAsync(PRODUCTION.skybox);
  if (!sky) {
    throw new EngineError("asset_load", `Failed to load skybox: ${PRODUCTION.skybox}`);
  }
  sky.colorSpace = THREE.SRGBColorSpace;
  sky.mapping = THREE.EquirectangularReflectionMapping;
  capTextureResolution(sky);
  sky.needsUpdate = true;
  if (softwareRenderer) {
    scene.background = sky;
  } else {
    scene.backgroundNode = texture(sky, equirectUV());
  }

  const hdrUrl = preset.hdri === "2k" ? PRODUCTION.hdri2k : PRODUCTION.hdri;
  const hdr = await new HDRLoader().loadAsync(hdrUrl);
  if (!hdr) {
    throw new EngineError("asset_load", `Failed to load HDRI: ${hdrUrl}`);
  }
  hdr.mapping = THREE.EquirectangularReflectionMapping;
  hdr.colorSpace = THREE.LinearSRGBColorSpace;
  hdr.needsUpdate = true;

  let environment: THREE.Texture = hdr;
  let pmrem: THREE.PMREMGenerator | null = null;
  if (preset.ibl && !softwareRenderer) {
    try {
      pmrem = new THREE.PMREMGenerator(renderer);
      environment = pmrem.fromEquirectangular(hdr).texture;
    } catch {
      environment = hdr;
    }
  }

  if (preset.ibl && environment !== hdr) {
    scene.environment = environment;
    scene.environmentIntensity = preset.envIntensity;
  } else if (preset.ibl && !softwareRenderer) {
    scene.environment = environment;
    scene.environmentIntensity = preset.envIntensity;
  }

  return {
    sky,
    environment,
    dispose: () => {
      sky.dispose();
      if (environment !== hdr) {
        environment.dispose();
      }
      hdr.dispose();
      pmrem?.dispose();
    },
  };
}
