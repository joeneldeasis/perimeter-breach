# Architecture

Breachline is a client-first TypeScript game with a modular runtime. React owns menus and HUD. The engine owns simulation, physics, and rendering. Later phases will add an authoritative Colyseus server that reuses shared movement and map data.

## Runtime split

```
src/
  main.tsx                 React bootstrap
  ui/                      Menus, settings, HUD
  engine/
    Game.ts                Session lifetime and module wiring
    GameLoop.ts            Fixed-step accumulator
    core/                  Simulation loop, render loop, errors
    config/                Engine constants and settings entry
    render/                WebGPU/WebGL renderer, capability detection, lighting
    scene/                 Scene graph ownership
    input/                 Keyboard, mouse, pointer lock, fire/reload/slots
    physics/               Rapier world
    player/                Movement math, character controller, footsteps, head bob, FPS camera
    weapons/               Definitions, ammo, hitscan, viewmodel, effects
    audio/                 AudioContext unlock, master gain, synthesized weapon cues
    net/                   Offline session boundary
    ai/                    Empty AI runtime
    maps/                  Map registry, document maps, GLB loading, navmesh
    modes/                 Local range mode
    world/                 Brush data and map builder
    assets/                glTF, texture, and JSON loading
    settings/              Persistent client settings
    debug/                 Frame timing
  shared/                  Constants, math, types used by client and future server
public/
  weapons/                 External weapon definitions and the default loadout
```

## Frame flow

1. `SimulationLoop` advances wall-clock time in `1/64` s ticks on its own timer.
2. Each tick reads movement and weapon input, integrates Source-like velocity, fires or reloads, steps Rapier, and updates inactive later-phase runtimes.
3. `RenderLoop` runs independently through the renderer animation loop.
4. The world camera interpolates feet position and eye height, then applies optional head bob and recoil.
5. The viewmodel camera draws the equipped weapon on a second pass after the depth buffer is cleared.
6. HUD state, including magazine and reserve ammo, is published to React at 10 Hz.

Simulation is intentionally separate from rendering so the same movement and hitscan code can later run on the server.

## Rendering

- Import path: `three/webgpu`.
- Graphics capability detection records WebGPU, WebGL 2, and max texture size before boot.
- `WebGPURenderer` selects WebGPU when available and falls back to WebGL 2.
- If WebGPU initialization fails, the renderer retries with the WebGL 2 backend.
- Quality presets change antialiasing, shadows, and shadow map size for integrated GPUs.
- Pixel ratio is capped at 1.5.
- Legacy ranges still use original box brushes.
- Sirocco and Dev Yard are authored as map documents, compiled to GLB, and loaded at runtime.
- Materials are physically based: albedo, normal maps, metalness, and roughness. Textures are original procedural maps under `public/textures`.
- Each frame, sector portals hide occluded rooms and Three.js frustum culling drops meshes outside the camera frustum.
- Map lighting sets sky, fog, sun direction, and a shadow camera fitted to the map bounds.
- The first-person weapon uses a separate scene and camera so world FOV and depth do not clip the gun.

## Physics

- Rapier compatibility build (`@dimforge/rapier3d-compat`) for Vite/WASM reliability.
- Static cuboid colliders are generated from brush lists or from compiled map collision boxes.
- A navigation mesh is generated from those colliders: walkable cells, floor height, headroom, and step links.
- The player is a kinematic capsule. Crouch resizes the capsule and refuses to stand under ceilings.
- Hitscan shots use Rapier raycasts against world colliders and ignore the local player capsule.

## Movement

`src/engine/player/movement.ts` is pure and unit-tested. It implements:

- Wish-direction from yaw and WASD
- Ground friction and acceleration
- Air acceleration with a Source-style wish-speed cap
- Gravity and jump impulse

Collision response stays in `PlayerController`.

## Weapons

Weapon behavior is data-driven. `public/weapons/*.json` defines slot, kind, fire mode, magazine, reserve, fire rate, reload, range, damage, spread, recoil, sway, and viewmodel framing. The runtime currently ships two original pistols, Kestrel and Needle, and the same definition shape is ready for rifles, SMGs, shotguns, sniper rifles, and melee weapons.

`WeaponSystem` owns ammo, fire-rate cooldowns, reload, slot switching, recoil recovery, and shot events. Spread grows with walking, running, and air time, and shrinks while crouching. The viewmodel plays equip, idle, fire, and reload motion, plus sway, muzzle flash, and shell ejection. Impact marks and sparks spawn in the world scene.

## UI

React does not run the game loop. `App` creates and disposes a `Game` instance, then renders overlays from HUD snapshots. Settings persist in `localStorage`. Boot and runtime errors surface in the menu.

## Future server boundary

Shared constants and movement math live under `src/shared` and `src/engine/player/movement.ts` so a Colyseus room can import them without pulling Three.js or React. Damage, death, rounds, multiplayer, and bots remain later-phase work.
