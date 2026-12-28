# AGENTS.md

Instructions for agents working on Breachline.

## Product

Breachline is an original browser tactical FPS inspired by classic Counter-Strike pacing. Do not use Counter-Strike names, maps, weapons, logos, sounds, or other copyrighted assets.

## Phase discipline

- Implement only the requested phase.
- Do not start the next phase automatically.
- Preserve working features from earlier phases.
- Do not rewrite working modules without a clear reason.

Current completed phase: **Phase 8 — Deathmatch Game Mode**. Latest completed work: **Phase 8.3 — Production Asset Acquisition and Integration**. The development roadmap is **paused**. Do not start Phase 9 or any later gameplay phase until it is explicitly requested. See `DEVELOPMENT.md`, `VISUAL_RECONSTRUCTION.md`, and `PERFORMANCE.md`.

## Production visual rules

These rules are mandatory for any production-facing view. Primitive geometry remains acceptable for invisible physics colliders, debugging, and development maps.

1. No visible primitive-based characters.
2. No visible box-shaped player hands.
3. No primitive-based final weapon models.
4. No untextured production environments.
5. No silent fallback to placeholder assets.
6. Use actual game-ready 3D assets.
7. Use realistic architectural proportions.
8. Preserve existing movement, physics, weapons, combat, AI bots, and deathmatch functionality.

Do not attempt to meet the visual target by adding bevels, extra boxes, or procedural decorations. The minimum visual target is Counter-Strike: Source quality. The preferred target is Counter-Strike: Global Offensive quality. Do not use Counter-Strike or other commercial assets.

Production characters, first-person arms, the heavy pistol, props, architectural pieces, environmental textures, and the HDRI live under `assets/` and are recorded in `assets/manifest.json`. Development maps may still use simplified collision brushes. If a production asset fails to load, boot fails closed. See `VISUAL_RECONSTRUCTION.md`.

## Architecture rules

- Keep the game modular. Do not collapse the runtime into one file.
- React is for UI. Simulation, physics, and rendering stay in `src/engine`.
- Shared constants, movement math, combat math, animation state, bot decision math, and deathmatch scoring must remain usable by a future authoritative server.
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
- Target 60 FPS on reasonably capable hardware, including integrated AMD and Intel GPUs.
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
