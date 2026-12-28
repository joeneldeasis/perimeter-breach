import * as THREE from "three/webgpu";
import { builtinAOContext, mrt, normalView, pass, screenUV } from "three/tsl";
import { ao } from "three/addons/tsl/display/GTAONode.js";
import { bloom } from "three/addons/tsl/display/BloomNode.js";
import { smaa } from "three/addons/tsl/display/SMAANode.js";
import type { GraphicsPreset } from "./GraphicsPresets";

export class WorldPipeline {
  private readonly pipeline: THREE.RenderPipeline | null;

  constructor(
    renderer: THREE.WebGPURenderer,
    scene: THREE.Scene,
    camera: THREE.Camera,
    preset: GraphicsPreset,
    softwareRenderer: boolean,
  ) {
    const useAo = preset.ao && !softwareRenderer;
    const useSmaa = preset.postAa === "smaa" && !softwareRenderer;
    const useBloom = preset.bloom > 0 && !softwareRenderer;
    if (!useAo && !useSmaa && !useBloom) {
      this.pipeline = null;
      return;
    }

    const scenePass = pass(scene, camera);
    let colorNode: THREE.Node = scenePass;

    if (useAo) {
      const prePass = pass(scene, camera);
      prePass.transparent = false;
      prePass.setMRT(mrt({ output: normalView }));
      const aoPass = ao(prePass.getTextureNode("depth"), prePass.getTextureNode(), camera);
      aoPass.radius.value = preset.contactShadows ? preset.aoRadius : preset.aoRadius * 0.7;
      aoPass.scale.value = preset.contactShadows ? 1.05 : 0.85;
      aoPass.samples.value = preset.aoSamples;
      aoPass.resolutionScale = preset.id === "ultra" ? 1 : 0.75;
      scenePass.contextNode = builtinAOContext(aoPass.getTextureNode().sample(screenUV).r);
    }

    if (useBloom) {
      colorNode = scenePass.add(bloom(scenePass, preset.bloom, 0.28, 0.94));
    }

    this.pipeline = new THREE.RenderPipeline(renderer, useSmaa ? smaa(colorNode) : colorNode);
  }

  get enabled(): boolean {
    return this.pipeline !== null;
  }

  render(): void {
    this.pipeline?.render();
  }

  dispose(): void {
    this.pipeline?.dispose();
  }
}
