# Development

## Current phase

**Phase 1 — Game Engine Foundation** is the only implemented phase. Later phases must not start until they are explicitly requested.

The first foundation pass created the playable Relay range. This pass split the runtime into the requested engine modules and kept that range working.

## Completed in Phase 1

- Vite + TypeScript + React + Tailwind project
- Separate modules for core, renderer, scene, input, physics, player, weapons, audio, networking, AI, maps, game modes, UI, assets, and configuration
- WebGPU renderer with automatic WebGL 2 fallback
- Graphics capability detection
- Fixed 64 Hz simulation on a timer independent of the render loop
- Perspective camera, pointer lock, keyboard/mouse input, window resize
- Rapier physics initialization
- Asset manager for glTF, textures, and JSON
- FPS and performance monitoring
- Basic boot and runtime error handling
- Original Relay blockout plus a compact Test Yard map definition
- Source-like ground move, walk, crouch, jump, and air control
- Main menu, settings, pause, HUD, performance overlay
- Unit tests for movement, maps, settings, game loop, modules, and capability detection
- Project documentation

Weapons, multiplayer, bots, and audio playback are present only as inactive module boundaries.

## Known issues

- Relay is a readable blockout, not a finished art pass. Surfaces are flat colors.
- There is no viewmodel, weapon, or sound playback yet, by phase scope.
- Quality and renderer backend changes apply on the next session start.
- Pointer lock requires a click; some browsers exit lock on Escape before the pause menu appears.
- Integrated GPUs should use Low quality if shadows hitch.
- Movement is locally simulated. There is no reconciliation because multiplayer is not in this phase.
- The first rendered frames can hitch while shaders compile. A warmup draw runs during session start.
- Default headless Chrome can capture a blank WebGPU canvas even when the simulation is running. WebGL 2 fallback is the reliable capture path in that environment; a GPU-enabled Chrome session renders WebGPU correctly.

## Remaining phases

These are planned, not started:

1. **Phase 2 — Weapons and combat:** original hitscan weapons, recoil, reload, damage, death, and a simple range target set.
2. **Phase 3 — Round game:** buy/loadout, bomb/objective analogue with original rules, round timer, win conditions.
3. **Phase 4 — Authoritative multiplayer:** Colyseus rooms, client prediction, interpolation, lag compensation.
4. **Phase 5 — Bots:** Recast navigation meshes, tactical bot movement and combat.
5. **Phase 6 — Audio and presentation:** Howler mix, footsteps, original weapon sounds, improved lighting and glTF art.
6. **Phase 7 — Content and performance:** additional original maps, settings polish, GPU budget on AMD/Intel iGPUs.

## Verification

After each phase:

```bash
npm run typecheck
npm test
npm run build
```

Then play the current slice in the browser: menu, settings, enter Relay, confirm a 3D scene with no console errors, move, jump, crouch, pause, and resume.
