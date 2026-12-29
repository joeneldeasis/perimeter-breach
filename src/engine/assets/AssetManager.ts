import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { KTX2Loader } from "three/addons/loaders/KTX2Loader.js";
import * as THREE from "three/webgpu";
import { EngineError } from "../core/EngineError";
import { capObjectTextures, capTextureResolution } from "./textureBudget";

export class AssetManager {
  private readonly gltf = new GLTFLoader();
  private readonly textures = new THREE.TextureLoader();
  private ktx2: KTX2Loader | null = null;
  private readonly gltfCache = new Map<string, Promise<GLTF>>();
  private readonly textureCache = new Map<string, Promise<THREE.Texture>>();
  private readonly jsonCache = new Map<string, Promise<unknown>>();

  loadGltf(url: string): Promise<GLTF> {
    return this.cached(this.gltfCache, url, async () => {
      const gltf = await this.gltf.loadAsync(url);
      capObjectTextures(gltf.scene);
      return gltf;
    });
  }

  loadTexture(url: string): Promise<THREE.Texture> {
    return this.cached(this.textureCache, url, async () => {
      if (url.endsWith(".ktx2")) {
        return this.loadKtx2(url);
      }
      const texture = await this.textures.loadAsync(url);
      capTextureResolution(texture);
      return texture;
    });
  }

  bindKtx2Transcoder(renderer: THREE.WebGPURenderer): void {
    if (this.ktx2) {
      return;
    }
    const loader = new KTX2Loader();
    loader.setTranscoderPath("/basis/");
    loader.detectSupport(renderer);
    this.ktx2 = loader;
  }

  private async loadKtx2(url: string): Promise<THREE.Texture> {
    if (!this.ktx2) {
      throw new EngineError("asset_load", "KTX2 requested before transcoder was bound to the renderer.");
    }
    const texture = await this.ktx2.loadAsync(url);
    capTextureResolution(texture);
    return texture;
  }

  loadJson<T>(url: string): Promise<T> {
    return this.cached(this.jsonCache, url, async () => {
      const response = await fetch(url);
      if (!response.ok) {
        throw new EngineError("asset_load", `Failed to load JSON asset: ${url}`);
      }
      return (await response.json()) as T;
    }) as Promise<T>;
  }

  clear(): void {
    this.gltfCache.clear();
    this.textureCache.clear();
    this.jsonCache.clear();
  }

  private cached<T>(cache: Map<string, Promise<T>>, url: string, load: () => Promise<T>): Promise<T> {
    const existing = cache.get(url);
    if (existing) {
      return existing;
    }
    const pending = load().catch((cause: unknown) => {
      cache.delete(url);
      throw cause instanceof EngineError
        ? cause
        : new EngineError("asset_load", `Failed to load asset: ${url}`, cause);
    });
    cache.set(url, pending);
    return pending;
  }
}
