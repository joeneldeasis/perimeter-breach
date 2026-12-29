import { describe, expect, it } from "vitest";
import * as THREE from "three/webgpu";
import { batchBrushMeshes } from "../src/engine/world/BrushBatcher";
import type { Brush } from "../src/engine/world/mapTypes";

describe("batchBrushMeshes", () => {
  it("merges axis-aligned brushes into fewer meshes", () => {
    const brushes: Brush[] = [
      { id: "a", kind: "wall", position: [0, 1, 0], size: [2, 2, 2] },
      { id: "b", kind: "wall", position: [4, 1, 0], size: [2, 2, 2] },
      { id: "c", kind: "floor", position: [0, 0, 0], size: [10, 1, 10] },
    ];
    const material = new THREE.MeshStandardMaterial();
    const meshes = batchBrushMeshes(brushes, () => material);
    expect(meshes.length).toBe(2);
    const wall = meshes.find((mesh) => mesh.name === "batch:wall");
    expect(wall).toBeDefined();
  });
});