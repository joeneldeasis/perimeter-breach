# Architecture

Perimeter Breach is a client-first TypeScript game with a modular runtime. React owns menus and HUD. The engine owns simulation, physics, and rendering. Offline deathmatch, rounds, and shooting range stay fully playable without a server. Online multiplayer uses a separate **Node.js + Colyseus** process (`server/`) that reuses shared movement, combat, weapon definitions, and net types from `src/shared/net/`.

Phases 8.1–8.8 established permanent visual quality standards (realistic tactical FPS identity, licensed production assets, PBR rendering, graphics presets, fail-closed asset loading, and browser acceptance testing). Every later phase must preserve those standards. See `AGENTS.md` and `VISUAL_OVERHAUL.md`.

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
    combat/                Combat runtime, practice targets, debug hitboxes
    characters/            Team models, animation playback, LOD, weapon attach, first-person hands
    audio/                 AudioContext unlock, master gain, synthesized weapon and hit cues
    net/                   Offline boundary; Colyseus client session (inputs only)
    ai/                    Bot runtime, line of sight, navigation following
    maps/                  Map registry, document maps, GLB loading, navmesh and A* paths
    modes/                 Deathmatch and round rules, economy hooks, results
    objective/             Relay charge plant/defuse progress (round mode)
    world/                 Brush data and map builder
    assets/                glTF, texture, JSON, and production asset catalog
    settings/              Persistent client settings
    debug/                 Frame timing
  shared/                  Constants, math, types, combat, and animation state
  shared/combat/           Hitboxes, falloff, armor, damage events, kill attribution
  shared/animation/        Locomotion and upper-body animation state machine
  shared/ai/               Difficulty profiles, targeting, and modular bot behaviors
  shared/match/            Deathmatch config, spawn selection, scoring, and winners
  shared/round/            Round config, economy, relay charge objective, win rules
  shared/session/          Session kind (deathmatch vs round) for boot
public/
  weapons/                 External weapon definitions, shop prices, default loadout
assets/
  characters/              Rigged Vesper and Aegis production models
  viewmodels/              First-person tactical arms
  weapons/                 Production service pistol
  animations/              Locomotion and combat clips
  props/                   Crates, barriers, and industrial props
  environments/            Doors, gates, facade, pipes, and fencing
  textures/                Photographed PBR texture sets
  materials/               Material records for the texture sets
  hdri/                    HDRI environment and runtime sky panorama
  audio/                   Reserved for later production audio
  manifest.json            Asset IDs, sources, licenses, and triangle counts
```

## Frame flow

1. `SimulationLoop` advances wall-clock time in `1/64` s ticks on its own timer.
2. Each tick reads movement and weapon input, integrates Source-like velocity, fires or reloads, resolves combat, updates a budgeted slice of bot perception and pathing, then steps Rapier.
3. `RenderLoop` runs independently through the renderer animation loop.
4. The world camera interpolates feet position and eye height, then applies optional head bob and recoil. After death it switches to a short death camera and shows the local body.
5. Character mixers blend locomotion and weapon clips, attach the third-person weapon to the right hand, and choose a level of detail from camera distance.
6. The viewmodel camera draws animated first-person hands and the equipped weapon on a second pass after the depth buffer is cleared.
7. HUD state, including ammo, health, armor, hit confirmation, and the kill feed, is published to React at 10 Hz.

Simulation is separate from rendering. Offline play runs the full stack in the browser. Online play predicts locally and reconciles against the Colyseus server, which reuses shared combat resolution and weapon definitions.

```
server/
  src/index.ts           Express health + Colyseus monitor + deathmatch room
  src/rooms/             Authoritative match simulation
  src/sim/               Server movement and weapon authority
src/shared/net/          Tick rate, input frames, reconciliation, wire types
src/shared/colyseus/     Client-side match state schema
```

## Rendering

- Import path: `three/webgpu`.
- Graphics capability detection records WebGPU, WebGL 2, and max texture size before boot.
- Settings choose Auto, WebGPU, or WebGL 2.
- Auto uses WebGL 2 when WebGPU is missing, the adapter is a fallback adapter, or the WebGL renderer string is a software rasterizer.
- If WebGPU initialization fails, the renderer retries with the WebGL 2 backend and records the fallback reason.
- Benchmark URLs can boot empty, environment, player, five-bot, and ten-bot Movement Range scenes.
- Quality presets are Low, Medium, High, and Ultra. They change pixel ratio, anisotropy, shadow map size, HDRI resolution, ambient occlusion, SMAA, and optional subtle bloom.
- Low keeps production textures and models. It disables shadows and post effects rather than swapping in placeholder art.
- Color maps use sRGB. Normal, roughness, metalness, and AO maps stay linear.
- The renderer outputs sRGB and tone-maps with AgX. Exposure is a player setting.
- HDR image-based lighting uses the abandoned hopper terminal HDRI through PMREM on hardware. Software renderers skip PMREM and keep the tonemapped panorama as the visible sky.
- High and Ultra apply GTAO contact occlusion and SMAA. Ultra adds a very small bloom pass.
- Pixel ratio is capped at 1.5.
- Legacy ranges still use original box brushes. Those brushes are development content.
- Sirocco and Dev Yard are authored as map documents, compiled from boxes to GLB, and loaded at runtime. They are textured blockouts, not production environment kits.
- Foundry is the production deathmatch map. The runtime instances modular GLB architecture and props, builds separate box collision, and generates the bot navmesh from that collision.
- Materials are physically based: albedo, normal maps, metalness, roughness, and ambient occlusion. Runtime map surfaces use photographed ambientCG sets from `assets/textures`. Foundry also places dirt and stain decals.
- Production visual rules require game-ready assets. See `AGENTS.md` and `VISUAL_OVERHAUL.md`. Foundry is the production deathmatch map. Sirocco is the round objective map (sites A and B). Dev Yard and Relay remain development blockouts.
- Each frame, sector portals hide occluded rooms and Three.js frustum culling drops meshes outside the camera frustum.
- Map lighting sets sky, fog, sun direction, and a shadow camera fitted to the map bounds.
- The first-person weapon uses a separate scene and camera so world FOV and depth do not clip the gun.
- Vesper and Aegis characters share team materials, reuse animation clips, and drop to cheaper LOD meshes with slower mixer updates at distance. LOD switches copy the current clip time so a nearer or farther mesh does not snap back to idle.
- Debug hitbox wireframes appear only in development mode and follow the current animated stance.

## Physics

- Rapier compatibility build (`@dimforge/rapier3d-compat`) for Vite/WASM reliability.
- Static cuboid colliders are generated from brush lists or from compiled map collision boxes.
- A navigation mesh is generated from those colliders: walkable cells, floor height, headroom, and step links. Bots path across that mesh with A*.
- The player is a kinematic capsule. Crouch resizes the capsule and refuses to stand under ceilings.
- Hitscan shots use Rapier raycasts against world colliders and ignore the local player capsule.
- Character hits use shared ray-versus-hitbox tests. A nearer wall blocks the shot.
- Hitboxes follow stance, crouch blend, jump, and death so they stay aligned with the animated body.

## Movement

`src/engine/player/movement.ts` is pure and unit-tested. It implements:

- Wish-direction from yaw and WASD
- Ground friction and acceleration
- Air acceleration with a Source-style wish-speed cap
- Gravity and jump impulse

Collision response stays in `PlayerController`.

## Weapons

Weapon behavior is data-driven. `public/weapons/*.json` defines slot, kind, fire mode, magazine, reserve, fire rate, reload, range, damage, armor penetration, falloff, hit-zone multipliers, spread, recoil, sway, and viewmodel framing. The runtime currently ships two original pistols, Kestrel and Needle, and the same definition shape is ready for rifles, SMGs, shotguns, sniper rifles, and melee weapons.

`WeaponSystem` owns ammo, fire-rate cooldowns, reload, slot switching, recoil recovery, and shot events. Spread grows with walking, running, and air time, and shrinks while crouching. The viewmodel plays equip, idle, fire, and reload motion, plus sway, muzzle flash, and shell ejection. Kestrel and Needle both use the production service pistol GLB. First-person arms blend idle, shoot, and reload clips with the weapon. Impact marks and sparks spawn in the world scene. If the pistol or arms fail to load, boot fails closed.

## Combat

Combat calculations live in `src/shared/combat` and do not import Three.js or React. Each living combatant has head, torso, arm, and leg hitboxes built from pose, stance, and animation blend. Damage uses the weapon profile, distance falloff, armor penetration, friendly-fire rules, and spawn protection. `CombatSystem` applies those results, records damage and kill events, runs practice operators, and handles death plus respawn.

The local player is Vesper. Practice operators remain available to combat tests. Live sessions replace those dummies with ten AI operators: five Vesper and five Aegis. Bots fire through the same hitscan and hitbox path as the player.

## AI

`src/shared/ai` holds difficulty profiles and behavior selection so a later server can reuse the same decisions. Easy, Normal, Hard, and Expert change reaction delay, aim error, field of view, and view distance. Aim error is never zero.

`AiRuntime` owns at least ten bots. Each tick it thinks for a small round-robin budget, then moves every living bot. Perception uses field of view plus a Rapier line-of-sight ray, so bots cannot see through walls. Behaviors cover patrol, engage, cover, reload, pursuit, retreat, team callouts, respawn, and stuck recovery.

## Characters

Vesper and Aegis are rigged Rocketbox operators under `assets/characters`, with LOD meshes and shared locomotion and combat clips from `assets/animations/rocketbox-combat.glb`. Vesper is the attack specialist in ACU, helmet, vest, boots, and gloves. Aegis is the defend specialist in a black tactical uniform, red beret, vest, boots, and gloves. First-person arms live in `assets/viewmodels/tactical_arms.glb`. `src/shared/animation` chooses clips from speed, direction, stance, air time, aim, fire, reload, and death, then blends toward the new state. Locomotion playback is scaled to authored stride speed so bots do not slide. Crouch and death poses are planted to the floor. The service pistol attaches to `Bip01 R Hand`. Hitboxes stay gameplay volumes built from pose and stance, not from the visible mesh. `npm run characters` verifies these files against `assets/manifest.json`.

## Deathmatch

`DeathmatchMode` owns the offline deathmatch lifecycle: countdown, live play, kill or time limit, winner, and restart. Free-for-all treats every operator as hostile. Team deathmatch keeps Vesper and Aegis sides and scores team kills. Spawns are chosen from valid map points, preferring positions farther from living opponents. The scoreboard, results screen, pause restart, and return to menu all run without reloading the page.

## Round game (Phase 9)

`RoundMode` owns offline attack/defend rounds on maps with bomb sites in their document data (currently Sirocco). Each match is a series of rounds; the first side to reach the configured round win count takes the match.

Round flow:

1. **Freeze** — buy weapons with round economy; combat and respawns are off.
2. **Live** — round timer runs; operators do not respawn until the round ends.
3. **Objective** — attackers plant an original **Relay charge** on site A or B (hold interact on site). Defenders can hold interact to disarm. A planted charge detonates after a fuse timer unless disarmed.
4. **Round end** — win by elimination, charge detonation, successful disarm, or time expiring for attackers.
5. **Match end** — results screen when one team reaches the round win target.

Economy, shop prices, plant/defuse timing, and win checks live in `src/shared/round` so a future server can import them. Weapon prices are listed in `public/weapons/shop.json`. The buy UI runs during freeze only. Round mode reuses the same combat, weapon, character, and rendering systems as deathmatch; it does not replace them.

## UI

React does not run the game loop. `App` creates and disposes a `Game` instance, then renders overlays from HUD snapshots. Settings persist in `localStorage`. Boot and runtime errors surface in the menu.

## Future server boundary

Shared constants, movement math, combat math, animation state, bot decision math, deathmatch scoring, and round rules live under `src/shared` so a Colyseus room can import them without pulling Three.js or React. Authoritative multiplayer remains Phase 10.
