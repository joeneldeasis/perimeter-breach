import { RENDER } from "../../shared/constants";
import type { QualityLevel } from "../../shared/types";
import { graphicsPreset } from "./GraphicsPresets";
import type { RendererHandle } from "./createRenderer";
import { clamp } from "../../shared/math";

/** Adjusts drawing buffer scale to hold a stable frame time on mid-tier GPUs. */
export class DynamicResolutionController {
  private scale = 1;
  private cooldown = 0;

  constructor(
    private quality: QualityLevel,
    private readonly softwareRenderer: boolean,
    private enabled: boolean,
  ) {}

  setQuality(quality: QualityLevel): void {
    this.quality = quality;
  }

  setEnabled(enabled: boolean): void {
    this.enabled = enabled;
  }

  currentScale(): number {
    return this.scale;
  }

  update(frameMs: number, handle: RendererHandle, canvas: HTMLCanvasElement): void {
    if (!this.enabled || this.softwareRenderer) {
      this.scale = 1;
      return;
    }
    const preset = graphicsPreset(this.quality);
    if (!preset.dynamicResolution) {
      this.scale = 1;
      return;
    }
    this.cooldown = Math.max(0, this.cooldown - frameMs);
    if (this.cooldown > 0) {
      return;
    }
    const target = preset.dynamicTargetFrameMs;
    const min = preset.dynamicMinScale;
    const max = preset.pixelRatio / Math.min(window.devicePixelRatio, RENDER.maxPixelRatio);
    let next = this.scale;
    if (frameMs > target * 1.12) {
      next = clamp(this.scale * 0.94, min, max);
    } else if (frameMs < target * 0.82) {
      next = clamp(this.scale * 1.03, min, max);
    }
    if (Math.abs(next - this.scale) < 0.02) {
      return;
    }
    this.scale = next;
    this.cooldown = 180;
    const ratio = Math.min(window.devicePixelRatio, max * this.scale, RENDER.maxPixelRatio);
    handle.renderer.setPixelRatio(ratio);
    const width = canvas.clientWidth || window.innerWidth;
    const height = canvas.clientHeight || window.innerHeight;
    handle.renderer.setSize(Math.max(1, width), Math.max(1, height), false);
  }
}