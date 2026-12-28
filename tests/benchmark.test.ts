import { describe, expect, it } from "vitest";
import { BENCHMARK_SCENARIO_DEFS, isBenchmarkScenarioId } from "../src/shared/benchmark";
import { average, percentile } from "../src/engine/debug/FrameProfiler";

describe("benchmark scenarios", () => {
  it("defines the required investigation scenes", () => {
    expect(Object.keys(BENCHMARK_SCENARIO_DEFS).sort()).toEqual([
      "bots10",
      "bots5",
      "empty",
      "environment",
      "foundry10",
      "player",
    ]);
    expect(BENCHMARK_SCENARIO_DEFS.empty.mapId).toBeNull();
    expect(BENCHMARK_SCENARIO_DEFS.environment.player).toBe(false);
    expect(BENCHMARK_SCENARIO_DEFS.player.bots).toBe(0);
    expect(BENCHMARK_SCENARIO_DEFS.bots5.bots).toBe(5);
    expect(BENCHMARK_SCENARIO_DEFS.bots10.bots).toBe(10);
    expect(BENCHMARK_SCENARIO_DEFS.foundry10.mapId).toBe("foundry");
    expect(BENCHMARK_SCENARIO_DEFS.foundry10.bots).toBe(10);
    expect(isBenchmarkScenarioId("bots10")).toBe(true);
    expect(isBenchmarkScenarioId("foundry10")).toBe(true);
    expect(isBenchmarkScenarioId("suite")).toBe(false);
  });

  it("computes average and p95 from recorded frame times", () => {
    expect(average([10, 20, 30])).toBe(20);
    expect(percentile([10, 12, 14, 40], 95)).toBe(40);
  });
});
