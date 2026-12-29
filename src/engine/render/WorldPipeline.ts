import * as THREE from "three/webgpu";
import { builtinAOContext, float, mrt, normalView, pass, saturation, screenUV, vec3, vec4, vibrance } from "three/tsl";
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
    options?: { bloomEnabled?: boolean },
  ) {
    const bloomStrength = options?.bloomEnabled === false ? 0 : preset.bloom;
    const useAo = preset.ao && !softwareRenderer;
    const useSmaa = preset.postAa === "smaa" && !softwareRenderer;
    const useBloom = bloomStrength > 0 && !softwareRenderer;
    const useGrade =
      preset.colorGrade.saturation !== 1 ||
      preset.colorGrade.vibrance > 0 ||
      preset.colorGrade.exposureBias !== 0;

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

    if (useGrade) {
      const warm = vec3(
        1 + preset.colorGrade.exposureBias,
        1 + preset.colorGrade.exposureBias * 0.55,
        1 - preset.colorGrade.exposureBias * 0.15,
      );
      const gradedRgb = vibrance(
        saturation(scenePass.rgb, float(preset.colorGrade.saturation)),
        float(preset.colorGrade.vibrance),
      ).mul(warm);
      const gradedBase = vec4(gradedRgb, float(1));
      colorNode = useBloom
        ? gradedBase.add(bloom(scenePass, bloomStrength, 0.26, 0.92))
        : gradedBase;
    } else if (useBloom) {
      colorNode = scenePass.add(bloom(scenePass, bloomStrength, 0.26, 0.92));
    }

    const output = useSmaa ? smaa(colorNode) : colorNode;
    const needsPipeline = useAo || useSmaa || useBloom || useGrade;
    if (!needsPipeline) {
      this.pipeline = null;
      return;
    }
    this.pipeline = new THREE.RenderPipeline(renderer, output);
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
