import { percentile } from "./FrameProfiler";
import type { PerfHudMetrics } from "../../shared/perf";
import type { RendererBackend } from "../../shared/types";
import { estimateTextureMemoryMb, readJsHeap } from "./ResourceMetrics";
import type * as THREE from "three";

export class PerformanceMonitor {
  physicsMs = 0;
  aiMs = 0;
  networkBytesPerSec = 0;
  renderScale = 1;

  private physicsAccum = 0;
  private aiAccum = 0;
  private networkBytes = 0;
  private networkWindow = 0;
  private readonly frameTimes: number[] = [];
  private textureScanTimer = 0;
  private textureMemoryMb = 0;
  private capturing = false;
  private readonly capturedPhysics: number[] = [];
  private readonly capturedAi: number[] = [];

  addPhysicsMs(ms: number): void {
    this.physicsAccum += ms;
  }

  addAiMs(ms: number): void {
    this.aiAccum += ms;
  }

  addNetworkBytes(bytes: number): void {
    this.networkBytes += bytes;
  }

  tickFrame(frameMs: number, dt: number, sceneRoot: THREE.Object3D | null): void {
    this.physicsMs = this.physicsAccum;
    this.aiMs = this.aiAccum;
    this.physicsAccum = 0;
    this.aiAccum = 0;

    this.networkWindow += dt;
    if (this.networkWindow >= 1) {
      this.networkBytesPerSec = this.networkBytes / this.networkWindow;
      this.networkBytes = 0;
      this.networkWindow = 0;
    }

    this.frameTimes.push(frameMs);
    if (this.frameTimes.length > 120) {
      this.frameTimes.shift();
    }
    if (this.capturing) {
      this.capturedPhysics.push(this.physicsMs);
      this.capturedAi.push(this.aiMs);
    }

    this.textureScanTimer += dt;
    if (sceneRoot && this.textureScanTimer >= 2.5) {
      this.textureMemoryMb = estimateTextureMemoryMb(sceneRoot);
      this.textureScanTimer = 0;
    }
  }

  startCapture(): void {
    this.capturing = true;
    this.capturedPhysics.length = 0;
    this.capturedAi.length = 0;
  }

  stopCapture(): { physics: number[]; ai: number[] } {
    this.capturing = false;
    return { physics: [...this.capturedPhysics], ai: [...this.capturedAi] };
  }

  hud(
    backend: RendererBackend,
    renderScale: number,
    ai: { losRays: number; pathfinds: number },
  ): PerfHudMetrics {
    const heap = readJsHeap();
    return {
      physicsMs: this.physicsMs,
      aiMs: this.aiMs,
      networkBytesPerSec: this.networkBytesPerSec,
      jsHeapMb: heap.usedMb,
      jsHeapLimitMb: heap.limitMb,
      textureMemoryMb: this.textureMemoryMb,
      renderScale,
      backend,
      frameTimeP95Ms: percentile(this.frameTimes, 95),
      losRays: ai.losRays,
      pathfinds: ai.pathfinds,
    };
  }
}