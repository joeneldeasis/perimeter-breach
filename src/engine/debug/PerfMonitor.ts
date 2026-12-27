export class PerfMonitor {
  fps = 0;
  frameMs = 0;
  private frames = 0;
  private elapsed = 0;
  private last = performance.now();

  beginFrame(): number {
    const now = performance.now();
    const rawDt = (now - this.last) / 1000;
    const dt = Math.min(0.1, rawDt);
    this.last = now;
    this.frameMs = rawDt * 1000;
    this.frames += 1;
    this.elapsed += rawDt;
    if (this.elapsed >= 0.25) {
      this.fps = this.frames / this.elapsed;
      this.frames = 0;
      this.elapsed = 0;
    }
    return dt;
  }
}
