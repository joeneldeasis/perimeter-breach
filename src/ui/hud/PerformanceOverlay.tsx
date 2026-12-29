import type { PerfHudMetrics } from "../../shared/perf";
import type { GameSettings, HudState } from "../../shared/types";

export function PerformanceOverlayPanel({ hud, settings }: { hud: HudState; settings: GameSettings }) {
  if (!settings.showPerf) {
    return null;
  }
  const perf = hud.perf;
  if (!perf) {
    return (
      <div className="pointer-events-none absolute left-4 top-14 max-w-xs rounded border border-[#2a3344]/80 bg-[#0a0e14]/88 p-3 font-mono text-[10px] leading-relaxed text-slate-300 shadow-lg">
        <p className="text-[9px] uppercase tracking-[0.3em] text-[#c9a227]/80">Performance</p>
        <p className="mt-2 text-slate-400">Collecting metrics…</p>
      </div>
    );
  }
  return (
    <div className="pointer-events-none absolute left-4 top-14 max-w-sm rounded border border-[#2a3344]/80 bg-[#0a0e14]/88 p-3 font-mono text-[10px] leading-relaxed text-slate-300 shadow-lg">
      <p className="text-[9px] uppercase tracking-[0.3em] text-[#c9a227]/80">Performance · {perf.backend}</p>
      <MetricGrid hud={hud} perf={perf} />
    </div>
  );
}

function MetricGrid({ hud, perf }: { hud: HudState; perf: PerfHudMetrics }) {
  const gpu = hud.gpuMs !== null ? `${hud.gpuMs.toFixed(1)} ms` : "n/a";
  const heap =
    perf.jsHeapMb !== null
      ? `${perf.jsHeapMb.toFixed(0)} / ${perf.jsHeapLimitMb?.toFixed(0) ?? "?"} MB`
      : "n/a";
  return (
    <div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1">
      <span className="text-slate-500">FPS</span>
      <span>{Math.round(hud.fps)}</span>
      <span className="text-slate-500">Frame p95</span>
      <span>{perf.frameTimeP95Ms.toFixed(1)} ms</span>
      <span className="text-slate-500">CPU frame</span>
      <span>{hud.cpuFrameMs.toFixed(1)} ms</span>
      <span className="text-slate-500">CPU sim</span>
      <span>{hud.cpuSimMs.toFixed(1)} ms</span>
      <span className="text-slate-500">CPU render</span>
      <span>{hud.cpuRenderMs.toFixed(1)} ms</span>
      <span className="text-slate-500">GPU</span>
      <span>{gpu}</span>
      <span className="text-slate-500">Physics</span>
      <span>{perf.physicsMs.toFixed(2)} ms</span>
      <span className="text-slate-500">AI</span>
      <span>{perf.aiMs.toFixed(2)} ms</span>
      <span className="text-slate-500">Draw calls</span>
      <span>{hud.drawCalls}</span>
      <span className="text-slate-500">Triangles</span>
      <span>{hud.triangles.toLocaleString()}</span>
      <span className="text-slate-500">Render scale</span>
      <span>{(perf.renderScale * 100).toFixed(0)}%</span>
      <span className="text-slate-500">Textures</span>
      <span>~{perf.textureMemoryMb.toFixed(1)} MB</span>
      <span className="text-slate-500">JS heap</span>
      <span>{heap}</span>
      <span className="text-slate-500">Network</span>
      <span>{formatBytesPerSec(perf.networkBytesPerSec)}</span>
      <span className="text-slate-500">LOS / path</span>
      <span>
        {perf.losRays} / {perf.pathfinds}
      </span>
    </div>
  );
}

function formatBytesPerSec(bytes: number): string {
  if (bytes < 1024) {
    return `${bytes.toFixed(0)} B/s`;
  }
  return `${(bytes / 1024).toFixed(1)} KB/s`;
}