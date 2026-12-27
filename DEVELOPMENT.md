# Development

## Current phase

**Phase 1 — Foundation** is the only implemented phase. Later phases must not start until they are explicitly requested.

The workspace was empty at the start of this phase. There was no prior game code to preserve.

## Completed in Phase 1

- Vite + TypeScript + React + Tailwind project
- Modular engine folders instead of a single-file game
- WebGPU renderer with WebGL 2 fallback and a force-WebGL setting
- Rapier world, static map colliders, kinematic player capsule
- Fixed 64 Hz loop with render interpolation
- First-person camera, pointer lock, sensitivity, FOV, invert Y
- Ground move, walk, crouch, jump, air control, stairs/slopes via Rapier
- Original Relay blockout with attack/defend/range spawns
- Main menu, settings, pause, HUD, performance overlay
- glTF/GLB asset loader module
- Unit tests for movement, map data, settings, and the game loop
- Project documentation

## Known issues

- Relay is a readable blockout, not a finished art pass. Surfaces are flat colors.
- There is no viewmodel, weapon, or audio yet, by phase scope.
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

Then play the current slice in the browser: menu, settings, enter Relay, move, jump, crouch, pause, and resume.
