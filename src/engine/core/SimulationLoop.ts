import { TICK_DT } from "../../shared/constants";
import { GameLoop } from "../GameLoop";

/**
 * Fixed-timestep simulation driven by wall clock, independent of the render loop.
 */
export class SimulationLoop {
  private readonly loop = new GameLoop();
  private timer: number | null = null;
  private lastMs = 0;
  private running = false;
  private paused = false;
  private onTick: (() => void) | null = null;

  get tick(): number {
    return this.loop.tick;
  }

  start(onTick: () => void): void {
    this.onTick = onTick;
    this.running = true;
    this.paused = false;
    this.lastMs = performance.now();
    this.timer = window.setInterval(this.pump, 4);
  }

  pause(): void {
    this.paused = true;
  }

  resume(): void {
    this.paused = false;
    this.lastMs = performance.now();
  }

  stop(): void {
    this.running = false;
    this.paused = true;
    if (this.timer !== null) {
      window.clearInterval(this.timer);
      this.timer = null;
    }
    this.onTick = null;
  }

  alpha(): number {
    return this.loop.alpha;
  }

  private readonly pump = (): void => {
    if (!this.running || !this.onTick) {
      return;
    }
    const now = performance.now();
    const dt = this.paused ? 0 : Math.min(0.1, (now - this.lastMs) / 1000);
    this.lastMs = now;
    this.loop.step(dt, () => {
      this.onTick?.();
    });
  };
}

export { TICK_DT };
