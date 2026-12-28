export interface FrameProfileSnapshot {
  fps: number;
  frameMs: number;
  cpuFrameMs: number;
  cpuSimMs: number;
  cpuRenderMs: number;
  gpuMs: number | null;
  drawCalls: number;
  triangles: number;
  losRays: number;
  pathfinds: number;
}

export class FrameProfiler {
  fps = 0;
  frameMs = 0;
  cpuFrameMs = 0;
  cpuSimMs = 0;
  cpuRenderMs = 0;
  gpuMs: number | null = null;
  drawCalls = 0;
  triangles = 0;
  losRays = 0;
  pathfinds = 0;

  private frames = 0;
  private elapsed = 0;
  private last = performance.now();
  private frameStart = 0;
  private simAccum = 0;
  private renderStart = 0;
  private readonly frameTimes: number[] = [];
  private capturing = false;
  private readonly capturedFrames: number[] = [];
  private readonly capturedCpu: number[] = [];
  private readonly capturedSim: number[] = [];
  private readonly capturedRender: number[] = [];

  beginFrame(): number {
    const now = performance.now();
    const rawDt = (now - this.last) / 1000;
    const dt = Math.min(0.1, rawDt);
    this.last = now;
    this.frameMs = rawDt * 1000;
    this.frameStart = now;
    this.cpuSimMs = this.simAccum;
    this.simAccum = 0;
    this.frames += 1;
    this.elapsed += rawDt;
    this.frameTimes.push(this.frameMs);
    if (this.frameTimes.length > 240) {
      this.frameTimes.shift();
    }
    if (this.elapsed >= 0.25) {
      this.fps = this.frames / this.elapsed;
      this.frames = 0;
      this.elapsed = 0;
    }
    return dt;
  }

  addSimMs(ms: number): void {
    this.simAccum += ms;
  }

  beginRender(): void {
    this.renderStart = performance.now();
  }

  endRender(drawCalls: number, triangles: number): void {
    this.cpuRenderMs = performance.now() - this.renderStart;
    this.drawCalls = drawCalls;
    this.triangles = triangles;
  }

  endFrame(): void {
    this.cpuFrameMs = performance.now() - this.frameStart;
    if (this.capturing) {
      this.capturedFrames.push(this.frameMs);
      this.capturedCpu.push(this.cpuFrameMs);
      this.capturedSim.push(this.cpuSimMs);
      this.capturedRender.push(this.cpuRenderMs);
    }
  }

  startCapture(): void {
    this.capturing = true;
    this.capturedFrames.length = 0;
    this.capturedCpu.length = 0;
    this.capturedSim.length = 0;
    this.capturedRender.length = 0;
  }

  stopCapture(): {
    frames: number[];
    cpu: number[];
    sim: number[];
    render: number[];
  } {
    this.capturing = false;
    return {
      frames: [...this.capturedFrames],
      cpu: [...this.capturedCpu],
      sim: [...this.capturedSim],
      render: [...this.capturedRender],
    };
  }

  setGpuMs(ms: number | null): void {
    this.gpuMs = ms;
  }

  setAiCounters(losRays: number, pathfinds: number): void {
    this.losRays = losRays;
    this.pathfinds = pathfinds;
  }

  snapshot(): FrameProfileSnapshot {
    return {
      fps: this.fps,
      frameMs: this.frameMs,
      cpuFrameMs: this.cpuFrameMs,
      cpuSimMs: this.cpuSimMs,
      cpuRenderMs: this.cpuRenderMs,
      gpuMs: this.gpuMs,
      drawCalls: this.drawCalls,
      triangles: this.triangles,
      losRays: this.losRays,
      pathfinds: this.pathfinds,
    };
  }

  recentFrameTimes(): number[] {
    return [...this.frameTimes];
  }
}

export function percentile(values: number[], p: number): number {
  if (values.length === 0) {
    return 0;
  }
  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1));
  return sorted[index] ?? 0;
}

export function average(values: number[]): number {
  if (values.length === 0) {
    return 0;
  }
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}
