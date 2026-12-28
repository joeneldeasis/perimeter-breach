export type GpuTimerKind = "timestamp" | "unavailable";

/**
 * GPU timestamps are optional. WebGL 2 timer queries and WebGPU timestamp
 * queries are not exposed uniformly through Three's WebGPURenderer, so this
 * helper reports availability and leaves GPU time null when the query path
 * is missing. CPU submit time is still recorded separately.
 */
export class GpuTimer {
  readonly kind: GpuTimerKind;
  lastMs: number | null = null;

  constructor(kind: GpuTimerKind = "unavailable") {
    this.kind = kind;
  }

  begin(): void {
    // Query start is backend-specific and currently unavailable through the
    // shared renderer wrapper. Callers still time CPU submit around render().
  }

  end(): void {
    this.lastMs = null;
  }
}

export function detectGpuTimer(_renderer: { backend?: unknown }): GpuTimer {
  // Timestamp queries are not wired through the shared WebGPURenderer wrapper.
  // Report unavailable rather than inventing GPU times.
  return new GpuTimer("unavailable");
}
