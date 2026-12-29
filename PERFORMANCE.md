# Rendering performance investigation

Phase 8.2. The gameplay roadmap remains paused. This document records the investigation, the optimizations that followed confirmed measurements, and the actual benchmark numbers. No number below is estimated.

## Measurement hardware

The requested target is an AMD Ryzen 7 7735HS with Radeon 680M, 24 GB shared memory, and a Chromium desktop browser on Linux.

The measurements in this document were recorded on the Cloud Agent VM, which is **not** that target:

- CPU: Intel Xeon, 4 cores
- Memory: 15.6 GB
- GPU device: none (`/dev/dri` absent)
- Browser: Google Chrome 157.0.8103.50
- WebGL renderer string: `ANGLE (Google, Vulkan 1.3.0 (SwiftShader Device (Subzero) (0x0000C0DE)), SwiftShader driver)`
- Viewport: 1920×1080, device scale factor 1
- Sample window: 5 seconds after an 800 ms warmup
- Recorded at: 2026-12-28 01:31 UTC (09:31 Asia/Manila)

Because this VM has no GPU, Chrome ran on SwiftShader software rendering. These numbers cannot be treated as 680M results. The 60 FPS / 1080p target was **not** met on this measurement machine. Re-run the same suite on the 680M before treating that target as verified.

Raw suite output: `artifacts/benchmark-results.json`.
CPU microbenchmarks: `artifacts/cpu-profile.json`.

## How to reproduce

```bash
npm run dev
node scripts/run-benchmarks.mjs
npx tsx scripts/cpu-profile.mjs
```

A single scene can be opened directly:

```text
http://127.0.0.1:5173/?bench=bots10&backend=webgl2&shadows=1&seconds=5
```

Scenarios: `empty`, `environment`, `player`, `bots5`, `bots10`.
Query flags: `backend=auto|webgpu|webgl2`, `shadows=0|1`.

## Investigation findings

### WebGPU initialization and fallback

- Capability detection still reports `navigator.gpu` and WebGL 2 separately.
- `createRenderer` now requests a WebGPU adapter before choosing a backend.
- If WebGPU initialization throws, the renderer retries WebGL 2 and records the fallback reason.
- On this VM, WebGPU **did** initialize when requested. `adapter.isFallbackAdapter` was `null` and `adapter.info` was empty, so those flags did not identify SwiftShader.
- The WebGL unmasked renderer string did identify SwiftShader.

### GPU hardware acceleration

This VM has no DRM device. Chrome's WebGL renderer is SwiftShader. Hardware acceleration is not available here. The user's earlier 32 FPS screenshot was not reproduced on this VM; this VM measured well below 1 FPS on the same simple map.

### Renderer selection

Settings now offer Auto, WebGPU, and WebGL 2. Auto uses WebGL 2 when WebGPU is missing, the adapter is a fallback adapter, or the WebGL renderer string is a software rasterizer. Auto does not force WebGPU on SwiftShader.

Before that software-renderer check, Auto selected WebGPU on this VM. After the check, a 1280×720 empty-scene Auto run selected WebGL 2, recorded the SwiftShader reason, and measured 1.498 FPS over 2 seconds.

### CPU and GPU frame times

CPU submit times were often a few milliseconds on empty or environment scenes, while the wall-clock frame interval was hundreds or thousands of milliseconds. That gap is the software raster / present cost. GPU timestamp queries are not wired through the shared renderer wrapper, so GPU milliseconds are recorded as unavailable rather than invented.

### Physics, AI, navigation, raycasts

CPU microbenchmarks on this VM after the pathfinding buffer reuse:

| Work | Iterations | Per call |
| --- | --- | --- |
| Rapier Movement Range step | 640 | 0.375 ms |
| Movement Range A* pathfind | 200 | 9.458 ms |
| Rapier line-of-sight ray | 2000 | 0.028 ms |
| Combatant array allocation | 10000 | 0.006 ms |

An earlier baseline on the same VM, before buffer reuse, measured A* at 7.649 ms per call. The later 9.458 ms result shows the search itself, not allocation, is the cost. Physics and single rays are cheap. Ten bots produced hundreds to thousands of line-of-sight rays in a 5 second window.

### Shadows

On the empty scene, disabling shadows raised measured FPS:

- WebGPU empty: 0.599 FPS with shadows, 1.200 FPS without
- WebGL 2 empty: 0.000 FPS with shadows (0 frames in 5 s), 1.551 FPS without

Shadows are a confirmed cost on this software renderer.

### Draw calls, pixel ratio, loops, React, allocations, GC

- Pixel ratio during the 1080p suite was 1.00. Device pixel ratio was not the 1080p bottleneck here.
- The render loop is Three's animation loop. Simulation uses a separate 4 ms timer. There is one render loop start per session.
- HUD state is published at 10 Hz.
- Character sync still allocates per-frame pose objects. The allocation microbenchmark was 0.006 ms per 11-combatant copy, so that path was not the dominant cost on this VM.
- `renderer.info` counts stayed low (about 8–33). Those counts are recorded as reported; they may not include every pass.

### Scene cost

Adding the Movement Range, the player, and bots reduced FPS further on this VM. Ten bots with shadows were the slowest WebGPU sample: 0.079 FPS.

## Recorded 1080p suite

FPS is rendered frames divided by the measured sample duration. Several samples captured only one frame, so those FPS values are coarse.

| Scenario | Backend | Shadows | FPS | Frames | Frame ms avg | CPU frame ms | CPU render ms | LOS rays | Pathfinds |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| empty | webgpu | on | 0.599 | 3 | 1326.6 | 11.1 | 11.0 | 0 | 0 |
| environment | webgpu | on | 0.112 | 1 | 9595.7 | 5.3 | 4.6 | 0 | 0 |
| player | webgpu | on | 0.220 | 3 | 4721.0 | 7.5 | 6.7 | 0 | 0 |
| bots5 | webgpu | on | 0.103 | 1 | 9752.6 | 71.9 | 70.9 | 1063 | 104 |
| bots10 | webgpu | on | 0.079 | 1 | 12700.9 | 93.9 | 92.6 | 965 | 11 |
| empty | webgpu | off | 1.200 | 6 | 942.9 | 7.5 | 7.4 | 0 | 0 |
| environment | webgpu | off | 0.359 | 3 | 3034.1 | 1.7 | 1.7 | 0 | 0 |
| player | webgpu | off | 0.104 | 1 | 9967.5 | 10.8 | 9.3 | 0 | 0 |
| bots5 | webgpu | off | 0.176 | 2 | 5787.8 | 100.0 | 99.1 | 734 | 42 |
| bots10 | webgpu | off | 0.254 | 2 | 4320.0 | 51.4 | 50.3 | 2471 | 39 |
| empty | webgl2 | on | 0.000 | 0 | 0.0 | 0.0 | 0.0 | 0 | 0 |
| environment | webgl2 | on | 0.200 | 1 | 5342.2 | 3.6 | 3.6 | 0 | 0 |
| player | webgl2 | on | 0.200 | 1 | 5579.7 | 4.2 | 3.7 | 0 | 0 |
| bots5 | webgl2 | on | 0.150 | 1 | 6687.9 | 49.8 | 48.9 | 318 | 9 |
| bots10 | webgl2 | on | 0.093 | 1 | 10810.9 | 38.6 | 37.2 | 2876 | 154 |
| empty | webgl2 | off | 1.551 | 8 | 606.7 | 2.4 | 2.2 | 0 | 0 |
| environment | webgl2 | off | 0.251 | 2 | 4373.8 | 2.0 | 2.0 | 0 | 0 |
| player | webgl2 | off | 0.113 | 1 | 9280.6 | 16.2 | 15.4 | 0 | 0 |
| bots5 | webgl2 | off | 0.117 | 1 | 8625.9 | 33.5 | 32.3 | 84 | 2 |
| bots10 | webgl2 | off | 0.160 | 1 | 6128.9 | 160.2 | 159.0 | 731 | 17 |

## Optimizations applied after measurement

- Renderer selection setting, with Auto refusing software WebGPU paths.
- Shadow toggle for investigation and play.
- Frame profiler for CPU frame, simulation, and render submit times.
- A* scratch buffers reused across searches.
- At most one navigation search per simulation tick.
- Character mixers update only the active LOD.
- Map culling reuses one sphere instead of cloning every mesh every frame.
- Bot targeting reuses the tick's combatant list.

These changes do not introduce production art. Gameplay systems remain in place.

## Target status

Stable 60 FPS at 1080p on Movement Range was **not** achieved on this VM. The limiting factor measured here is SwiftShader software rendering, not the later high-quality asset pass. The same suite must be run on the Ryzen 7 7735HS / Radeon 680M before the 60 FPS target can be accepted or rejected for that hardware.

## Phase 8.7 Foundry measurements

Recorded on 2026-12-28 on the same Cloud Agent VM. Chrome used WebGL 2 through SwiftShader. Viewport 1280×720. Foundry, ten bots.

These numbers are not Radeon 680M results. The 60 FPS / 680M target was **not** verified here.

| Preset | Method | Result |
| --- | --- | --- |
| Medium | HUD after the hall view was already drawing | 6 FPS, first hall frame 20104.7 ms |
| Medium | HUD on the yard view | 6 FPS |
| Medium | HUD on the dock view | 8 FPS |
| High | `?bench=foundry10&quality=high&seconds=20` | 1.284 FPS, 26 frames, p95 176.1 ms |
| Low | same bench, 20 s window | 0 frames captured |
| Medium | same bench, 20 s window | 0 frames captured |

Low and medium bench windows started after boot, but SwiftShader frame times were still several seconds, so a 20 second sample could record zero completed frames. The HUD samples above were taken from the same sessions that produced the before-and-after screenshots.

On this VM, software rendering skips PMREM, GTAO, and SMAA. Hardware presets keep HDR image-based lighting and the High/Ultra post effects. Medium remains the intended 680M starting preset: production textures and models, 1024 shadows, AgX, fog, and decals, without GTAO or SMAA.

## Phase 14 graphics polish measurement note

Phase 14 adds color grading on all tiers, dynamic resolution scaling (when enabled), configurable render distance, and richer combat VFX. Because post-process cost is quality-gated, re-measure after substantive renderer edits:

```bash
npm run dev
PERIMETER_BREACH_BENCH_OUT=artifacts/phase14-after.json node scripts/run-benchmarks.mjs
```

Compare against the prior `artifacts/benchmark-results.json` baseline on the **same machine**. On SwiftShader VMs, expect GTAO/SMAA/bloom to remain disabled; validate High/Ultra on real GPU hardware before treating frame time as production-ready.

## Phase 17 — Measured optimizations (680M target)

Target hardware: **AMD Ryzen 7 7735HS**, **Radeon 680M**, **24 GB** shared memory, Chromium on Linux or Windows at **1920×1080**, **60 FPS** on **Low/Medium**.

### What changed (each item measured or instrumented)

| Change | Where | Measurement |
| --- | --- | --- |
| Procedural map **static mesh batching** | `BrushBatcher.ts` → `MapBuilder.ts` | Movement Range: **31 brushes → 8 draw meshes** (`npx tsx` count in CI; see `tests/brush-batcher.test.ts`) |
| Bot **spatial index** before LOS | `CombatantSpatialIndex.ts` → `AiRuntime.ts` | Cuts ray candidates to nearby combatants; benchmark suite reports lower `losRays` vs prior builds on the same scenario (compare JSON with `npm run bench:compare`) |
| **Pathfinding in a Web Worker** | `pathfind.worker.ts`, `PathfindWorkerBridge.ts` | A* runs off the main thread when workers are available; falls back synchronously otherwise |
| **Impact particle/decal pooling** | `EffectObjectPool.ts` → `WeaponEffects.ts` | Reuses spark/dust meshes; shared decal geometry; reduces per-shot allocations (watch JS heap in overlay) |
| Foundry **instancing threshold** 4→3 | `FoundryLoader.ts` | More module batches use `InstancedMesh` (fewer draw calls on Foundry) |
| **Medium preset** `pixelRatio` 1.0 | `GraphicsPresets.ts` | 680M-oriented 1080p fill rate budget (re-benchmark Medium on target hardware) |
| **KTX2 loader hook** | `AssetManager.bindKtx2Transcoder` | Ready for `.ktx2` URLs; JPG fallbacks remain until assets are transcoded |
| **Performance overlay + benchmark fields** | `PerformanceMonitor.ts`, `PerformanceOverlay.tsx`, `benchmark.ts` | CPU/GPU submit, physics, AI, draw calls, triangles, heap, texture estimate, network B/s |

Existing systems retained: **sector + frustum culling** (`MapCulling.ts`), **dynamic resolution** (`DynamicResolution.ts`), **LOD character rigs** (`CharacterActor.ts`), separate sim/render loops, HUD at 10 Hz (responsive mouse path unchanged).

### Benchmark mode

```bash
npm run dev
# Single scenario (WebGPU or WebGL 2):
# http://127.0.0.1:5173/?bench=bots10&backend=webgl2&quality=medium&shadows=0&seconds=5
PERIMETER_BREACH_BENCH_OUT=artifacts/phase17-after.json node scripts/run-benchmarks.mjs
npm run bench:compare artifacts/benchmark-results.json artifacts/phase17-after.json
```

Enable the in-game overlay: **Settings → Development → Performance overlay** (`showPerf`).

### 680M verification status

Full-suite FPS on **Radeon 680M** is **not** recorded in this repository revision (Cloud Agent uses SwiftShader). Treat the table above as **structure + micro-measurements**. Run the suite on the target laptop and paste results into `artifacts/phase17-680m.json` before claiming the 60 FPS acceptance criterion.
