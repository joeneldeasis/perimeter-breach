# Development

## Current phase

**Phase 2 — Tactical FPS Player Controller** is the latest completed phase. Later phases must not start until they are explicitly requested.

Phase 1 delivered the engine foundation and Relay range. Phase 2 hardens first-person movement and adds a dedicated Movement Range.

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
- Main menu, settings, pause, HUD, performance overlay
- Project documentation

## Completed in Phase 2

- WASD movement, mouse look, configurable sensitivity, and configurable FOV
- Jump, crouch, and Shift walk
- Source-like acceleration, deceleration, ground friction, air movement, and gravity
- Ground detection, capsule collision, stair autostep, and slope climb/slide limits
- Collision substeps to reduce tunneling
- Jump lock until Space is released
- Smooth camera height transitions and optional head bobbing
- Footstep event hooks
- Movement Range with stairs, walkable and steep ramps, walls, a narrow corridor, a crouch tunnel, and obstacles
- Relay remains playable from the menu

Weapons, multiplayer, bots, and sound playback are still inactive.

## Known issues

- Relay and the Movement Range are readable blockouts, not finished art.
- There is no viewmodel, weapon, or sound playback yet.
- Quality and renderer backend changes apply on the next session start.
- Pointer lock requires a click; some browsers exit lock on Escape before the pause menu appears.
- Integrated GPUs should use Low quality if shadows hitch.
- Movement is locally simulated. There is no reconciliation because multiplayer is not in this phase.
- The first rendered frames can hitch while shaders compile.
- Default headless Chrome can capture a blank WebGPU canvas even when the simulation is running.

## Remaining phases

These are planned, not started:

1. **Phase 3 — Weapons and combat:** original hitscan weapons, recoil, reload, damage, death, and range targets.
2. **Phase 4 — Round game:** buy/loadout, original objective rules, round timer, win conditions.
3. **Phase 5 — Authoritative multiplayer:** Colyseus rooms, client prediction, interpolation, lag compensation.
4. **Phase 6 — Bots:** Recast navigation meshes, tactical bot movement and combat.
5. **Phase 7 — Audio and presentation:** Howler mix, footsteps audio, original weapon sounds, improved lighting and glTF art.
6. **Phase 8 — Content and performance:** additional original maps, settings polish, GPU budget on AMD/Intel iGPUs.

## Verification

After each phase:

```bash
npm run typecheck
npm test
npm run build
```

Then play the Movement Range: walk, run, jump, crouch, climb stairs, take the walkable ramp, fail the steep ramp, pass the corridor, crouch through the tunnel, and confirm footsteps increment.
