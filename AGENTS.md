# AGENTS.md

Instructions for agents working on Breachline.

## Product

Breachline is an original browser tactical FPS inspired by classic Counter-Strike pacing. Do not use Counter-Strike names, maps, weapons, logos, sounds, or other copyrighted assets.

## Phase discipline

- Implement only the requested phase.
- Do not start the next phase automatically.
- Preserve working features from earlier phases.
- Do not rewrite working modules without a clear reason.

Current completed phase: **Phase 8 — Deathmatch Game Mode**. See `DEVELOPMENT.md`.

## Architecture rules

- Keep the game modular. Do not collapse the runtime into one file.
- React is for UI. Simulation, physics, and rendering stay in `src/engine`.
- Shared constants, movement math, combat math, animation state, bot decision math, and deathmatch scoring must remain usable by a future authoritative server.
- Prefer original procedural or properly licensed assets.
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
- Viewmodels must be original multi-part models, not a single rectangular box.
- Debug hitboxes render only when development mode is enabled.
- Rebuild character assets with `npm run characters` after changing the character builder.
