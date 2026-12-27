import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";

/**
 * glTF/GLB pipeline for later character, weapon, and prop phases.
 * Phase 1 maps are authored as original brushes; this loader is the asset path.
 */
export class AssetLoader {
  private readonly gltf = new GLTFLoader();
  private readonly cache = new Map<string, Promise<GLTF>>();

  loadGltf(url: string): Promise<GLTF> {
    const cached = this.cache.get(url);
    if (cached) {
      return cached;
    }
    const pending = this.gltf.loadAsync(url);
    this.cache.set(url, pending);
    return pending;
  }

  clear(): void {
    this.cache.clear();
  }
}
