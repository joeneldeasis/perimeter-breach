# AGENTS.md

Instructions for agents working on Perimeter Breach.

## Product

Perimeter Breach is an original browser tactical FPS inspired by classic Counter-Strike pacing. Do not use Counter-Strike names, maps, weapons, logos, sounds, or other copyrighted assets.

## Phase discipline

- Implement only the requested phase.
- Do not start the next phase automatically.
- Preserve working features from earlier phases.
- Do not rewrite working modules without a clear reason.
- Do not duplicate systems already delivered in Phases 8.1–8.8 (production assets, rendering pipeline, character LODs, Foundry map, deathmatch mode, graphics presets, asset verification, or visual acceptance workflow).

Current completed work: **Phase 20 — Quality assurance** (`QA_REPORT.md`: test matrix, performance citations, limitations). **Phase 19 — Production deployment** (Docker/Compose, Nginx TLS+WSS, env templates, health/ready, structured logging, graceful shutdown, CI workflow, S3/CloudFront static path; see `DEPLOYMENT.md`). **Phase 18 — Multiplayer security** (strict wire schemas, server authority, rate limits, movement/fire validation, session and connection policy, admin moderation API, reduced enemy state disclosure; see `SECURITY.md`). **Phase 17 — Performance optimization** (measured batching/spatial AI/worker pathfind/pooling, extended perf overlay and benchmark suite). **Phase 16 — Multiplayer lobby system** (guest profiles, browser, invites, ready/team/map/mode config, moderation hooks). **Phase 15 — Immersive spatial audio** (pooled Web Audio 3D mix, procedural original sounds, bus volumes). **Phase 14 — Graphics quality and visual polish** (PBR material tuning, color grading, optional bloom/AO, dynamic resolution, improved weapon VFX). **Phase 13 — Tactical equipment** (grenades, physics projectiles, world effects, server sync, accessibility flash settings). **Phase 12 — Competitive tactical game mode** (attack/defend rounds, economy, bomb carrier, buy phase, spectators; authoritative `competitive` Colyseus room). **Phase 11** added authoritative deathmatch multiplayer. **Phase 10** added the expanded weapon arsenal. Phase 9 covers the production game interface and offline round/deathmatch modes. Use **Offline match → Shooting range** to balance weapons; use **Multiplayer** when `server/` is running (`npm run dev:mp`). See `DEVELOPMENT.md`, `server/README.md`, `public/weapons/`, `VISUAL_OVERHAUL.md`, `ASSET_LICENSES.md`, and `PERFORMANCE.md`.

## Permanent visual quality standards (Phases 8.1–8.8)

These standards apply to **all** subsequent phases, including gameplay and networking work.

### Identity and reference

- Maintain the established realistic tactical FPS visual identity.
- **Counter-Strike: Source** is the minimum visual reference; **Counter-Strike: Global Offensive** is the preferred target.
- Never introduce Roblox-style, cartoon, or block-shaped **production** assets.

### Assets

- All new weapons must use detailed game-ready 3D models (no primitive final meshes).
- All characters must use realistic rigged models and skeletal animations.
- All **production** maps must use realistic textured environments.
- All equipment and surfaces must follow the established PBR material pipeline (albedo, normal, roughness, metalness, AO where authored).
- Never silently substitute missing assets with primitive geometry or procedural stand-ins.
- Report asset acquisition blockers (licensing, login walls, HTTP errors) instead of generating low-quality replacements.
- Preserve `assets/manifest.json`, `ASSET_LICENSES.md`, and `npm run characters` verification.

### Rendering and performance

- Maintain WebGPU and WebGL 2 compatibility with automatic fallback.
- Maintain the Low / Medium / High / Ultra graphics presets. Low may disable expensive effects; it must **not** swap production art for placeholders.
- Target **60 FPS** on an AMD Radeon 680M class iGPU at an appropriate preset (typically Medium). Record measurements in `PERFORMANCE.md` when benchmarking.

### Regression discipline

- Preserve all previously implemented and verified functionality unless a phase explicitly replaces it.
- Capture **actual browser screenshots** after significant visual changes (see `VISUAL_OVERHAUL.md`).
- Run `npm run typecheck`, `npm test`, and `npm run build` after every development phase.

Primitive geometry remains acceptable only for invisible physics colliders, debug overlays, and non-production development maps (Relay, Movement Range brush shells).

## Production visual rules

These rules are mandatory for any production-facing view.

1. No visible primitive-based characters.
2. No visible box-shaped player hands.
3. No primitive-based final weapon models.
4. No untextured production environments.
5. No silent fallback to placeholder assets.
6. Use actual game-ready 3D assets.
7. Use realistic architectural proportions.
8. Preserve existing movement, physics, weapons, combat, AI bots, deathmatch, and round functionality.

Do not attempt to meet the visual target by adding bevels, extra boxes, or procedural decorations.

Production characters, first-person arms, the service pistol, props, architectural pieces, environmental textures, and the HDRI live under `assets/` and are recorded in `assets/manifest.json`. Development maps may still use simplified collision brushes. If a production asset fails to load, boot fails closed.

## Architecture rules

- Keep the game modular. Do not collapse the runtime into one file.
- React is for UI. Simulation, physics, and rendering stay in `src/engine`.
- Shared constants, movement math, combat math, animation state, bot decision math, deathmatch scoring, and round rules must remain usable by a future authoritative server.
- Prefer original game-ready or properly licensed assets. Procedural placeholders are development content only.
- Avoid new dependencies unless they are required by the requested phase.
- Keep weapon stats in external definitions under `public/weapons`. Do not hardcode a single gun into the renderer.
- Keep damage, hitboxes, armor, and death logic out of renderer modules.
- Keep characters out of T-pose. Rest pose and idle must hold a weapon-ready stance.

## Stack

- TypeScript, Vite, React, Tailwind CSS
- Three.js `WebGPURenderer` with WebGL 2 fallback
- Rapier.js physics
- Colyseus and Howler.js are reserved for later phases
- Phase 3 generates a grid navigation mesh from map collision. Phase 7 bots path on that mesh with A*. Recast remains optional later work.

## Quality bar

- Core mechanics must be real implementations, not stubs.
- After changes, run `npm run typecheck`, `npm test`, and `npm run build`, and fix failures before stopping.
- Update `ARCHITECTURE.md`, `README.md`, and `DEVELOPMENT.md` when behavior or phase status changes.

## Controls and simulation

- Simulation tick is 64 Hz.
- Keep movement Source-like: friction, ground/air acceleration, crouch, jump.
- Do not add placeholder guns, fake netcode, or dummy bots. Live bots must use line of sight, reaction delay, and imperfect aim.
- Production viewmodels, hands, and characters must be game-ready 3D assets. Do not ship primitive or box-based models as final art.
- If a production asset fails to load, fail closed. Do not silently draw a placeholder.
- Debug hitboxes render only when development mode is enabled.
- Verify production assets with `npm run characters`. Do not regenerate box characters over the files in `assets/`.