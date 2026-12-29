import type { RendererBackend } from "./types";

/** Real-time performance overlay metrics (Phase 17). */
export interface PerfHudMetrics {
  physicsMs: number;
  aiMs: number;
  networkBytesPerSec: number;
  jsHeapMb: number | null;
  jsHeapLimitMb: number | null;
  textureMemoryMb: number;
  renderScale: number;
  backend: RendererBackend;
  frameTimeP95Ms: number;
  losRays: number;
  pathfinds: number;
}