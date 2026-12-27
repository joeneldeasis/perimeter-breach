import { TICK_DT } from "../shared/constants";

export class GameLoop {
  private accumulator = 0;
  tick = 0;

  reset(): void {
    this.accumulator = 0;
    this.tick = 0;
  }

  step(frameDt: number, simulate: (dt: number) => void): number {
    this.accumulator += frameDt;
    let steps = 0;
    while (this.accumulator >= TICK_DT && steps < 8) {
      simulate(TICK_DT);
      this.accumulator -= TICK_DT;
      this.tick += 1;
      steps += 1;
    }
    if (steps === 8) {
      this.accumulator = 0;
    }
    return this.alpha;
  }

  get alpha(): number {
    return this.accumulator / TICK_DT;
  }
}
