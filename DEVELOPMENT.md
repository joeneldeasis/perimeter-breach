# Development

## Current phase

**Phase 5 — Combat System** is the latest completed phase. Later phases must not start until they are explicitly requested.

Phase 1 delivered the engine foundation and Relay range. Phase 2 hardens first-person movement and adds a dedicated Movement Range. Phase 3 adds the data-driven map pipeline and the Sirocco desert compound. Phase 4 adds a modular hitscan weapon framework and two original pistols. Phase 5 adds health, armor, hitboxes, death, and practice targets.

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

## Completed in Phase 3

- Data-driven map documents with spawns, sites, bounds, sectors, and portals
- GLB compilation and runtime loading for Sirocco and Dev Yard
- Static Rapier colliders generated from compiled map solids
- Navigation mesh generation and reachability checks
- Original PBR textures and material assignments
- Desert environment lighting and fitted shadow cameras
- Sector occlusion plus frustum culling
- Sirocco layout: attack and defend spawns, mid, long corridor, west halls, elevated A site, B site, stairs, arches, doors, crates, and concrete cover
- Dev Yard as the lightweight development map

## Completed in Phase 4

- External weapon definitions and a default pistol loadout
- Original multi-part Kestrel heavy pistol and Needle sidearm viewmodels
- Separate viewmodel scene and camera, drawn after a depth clear
- Equip, idle, fire, and reload motion, plus weapon switching
- Magazine and reserve ammunition, fire rate, and reload timing
- Hitscan shots with Rapier raycasts
- Configurable recoil, spread, walking/running inaccuracy, and crouch accuracy
- Weapon sway, muzzle flash, shell ejection, and bullet impact marks
- Synthesized shooting and reload sounds
- Ammo HUD and fire/reload/slot controls

## Completed in Phase 5

- Player health and armor
- Head, torso, arm, and leg hitboxes
- Weapon-specific damage, armor penetration, zone multipliers, and distance falloff
- Shared hit detection and damage events that do not depend on the renderer
- Death state, kill attribution, and kill feed
- Respawn and temporary spawn protection
- Hit confirmation
- Death camera
- Configurable friendly fire
- Stationary, moving, friendly, and sentry practice targets
- Debug hitboxes in development mode

Rounds, multiplayer, bots, and the Howler mix are still inactive.

## Known issues

- Relay and the Movement Range are readable blockouts, not finished art.
- Sirocco is a playable architectural blockout with original PBR materials, not a final art pass.
- Bombsites are marked in map data. Round rules and planting are not in this phase.
- Practice targets are original training dummies, not finished character art.
- Weapon and hit audio is synthesized in the browser. The later audio phase will replace it with a Howler mix.
- Quality and renderer backend changes apply on the next session start.
- Pointer lock requires a click; some browsers exit lock on Escape before the pause menu appears.
- Integrated GPUs should use Low quality if shadows hitch.
- Movement and combat are locally simulated. There is no reconciliation because multiplayer is not in this phase.
- The first rendered frames can hitch while shaders compile.
- Default headless Chrome can capture a blank WebGPU canvas even when the simulation is running.

## Remaining phases

These are planned, not started:

1. **Phase 6 — Round game:** buy/loadout, original objective rules, round timer, win conditions.
2. **Phase 7 — Authoritative multiplayer:** Colyseus rooms, client prediction, interpolation, lag compensation.
3. **Phase 8 — Bots:** tactical bot movement and combat using the map navigation mesh.
4. **Phase 9 — Audio and presentation:** Howler mix, footsteps audio, original weapon sounds, improved lighting and glTF art.
5. **Phase 10 — Content and performance:** additional original maps, settings polish, GPU budget on AMD/Intel iGPUs.

## Verification

After each phase:

```bash
npm run typecheck
npm test
npm run build
```

Then play Dev Yard: shoot the practice targets, confirm hit markers and the kill feed, enable development mode to see hitboxes, and let the sentry demonstrate death, the death camera, respawn, and spawn protection. Rebuild map assets with `npm run maps` after changing a map document.
