import * as THREE from "three/webgpu";
import type { AssetManager } from "../assets/AssetManager";
import { EngineError } from "../core/EngineError";

interface DecalPlacement {
  kind: "dirt" | "stain";
  position: [number, number, number];
  rotation: [number, number, number];
  size: [number, number];
}

const FOUNDRY_DECALS: DecalPlacement[] = [
  { kind: "dirt", position: [-1.4, 0.02, 4.2], rotation: [-Math.PI / 2, 0, 0.4], size: [3.2, 2.2] },
  { kind: "stain", position: [1.8, 0.02, 1.1], rotation: [-Math.PI / 2, 0, -0.7], size: [2.4, 1.8] },
  { kind: "dirt", position: [0.2, 0.02, 5.6], rotation: [-Math.PI / 2, 0, 1.1], size: [2.6, 1.8] },
  { kind: "stain", position: [-0.8, 0.02, 2.4], rotation: [-Math.PI / 2, 0, 0.5], size: [2.0, 1.5] },
  { kind: "stain", position: [-3.6, 0.03, -1.4], rotation: [-Math.PI / 2, 0, 0.2], size: [1.5, 1.1] },
  { kind: "dirt", position: [-2.4, 0.03, 16.2], rotation: [-Math.PI / 2, 0, 0.8], size: [3.2, 2.1] },
  { kind: "stain", position: [2.6, 0.03, 14.4], rotation: [-Math.PI / 2, 0, -0.3], size: [2.0, 1.4] },
  { kind: "dirt", position: [14.8, 1.13, 0.6], rotation: [-Math.PI / 2, 0, 0.15], size: [2.2, 1.5] },
  { kind: "stain", position: [12.4, 1.13, -1.8], rotation: [-Math.PI / 2, 0, 1.4], size: [1.6, 1.2] },
  { kind: "dirt", position: [-8.6, 0.03, 0.4], rotation: [-Math.PI / 2, 0, -0.5], size: [2.6, 1.7] },
  { kind: "stain", position: [6.4, 0.03, 8.8], rotation: [-Math.PI / 2, 0, 0.9], size: [1.7, 1.2] },
  { kind: "dirt", position: [-0.4, 1.4, 8.92], rotation: [0, 0, 0.08], size: [1.8, 1.1] },
  { kind: "stain", position: [8.92, 1.6, -2.2], rotation: [0, -Math.PI / 2, 0], size: [1.6, 1.0] },
];

export async function addFoundryDecals(group: THREE.Group, assets: AssetManager): Promise<void> {
  const dirt = await loadDecalMaterial(assets, "dirt");
  const stain = await loadDecalMaterial(assets, "stain");
  const root = new THREE.Group();
  root.name = "foundry-decals";
  for (const placement of FOUNDRY_DECALS) {
    const material = placement.kind === "stain" ? stain : dirt;
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(placement.size[0], placement.size[1]), material);
    mesh.position.set(...placement.position);
    mesh.rotation.set(...placement.rotation);
    mesh.receiveShadow = true;
    mesh.renderOrder = 1;
    root.add(mesh);
  }
  group.add(root);
}

async function loadDecalMaterial(assets: AssetManager, kind: "dirt" | "stain"): Promise<THREE.MeshStandardMaterial> {
  const color = await assets.loadTexture(`/assets/decals/${kind}_color.jpg`);
  const opacity = await assets.loadTexture(`/assets/decals/${kind}_opacity.jpg`);
  const normal = await assets.loadTexture(`/assets/decals/${kind}_normal.jpg`);
  if (!color || !opacity || !normal) {
    throw new EngineError("asset_load", `Missing ${kind} decal textures.`);
  }
  color.colorSpace = THREE.SRGBColorSpace;
  opacity.colorSpace = THREE.NoColorSpace;
  normal.colorSpace = THREE.NoColorSpace;
  const material = new THREE.MeshStandardMaterial({
    map: color,
    alphaMap: opacity,
    normalMap: normal,
    transparent: false,
    alphaTest: 0.22,
    depthWrite: false,
    roughness: kind === "stain" ? 0.38 : 0.86,
    metalness: kind === "stain" ? 0.12 : 0.02,
    envMapIntensity: kind === "stain" ? 0.9 : 0.45,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  });
  if (kind === "stain") {
    const roughness = await assets.loadTexture("/assets/decals/stain_roughness.jpg");
    roughness.colorSpace = THREE.NoColorSpace;
    material.roughnessMap = roughness;
  }
  return material;
}
