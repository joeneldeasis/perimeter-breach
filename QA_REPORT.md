# Perimeter Breach QA report — Phase 20

**Branch:** `cursor/phase20-qa-e09a`  
**Audit date:** 2026-12-29 (Asia/Manila)  
**Scope:** Phases 1–19 (foundation through production deployment)

This report separates **verified** evidence (automated runs in this audit) from **unit-tested logic** and **not manually re-verified in-browser** gameplay this session.

---

## 1. Implemented features (repository audit)

| Domain | Feature | Code location (representative) |
| --- | --- | --- |
| Engine | Game loop, scenes, error handling, capabilities | `src/engine/core/` |
| Movement | FPS controller, ground/air, crouch, prediction | `src/engine/player/`, `src/shared/movement/` |
| Physics | Rapier world, map colliders, line-of-sight rays | `src/engine/physics/` |
| Weapons | Hitscan, fire rate, reload, spread, arsenal JSON | `src/engine/weapons/`, `public/weapons/` |
| Combat | Health, armor, zones, damage | `src/shared/combat/` |
| Animation | Character state machine, locomotion clips | `src/engine/animation/` |
| AI | Bots, spatial index, pathfind worker | `src/engine/ai/` |
| Maps | Relay, Sirocco, Foundry pipelines | `src/engine/maps/`, `public/maps/` |
| Modes | Offline deathmatch, competitive rounds, shooting range | `src/engine/deathmatch/`, `src/engine/round/` |
| Multiplayer | Colyseus deathmatch + competitive rooms, lobby HTTP | `server/src/rooms/`, `server/src/lobby/` |
| Net client | Input-only wire, reconciliation, interpolation | `src/engine/net/`, `src/shared/net/` |
| Security | Schemas, rate limits, server authority | `server/src/security/`, `SECURITY.md` |
| UX | Menu, settings, graphics presets, spatial audio | `src/ui/`, `src/engine/audio/` |
| Deploy | Docker, Nginx, CI, env templates | `DEPLOYMENT.md`, `docker-compose*.yml` |

No `TODO` / `FIXME` markers were found in TypeScript sources. `DEVELOPMENT.md` still listed Multiplayer as a stub — that line was corrected; multiplayer is implemented (lobby UI, rooms, server).

---

## 2. Test results

### 2.1 Automated (verified this audit)

| Check | Command | Result |
| --- | --- | --- |
| Unit / integration tests | `npm test` | **137 / 137 passed** (29 files) |
| Client typecheck | `npm run typecheck` | **Pass** |
| Production build | `npm run build` | **Pass** (Vite + maps + asset verify) |
| Frontend secret scan | `npm run check:bundle-secrets` | **Pass** |
| Server typecheck | `cd server && npm run typecheck` | **Pass** |
| Colyseus smoke | `node scripts/net-join-smoke.mjs` (local server) | **Pass** — `{"ok":true,"players":2}` |
| Production static HTTP | `npm run preview` + `curl` | **HTTP 200** on `/` |
| Headless DOM | Chrome `--headless` on preview URL | **HTML shell loads** (not a WebGL play session) |

### 2.2 Coverage by area (vitest)

| Area | Test file(s) | Verified by |
| --- | --- | --- |
| Movement / feel | `movement.test.ts`, `player-feel.test.ts`, `player-physics.test.ts` | Unit tests |
| Physics | `player-physics.test.ts`, `map-system.test.ts` | Unit tests |
| Weapons / shoot / reload | `weapon-system.test.ts` | Unit tests |
| Damage | `combat-system.test.ts` | Unit tests |
| Animation state | `animation-state.test.ts` | Unit tests |
| Bot / AI | `ai-system.test.ts`, `perf-spatial-index.test.ts` | Unit tests |
| Deathmatch | `deathmatch.test.ts` | Unit tests |
| Competitive | `competitive-round.test.ts`, `round.test.ts` | Unit tests |
| Net constants / reconciliation | `net.test.ts` | Unit tests |
| Security wire | `security-messages.test.ts`, `security-gate.test.ts` | Unit tests |
| Graphics presets | `graphics-presets.test.ts`, `renderer-selection.test.ts` | Unit tests |
| Audio | `spatial-audio.test.ts` | Unit tests |
| Lobby | `lobby-validation.test.ts` | Unit tests |
| Deployment artifacts | `deployment-config.test.ts` | Unit tests |
| Performance helpers | `benchmark.test.ts`, `brush-batcher.test.ts` | Unit tests |

### 2.3 Not verified this audit (honest gaps)

| Area | Status |
| --- | --- |
| First-person movement in live browser | **Not re-played** this session; covered by unit tests + prior dev |
| Weapon viewmodel animations in browser | **Not visually confirmed** this session |
| Character animations in browser | **Not visually confirmed** this session |
| Bot navigation in live match | **Not re-played**; AI unit tests only |
| Full deathmatch / competitive playthrough | **Not re-played** in browser this session |
| Player reconnection after disconnect | **Server + client code present**; deathmatch + competitive now both call `allowReconnection`; **no automated reconnect e2e** |
| Match lifecycle (lobby → countdown → live) | **Not e2e** this session |
| Graphics / audio settings UI | **Not clicked** in browser this session |
| Browser matrix (Firefox, Safari, mobile) | **Not tested** — Chromium headless shell only |
| WebGL/WebGPU frame pacing on target 680M GPU | **Not measured** this session (see §3) |

---

## 3. Measured performance

Source: `artifacts/benchmark-results.json` and `PERFORMANCE.md` (recorded **2026-12-28** on Cloud Agent VM, **SwiftShader**, not Ryzen 7735HS / 680M).

| Scenario (1920×1080, 5s window) | Backend | FPS (measured) | Note |
| --- | --- | --- | --- |
| empty | webgpu | **~0.60** | Software raster |
| environment | webgpu | **~0.11** | Software raster |
| bots10 | webgl2 | See JSON | VM far below product target |

CPU microbenchmarks (same doc): Rapier step ~0.375 ms; A* pathfind ~9.5 ms; LOS ray ~0.028 ms.

**Product target (680M, 1080p, medium):** documented in Phase 17 work as a goal; **not validated on real 680M hardware in this QA pass.** Re-run `node scripts/run-benchmarks.mjs` on target hardware before claiming 60 FPS.

---

## 4. Fixes applied in Phase 20

| Issue | Fix |
| --- | --- |
| Movement anomaly revert used already-updated wire position | Validate after sim; revert to **pre-tick** authorized position (deathmatch + competitive) |
| Competitive room missing reconnect window | `allowReconnection(client, 30)` on non-consented leave (parity with deathmatch) |
| Possible leaked delayed net input timers | Clear `pendingInputTimers` on `OnlineSession.disconnect()` |
| Stale docs (Multiplayer stub) | `DEVELOPMENT.md` updated |

---

## 5. Known limitations

- **Browser anti-cheat:** Server authority only; no kernel AC (`SECURITY.md`).
- **Performance:** Large main bundle (~6 MB JS); no code-splitting yet (Vite warning).
- **Multi-node game servers:** Colyseus rooms are in-process memory; horizontal scale needs sticky sessions / future Redis presence.
- **GPU benchmarks:** Prior numbers are from a **software GPU VM**, not the stated 680M target.
- **Colyseus smoke warnings:** `onMessage() not registered for type 'welcome'/'players'` in headless client script only (cosmetic).

---

## 6. Remaining issues / backlog

| Priority | Item |
| --- | --- |
| Medium | Add Playwright (or similar) to CI for one `?bench=empty` frame + menu smoke |
| Medium | E2E test for `tryReconnect()` against running server |
| Medium | Re-benchmark on Ryzen 7735HS / 680M per `PERFORMANCE.md` |
| Low | Bundle size / code splitting |
| Low | Reduce colyseus.js smoke script console noise (register handlers) |
| Low | Multi-node matchmaking design |

---

## 7. Deployment instructions (summary)

Full guide: **`DEPLOYMENT.md`**.

1. **Build client** with public game URL only:  
   `VITE_DEFAULT_COLYSEUS_URL=wss://game.example.com npm run build`
2. **Host static** via Docker `Dockerfile`, or S3 + CloudFront (`scripts/sync-static-to-s3.sh`).
3. **Run game server** via `server/Dockerfile` or `docker compose -f docker-compose.prod.yml`.
4. Set `CORS_ORIGINS`, `PERIMETER_BREACH_ADMIN_TOKEN` (server env only), TLS at Nginx edge.
5. Health: `GET /health`, `GET /ready` on game server.

---

## 8. How to re-run this QA

```bash
npm test
npm run typecheck && npm run build && npm run check:bundle-secrets
(cd server && npm run typecheck)

# Terminal 1
npm run start --prefix server
# Terminal 2
node scripts/net-join-smoke.mjs

npm run preview
curl -f http://127.0.0.1:4173/
```

Optional (long, needs Chrome + GPU flags): `node scripts/run-benchmarks.mjs`