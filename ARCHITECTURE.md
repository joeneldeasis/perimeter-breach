# Architecture

Breachline is a client-first TypeScript game with a modular runtime. React owns menus and HUD. The engine owns simulation, physics, and rendering. Later phases will add an authoritative Colyseus server that reuses shared movement and map data.

## Runtime split

```
src/
  main.tsx                 React bootstrap
  ui/                      Menus, settings, HUD
  engine/
    Game.ts                Session lifetime and frame loop
    GameLoop.ts            Fixed 64 Hz simulation + interpolation alpha
    input/                 Keyboard, mouse, pointer lock
    player/                Movement math, character controller, FPS camera
    physics/               Rapier world
    render/                WebGPU/WebGL renderer, lighting
    world/                 Map data and brush builder
    assets/                glTF/GLB loading
    settings/              Persistent client settings
    debug/                 Frame timing
  shared/                  Constants, math, types used by client and future server
```

## Frame flow

1. `Game` measures frame time.
2. `GameLoop` consumes time in `1/64` s ticks, with a spiral-of-death cap of 5 ticks.
3. Each tick reads input, integrates Source-like velocity, then asks Rapier's kinematic character controller to slide, step, and snap to ground.
4. The renderer interpolates the previous and current feet positions and draws the scene.
5. HUD state is published to React at 10 Hz.

Simulation is intentionally separate from rendering so the same movement code can later run on the server.

## Rendering

- Import path: `three/webgpu`.
- `WebGPURenderer` selects WebGPU when available and falls back to WebGL 2.
- Quality presets change antialiasing, shadows, and shadow map size for integrated GPUs.
- Pixel ratio is capped at 1.5.
- Map geometry is original box brushes with `MeshStandardMaterial`. No copyrighted textures or models.

## Physics

- Rapier compatibility build (`@dimforge/rapier3d-compat`) for Vite/WASM reliability.
- Static cuboid colliders are generated from the same brush list as the render meshes.
- The player is a kinematic capsule. Crouch resizes the capsule and refuses to stand under ceilings.

## Movement

`src/engine/player/movement.ts` is pure and unit-tested. It implements:

- Wish-direction from yaw and WASD
- Ground friction and acceleration
- Air acceleration with a Source-style wish-speed cap
- Gravity and jump impulse

Collision response stays in `PlayerController`.

## UI

React does not run the game loop. `App` creates and disposes a `Game` instance, then renders overlays from HUD snapshots. Settings persist in `localStorage`.

## Future server boundary

Shared constants and movement math live under `src/shared` and `src/engine/player/movement.ts` so a Colyseus room can import them without pulling Three.js or React. That server is out of scope for Phase 1.
