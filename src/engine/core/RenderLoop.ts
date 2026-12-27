import type { WebGPURenderer } from "three/webgpu";

/**
 * Render loop owned by the renderer. It draws the latest interpolated state
 * and does not advance simulation.
 */
export class RenderLoop {
  private renderer: WebGPURenderer | null = null;

  start(renderer: WebGPURenderer, onFrame: () => void): void {
    this.renderer = renderer;
    renderer.setAnimationLoop(onFrame);
  }

  stop(): void {
    this.renderer?.setAnimationLoop(null);
    this.renderer = null;
  }
}
