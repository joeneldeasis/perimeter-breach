export const BENCHMARK_SCENARIOS = [
  "empty",
  "environment",
  "player",
  "bots5",
  "bots10",
  "foundry10",
] as const;

export type BenchmarkScenarioId = (typeof BENCHMARK_SCENARIOS)[number];

export interface BenchmarkScenario {
  id: BenchmarkScenarioId;
  label: string;
  mapId: string | null;
  player: boolean;
  bots: number;
  viewmodel: boolean;
}

export const BENCHMARK_SCENARIO_DEFS: Record<BenchmarkScenarioId, BenchmarkScenario> = {
  empty: {
    id: "empty",
    label: "Empty scene",
    mapId: null,
    player: false,
    bots: 0,
    viewmodel: false,
  },
  environment: {
    id: "environment",
    label: "Environment only",
    mapId: "movement-range",
    player: false,
    bots: 0,
    viewmodel: false,
  },
  player: {
    id: "player",
    label: "Environment with player",
    mapId: "movement-range",
    player: true,
    bots: 0,
    viewmodel: true,
  },
  bots5: {
    id: "bots5",
    label: "Environment with five bots",
    mapId: "movement-range",
    player: true,
    bots: 5,
    viewmodel: true,
  },
  bots10: {
    id: "bots10",
    label: "Environment with ten bots",
    mapId: "movement-range",
    player: true,
    bots: 10,
    viewmodel: true,
  },
  foundry10: {
    id: "foundry10",
    label: "Foundry with ten bots",
    mapId: "foundry",
    player: true,
    bots: 10,
    viewmodel: true,
  },
};

export interface BenchmarkSample {
  scenario: BenchmarkScenarioId;
  backendRequested: string;
  backend: string;
  shadows: boolean;
  width: number;
  height: number;
  pixelRatio: number;
  frames: number;
  seconds: number;
  fps: number;
  frameMsAvg: number;
  frameMsP95: number;
  cpuFrameMsAvg: number;
  cpuSimMsAvg: number;
  cpuRenderMsAvg: number;
  gpuMsAvg: number | null;
  gpuTimer: "timestamp" | "unavailable";
  drawCalls: number;
  triangles: number;
  simTicks: number;
  losRays: number;
  pathfinds: number;
  fallbackReason: string | null;
  quality: string;
  physicsMsAvg: number;
  aiMsAvg: number;
  jsHeapMb: number | null;
  textureMemoryMb: number;
}

export function isBenchmarkScenarioId(value: string | null): value is BenchmarkScenarioId {
  return BENCHMARK_SCENARIOS.includes(value as BenchmarkScenarioId);
}
