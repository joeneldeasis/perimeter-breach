import { describe, expect, it } from "vitest";
import { GameLoop } from "../src/engine/GameLoop";
import { TICK_DT } from "../src/shared/constants";

describe("GameLoop", () => {
  it("runs fixed ticks and returns interpolation alpha", () => {
    const loop = new GameLoop();
    let steps = 0;
    const alpha = loop.step(TICK_DT * 2.5, () => {
      steps += 1;
    });
    expect(steps).toBe(2);
    expect(loop.tick).toBe(2);
    expect(alpha).toBeCloseTo(0.5, 5);
  });
});
