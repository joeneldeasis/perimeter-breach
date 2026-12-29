# Visual reconstruction plan

The Phase 1–8 gameplay roadmap is paused. Phase 8.4 added Foundry, the production deathmatch map. Phase 8.6 replaced placeholder bot visuals with licensed Rocketbox operators, combat animation, LODs, and hand-attached weapons. Phase 8.7 added the production rendering pipeline: HDR image-based lighting, AgX tone mapping, PBR surface maps, ambient occlusion, and graphics presets. Foundry is the default deathmatch map. Movement Range stays a development and physics testing map and is not offered in match setup. Later reconstruction phases remain gated on explicit requests. Do not start Phase 9 until that work is explicitly requested.

## Screenshot finding

This section records the pre-8.4 audit. Foundry is now the default deathmatch map, and Movement Range is no longer offered in match setup.

The attached session is **Movement Range**, not the default deathmatch map.

Evidence from the HUD and repository:

- Overlay text reads `Movement Range`.
- The scene shows the Movement Range layout: perimeter box walls, a lane wall, a crate, and the two authored ramps.
- `DEFAULT_MATCH_CONFIG.mapId` is `dev-yard`. Deathmatch starts a session with `matchConfig.mapId`.
- `MapRegistry.DEFAULT_MAP_ID` is `sirocco`, but deathmatch does not use that constant.
- Match setup lists Sirocco, Dev Yard, Relay, and Movement Range. A player can launch a production match on a development blockout.

Movement Range is not the code default. The deathmatch default is Dev Yard, another development map. Movement Range is incorrectly available as a deathmatch map, and that is what the screenshot shows.

## Asset classification

Nothing currently shipped is a production-ready tactical FPS art set. The repository contains three visual tiers:

| Asset | Path / builder | Classification | What it actually is |
| --- | --- | --- | --- |
| Movement Range | `src/engine/maps/MovementRange.ts` + `MapBuilder` | Intended development map | Untextured `BoxGeometry` brushes with solid colors |
| Relay | `src/engine/world/RelayMap.ts` + `MapBuilder` | Intended early blockout | Same untextured brush pipeline |
| Dev Yard | `src/engine/maps/definitions/devYard.ts` → `public/maps/dev-yard` | Development map with placeholder PBR | Box-compiled GLB, ~1.2 MB, procedural 512 px textures |
| Sirocco | `src/engine/maps/definitions/sirocco.ts` → `public/maps/sirocco` | Intended first competitive map, still a blockout | Box-compiled GLB, ~1.7 MB, plaster/sand/concrete caps, no authored architecture kit |
| Map textures | `scripts/generate-textures.mjs` → `public/textures` | Procedural placeholders | Noise-based albedo/normal/roughness, not photographed or authored game textures |
| Vesper / Aegis | `scripts/build-characters.ts` → `public/characters/*.glb` | Procedural placeholders treated as current operators | ~64–69 KB GLBs assembled from `BoxGeometry` body parts on a bone rig |
| First-person hands | `scripts/build-characters.ts` → `hands.glb` | Procedural placeholders | Four boxes: two sleeves, two hands, ~12 KB |
| Kestrel / Needle | `src/engine/weapons/createPistolModel.ts` | Procedural placeholders | Runtime multi-part boxes, cylinders, and a torus trigger guard |
| Sky / lighting | `Lighting.ts` | Placeholder atmosphere | Solid `scene.background` color, hemisphere + directional lights, no sky mesh or IBL |
| HUD | `src/ui/Hud.tsx` | Development overlay | Perf text, monospace vitals, debug-style match line |

These are not silent missing-asset fallbacks. The loaders request the real files. The files themselves are the placeholders. If a GLB or texture fails to load, boot throws; the sandbox look is the authored content, not a missing-file substitute.

Sirocco and Dev Yard are a step above Movement Range because they ship textured GLBs, map lighting, fog, and sector data. They are still box architecture. Adding bevels, extra boxes, or more procedural trim will not meet the Source / CS:GO visual target.

## Why the screenshot looks like a sandbox

1. Movement Range is a brush gym. `MapBuilder` draws every brush as an untextured box.
2. Legacy maps skip document lighting, so the sky is the default solid `0x8aa0b5`.
3. First-person hands are the box `hands.glb`.
4. The viewmodel is the runtime primitive pistol.
5. The perf overlay is on by default (`showPerf: true`).
6. The HUD reports `webgl2` while `caps webgpu yes`. That can be the Settings force-WebGL flag, or `createRenderer` retrying WebGL 2 after WebGPU init fails. Capability detection only checks `navigator.gpu`; it does not prove a working adapter.
7. ~32 FPS on this simple scene is a presentation and backend problem to measure after art replacement. The current scene is cheap; the frame rate is not explained by production asset cost.

## Mandatory production rules

These rules are now part of `AGENTS.md`.

1. No visible primitive-based characters.
2. No visible box-shaped player hands.
3. No primitive-based final weapon models.
4. No untextured production environments.
5. No silent fallback to placeholder assets.
6. Use actual game-ready 3D assets.
7. Use realistic architectural proportions.
8. Preserve existing movement, physics, weapons, combat, AI bots, and deathmatch functionality.

Primitive geometry remains acceptable for invisible physics colliders, debugging, and development maps.

Do not treat bevels, extra boxes, or procedural decorations as a visual reconstruction.

## What must stay intact

Keep these systems and their tests working while art changes:

- Source-like movement, crouch, jump, stairs, ramps
- Rapier collision and hitscan
- Weapon stats, ammo, recoil, spread, reload
- Health, armor, hitboxes, death, respawn
- Character animation state, LOD switching, hitbox sync
- Bot navigation, LOS, difficulty, tick budget
- Deathmatch countdown, scoring, scoreboard, results, restart

Collision can stay box- or hull-based if the visible mesh is a real environment asset. Hitboxes stay gameplay volumes, not the visible character mesh.

## Phase 8.3 status

Licensed production files now live under `assets/` and are listed in `assets/manifest.json`. The runtime loads the service pistol, Rocketbox operators, first-person arms, locomotion and combat clips, industrial props, architectural pieces, ambientCG textures, and the abandoned hopper sky panorama. Missing production files fail closed.

The table above is the pre-8.3 audit. Characters, hands, the pistol, map surface textures, dressing props, and the sky are no longer those placeholders. Map architecture is still the development blockout.

## Phase 8.6 status

Live bots now use the licensed Vesper and Aegis Rocketbox meshes. Vesper wears ACU, a helmet with goggles, a tactical vest, boots, and gloves. Aegis wears a black tactical uniform, red beret, vest, boots, and gloves. Both teams play idle, walk, run, strafe, crouch, jump, aim, shoot, reload, and death clips from `assets/animations/rocketbox-combat.glb`. Distant characters drop through two reduced LOD meshes and update animation less often. Hitboxes remain independent gameplay volumes. The unused box-placeholder files under `public/characters` were removed.

Mixamo clips were not downloaded because Mixamo requires Adobe login: https://www.mixamo.com/
Sketchfab downloads were blocked by HTTP 401 without an authenticated session: https://sketchfab.com/

## Reconstruction sequence

Do this only when a visual reconstruction is explicitly requested. Do not start it from this audit.

### 1. Separate production maps from development maps

- Production deathmatch list: Sirocco first, then later original competitive maps.
- Development list: Movement Range, Relay, Dev Yard, Test Yard.
- Default deathmatch map should be the best production map, currently Sirocco, not Dev Yard and never Movement Range.
- Keep development maps loadable for movement and collision tests.

### 2. Replace the environment pipeline

- Stop compiling production maps from boxes as the visible world.
- Author or license original game-ready environment kits: walls, floors, stairs, doors, trim, props, with UVs and LODs.
- Keep a separate collision mesh or simplified hulls for Rapier.
- Keep navmesh generation from collision, not from the render mesh.
- Use realistic meters: door height near 2.1–2.4 m, wall thickness, stair rise/run, cover heights that match player stance.
- Replace procedural 512 px noise textures with authored or properly licensed PBR sets, still original to Perimeter Breach.

### 3. Replace characters and hands

- Replace box operators with rigged, textured, game-ready character meshes.
- Keep the existing clip names and animation state machine if the new rig can retarget to them; otherwise update the catalog without changing gameplay timing.
- Replace `hands.glb` with skinned first-person arms that match the operator.
- LOD remains valid only if each LOD is a real mesh reduction, not a cruder box kit.

### 4. Replace weapons

- Replace `createPistolModel` runtime primitives with original game-ready weapon GLBs.
- Keep weapon JSON stats, slots, muzzle/eject markers, and the existing fire/reload state.
- Third-person weapons attach to the hand bone as they do now.

### 5. Replace lighting and sky

- Production maps need a sky, image-based or authored ambient, and readable sun/shadow direction.
- Solid-color backgrounds are development-only.
- Keep quality presets, but measure WebGPU vs WebGL 2 on the user's machine after the art swap.
- Surface renderer fallback in the HUD when WebGPU was available and WebGL 2 was chosen.

### 6. Replace the HUD chrome

- Keep the same data: health, armor, ammo, kill feed, match timer, scoreboard, countdown, results.
- Restyle as a tactical FPS HUD. Perf overlay stays optional and off for a production default.

### 7. Fail closed on missing production assets

- If a production GLB, texture, or material is missing, boot or map load must error.
- Do not draw a box, untextured brush, or runtime primitive in its place.
- Development maps may keep brush rendering, labeled as development.

## Acceptance bar

A reconstruction is not done until a production deathmatch on Sirocco, or a successor original map, shows:

- Textured architectural environment with readable scale
- Non-box operators in third person
- Non-box first-person hands and weapon
- Non-solid sky and directional lighting
- HUD that no longer reads as a debug overlay
- Movement, shooting, bots, and deathmatch still working
- No Counter-Strike or other commercial assets

## Out of scope until requested

- Phase 9 objective rounds
- Multiplayer
- Howler audio pass
- Visual work that only adds bevels or more boxes
