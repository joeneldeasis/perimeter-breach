# Development

## Current phase

**Phase 17 — Performance** adds brush mesh batching, AI spatial culling, optional pathfind worker, effect pooling, extended benchmark metrics, and the **Performance overlay** (Settings → Development). See `PERFORMANCE.md` and `npm run bench:compare`.

**Phase 20 — Quality assurance** consolidated automated checks (137 vitest tests, production build, bundle secret scan, server typecheck, Colyseus join smoke, movement/reconnect fixes). See **`QA_REPORT.md`** for verified vs unverified areas.

**Phase 19 — Production deployment** adds `Dockerfile`, `server/Dockerfile`, `docker-compose.yml`, Nginx configs under `deploy/nginx/`, `.env.example` templates, `/health` and `/ready`, JSON logging and graceful shutdown on the game server, GitHub Actions CI (`.github/workflows/ci.yml`), and `DEPLOYMENT.md` (VPS/EC2, S3/CloudFront static split). Frontend default game URL: `VITE_DEFAULT_COLYSEUS_URL` at build time only — no secrets in the Vite bundle.

**Phase 18 — Multiplayer security** adds strict client message schemas (`src/shared/net/messages.ts`), `ClientSecurityGate` (rate limits, replay rejection, movement/fire checks), per-IP connection limits, session expiry, structured security logging, admin ban/kick HTTP API (`PERIMETER_BREACH_ADMIN_TOKEN`), and per-client player snapshots that hide other players’ ammo. See `SECURITY.md`.

**Phase 16 — Multiplayer lobby** adds guest profiles (local storage), server browser (`GET /api/lobby/rooms`), invite codes, password/private/public rooms, pre-match lobby (ready, team, host config, kick/report), and HTTP report intake. Rooms start in `lobby` phase before countdown. Client UI: menu **Multiplayer** tabs and in-match `MatchLobbyOverlay`.

**Phase 15 — Immersive spatial audio** adds `SpatialAudioEngine`: HRTF panners, distance attenuation, occlusion filtering, indoor/outdoor ambience beds, surface-aware footsteps, weapon/reload/impact/tactical/UI/announcement buses, and autoplay unlock. Tune volumes under Settings → Audio. Sounds are procedural (see `public/audio/README.md`).

**Phase 14 — Graphics quality and visual polish** extends the production renderer: per-tier **Low / Medium / High / Ultra** presets (`GraphicsPresets.ts`) with render distance, baked AO intensity on materials, GTAO + SMAA + restrained bloom on Ultra, AgX tone mapping + exposure, and color grading. **Dynamic resolution** and **render distance** sliders live under Settings → Graphics. Combat feedback uses surface-aware impact decals, sparks, and dust (`WeaponEffects.ts`). Re-benchmark with `node scripts/run-benchmarks.mjs` after graphics changes; see `PERFORMANCE.md`.

**Phase 13 — Tactical equipment** is complete: configurable `public/equipment/tactical.json`, five grenade types, armor/defuse kit via round buys, physics projectiles with bounce, smoke particles (quality-capped), flash overlay with intensity settings, decoy gunfire audio, authoritative `tactical_throw` / `world_effects` / `tactical_projectiles` on deathmatch and competitive Colyseus rooms. Select with **4–8**, throw with **V**. Buy grenades in the round buy menu during freeze.

**Phase 12 — Competitive tactical mode** is complete: shared `CompetitiveRoundSim`, offline Sirocco rounds with bots, bomb carrier/drop/pickup, equipment buys, loss bonus, halftime swap, spectators. Authoritative **`competitive`** Colyseus room validates buys, plant/defuse, and round wins. Deathmatch multiplayer and shooting range unchanged. **Phase 9** covers the production game interface. **Phase 8.8** completed the visual overhaul (Phases 8.1–8.8). Deathmatch on Foundry remains the default offline casual mode; round play uses Sirocco sites.

Permanent visual quality standards for all later work are documented in `AGENTS.md` and summarized under [Visual quality standards](#visual-quality-standards) below.

See `PERFORMANCE.md` for benchmark results. The 60 FPS target is measured on hardware with a discrete or capable iGPU (Radeon 680M class). The Cloud Agent VM uses SwiftShader and is not a FPS reference.

Phase 8.6 replaced the remaining placeholder bot visuals with licensed Rocketbox operators. Vesper wears ACU, a helmet, and a tactical vest. Aegis wears a black tactical uniform and a red beret. Both teams use the shared combat animation library, hand-attached service pistols, stride-matched locomotion, character LODs, and distance-based mixer throttling. See `VISUAL_RECONSTRUCTION.md` and `assets/manifest.json`.

Phase 8.7 upgrades the Three.js renderer with linear/sRGB color management, HDR image-based lighting, AgX tone mapping, exposure, material AO and roughness maps, contact occlusion, SMAA, atmospheric fog, Foundry decals, and Low/Medium/High/Ultra presets. Low keeps the production textures and models and drops expensive shadows and post effects.

Phase 8.8 reviewed Foundry deathmatch as a playable tactical FPS. The performance overlay is off by default. Software rendering uses a smaller drawing buffer and texture budget, and a lost graphics device asks the player to restart the match. Acceptance shots, rejection checks, and the SwiftShader measurements are in `VISUAL_OVERHAUL.md`. Licenses are in `ASSET_LICENSES.md`.

## Visual quality standards

Established during Phases 8.1–8.8 and binding on every subsequent phase:

| Area | Requirement |
| --- | --- |
| Identity | Realistic tactical FPS; CS: Source minimum, CS:GO preferred; no Roblox/cartoon/block production art |
| Weapons | Game-ready 3D models only |
| Characters | Rigged humans with skeletal animation |
| Production maps | Textured PBR environments (Foundry deathmatch, Sirocco rounds) |
| Missing assets | Fail closed; report blockers — no silent primitive substitutes |
| Licensing | Keep `assets/manifest.json`, `ASSET_LICENSES.md`, `npm run characters` |
| Rendering | WebGPU + WebGL 2, Low–Ultra presets, AgX/PBR pipeline from Phase 8.7 |
| Performance | Target 60 FPS on Radeon 680M at an appropriate preset |
| Regression | `npm run typecheck`, `npm test`, `npm run build`; browser screenshots after major visual changes |
| Scope | Do not rebuild Phase 8 rendering, characters, Foundry, or deathmatch systems in later phases |

Phase 1 delivered the engine foundation and Relay range. Phase 2 hardens first-person movement and adds a dedicated Movement Range. Phase 3 adds the data-driven map pipeline and the Sirocco desert compound. Phase 4 adds a modular hitscan weapon framework and two original pistols. Phase 5 adds health, armor, hitboxes, death, and practice targets. Phase 6 adds the Vesper and Aegis character models and animation. Phase 7 adds offline AI opponents. Phase 8 adds offline free-for-all and team deathmatch. Phase 10 expands the weapon arsenal. Phase 11 adds authoritative online multiplayer (`server/`, `src/shared/net/`).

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

## Completed in Phase 6

- Original rigged Vesper and Aegis GLB operators
- Skeletal idle, walk, run, crouch, jump, hold, shoot, reload, and death clips
- Directional movement clips and animation blending
- Shared animation state machine
- Third-person weapon attachment
- First-person animated hands
- Hitboxes synchronized to crouch, jump, and death
- Shared team materials, animation reuse, and distance LOD

## Completed in Phase 7

- Navigation-mesh A* pathfinding for document maps and legacy ranges
- Modular bot behaviors: patrol, detection, targeting, combat movement, cover, reload, pursuit, retreat, team awareness, respawn, and stuck recovery
- Line-of-sight checks that cannot see through walls
- Reaction delays and configurable aim error; bots never have perfect aim
- Easy, Normal, Hard, and Expert difficulty
- Ten active bots in live sessions
- Round-robin thinking so expensive perception and pathing stay within a per-tick budget

## Completed in Phase 8.2

- Benchmark scenarios for empty, environment, player, five bots, and ten bots
- Shadow on/off and WebGPU versus WebGL 2 comparisons
- Renderer selection setting: Auto, WebGPU, or WebGL 2
- Auto refuses software WebGPU paths such as SwiftShader
- CPU frame, simulation, and render-submit timing on the performance overlay
- Recorded suite results in `PERFORMANCE.md` and `artifacts/benchmark-results.json`
- Navigation search budget, active-LOD mixer updates, and culling allocation cleanup

## Completed in Phase 8

- Free-for-all and team deathmatch
- Configurable map, bot count, bot difficulty, match duration, kill limit, and available weapons
- Match countdown, automatic respawn, and randomized valid spawn selection
- Bot population kept at the configured count
- Kill/death tracking, scoreboard, match results, and winner determination
- Restart match, pause menu, and return to main menu without refreshing the browser

## Completed in Phase 8.4

- Foundry, an original abandoned industrial warehouse for fast-paced deathmatch
- Foundry is the default deathmatch map
- Movement Range stays a development and physics testing map and is not offered in match setup
- Modular brick, steel, crate, shelf, pipe, duct, crane, and loading-yard assets with PBR surfaces
- Separate simplified collision, twelve spawns, and a navmesh that reaches the mezzanine
- Static instancing for repeated modular pieces

## Completed in Phase 8.6

- Realistic rigged Vesper and Aegis operators with distinct tactical clothing, boots, gloves, and face coverings or faces
- Shared skeletal clips for idle, walk, run, strafe, crouch, jump, aim, shoot, reload, and death
- Smooth clip blending, upper-body combat overlays, and stride matching so moving bots stay planted
- Service pistol attached to the right-hand bone, with built-in holstered pistols hidden
- Character LOD meshes and slower mixer updates for distant bots
- Gameplay hitboxes and AI kept independent of the visible character mesh
- Unused box-placeholder character files removed from `public/characters`

## Completed in Phase 8.7

- Linear lighting with sRGB color maps and sRGB output
- HDR image-based lighting from the abandoned hopper terminal HDRI, plus the matching sky panorama
- AgX tone mapping and an exposure control
- Foundry PBR surfaces with normal, roughness, metalness, and ambient-occlusion maps
- Directional sunlight, soft PCF shadows, contact occlusion on High and Ultra, and subtle exponential fog
- SMAA on High and Ultra, MSAA on Medium and High
- Dirt and stain decals on Foundry floors and walls
- Low, Medium, High, and Ultra graphics presets. Low keeps production textures and models.

## Completed in Phase 8.8

- Browser acceptance review on Foundry with ten bots
- Eight canonical screenshot scenarios plus gameplay recording (`VISUAL_OVERHAUL.md`)
- Rejection checks for block hands, primitive weapons, placeholder environments, and silent asset fallback
- Performance overlay off by default; software-renderer stability and texture budget guards

Multiplayer and the Howler mix are still inactive.

## Completed in Phase 9 (gameplay)

- Offline round game on Sirocco with Vesper attack vs Aegis defend bots
- Buy phase economy (`public/weapons/shop.json`) and loadout selection UI
- Original **Relay charge** plant/defuse objective on sites A and B
- Per-round timer, freeze time, no mid-round respawns, and first-to-N round wins
- Shared round rules under `src/shared/round` for future authoritative server reuse
- Deathmatch on Foundry preserved as a separate session type

## Completed in Phase 9 (interface)

- Tactical main menu: Play, Offline match, Multiplayer (lobby + online rooms), Settings, Controls, Credits
- Competitive HUD: vitals, ammo, weapon slot, crosshair, match timer, team score, kill feed, radar, damage direction, FPS and offline latency strip
- Tab scoreboard, pause menu, match results, and tabbed settings (graphics, audio, mouse, key bindings, gameplay)
- Settings persisted in `localStorage` (`perimeter-breach.settings.v1`, migrates from legacy `breachline.settings.v1`); HUD still driven by the 10 Hz engine snapshot (React does not run the sim loop)

## Completed in Phase 10

- Eight original weapons in `public/weapons/arsenal.json` (standard/heavy pistol, assault rifle, carbine, SMG, shotgun, sniper, melee)
- Extended `WeaponDefinition` / `WeaponSystem`: auto, burst, shotgun pellets, melee, ADS spread and FOV, movement speed penalties, per-weapon audio profiles, viewmodel animation profiles
- Weapon drop (**G**), pickup (**E** near racks), and slot-based inventory without rewriting the hitscan framework
- **Shooting range** session on Movement Range with lane targets and weapon racks (`public/weapons/shooting-range.json`)

## Completed in Phase 12

- Shared competitive round engine (`src/shared/round/sim.ts`, `competitive.ts`) used offline and on the server
- Configurable economy, round/freeze/plant/defuse/fuse timers, halves, and team-switch allowance on `RoundConfig`
- Bomb carrier assignment, drop on death, pickup, plant at sites, fuse countdown, defuse (defuse kit speeds defuse)
- Buy phase UI: weapons + armor/defuse kit; team selection and freeze-time team switch
- Spectator camera when eliminated mid-round (cycle teammates)
- Server `CompetitiveRoundRoom` (`joinOrCreate("competitive", ...)`) with `buy`, `switch_team`, and `input.interact`
- Defaults in `public/round/competitive-default.json`; shop still in `public/weapons/shop.json`

## Completed in Phase 11

- Separate Node.js Colyseus server (`server/`, default `ws://127.0.0.1:2567`) at **64 Hz** simulation
- Shared protocol in `src/shared/net/` (input frames, reconciliation, interpolation, pose history, wire snapshots)
- Clients send **inputs only**; server validates movement, ammunition, and hits (bounded lag compensation)
- Client prediction, server reconciliation, remote interpolation, ping from server time, reconnection token + `allowReconnection`
- Player poses on the `players` message; match metadata on Colyseus `GameState` schema
- Main menu **Multiplayer** lobby; URL/query params `net_latency`, `net_jitter`, `net_drop` for testing
- `npm run dev:mp` runs Vite + server; `node scripts/net-join-smoke.mjs` joins two clients
- Offline deathmatch, rounds, and shooting range unchanged

## Known issues

- Sirocco remains a textured architectural blockout for layout and sites; props dress the space but it is not Foundry-tier modular art.
- Movement Range remains a development and physics testing map. It is not offered as a deathmatch map.
- Relay and the Movement Range still use brush collision. Movement Range now receives photographed textures and production dressing.
- Foundry is the default deathmatch map. Its visible architecture is modular production assets, with separate simplified collision and a navmesh built from that collision.
- Dev Yard remains a textured development yard for collision and material checks.
- Sirocco is a playable architectural blockout compiled from boxes, dressed with production props, and not a final art pass.
- Round mode uses site markers in map data. Legacy docs may still call them bombsites; the in-game objective is the **Relay charge**.
- Vesper, Aegis, first-person arms, and the service pistol are licensed production GLBs under `assets/`.
- Bot locomotion uses Rocketbox walk, run, strafe, crouch, jump, and death clips. Aim, shoot, and reload come from retargeted Quaternius pistol clips.
- The runtime sky is the abandoned hopper terminal panorama. Image-based lighting uses the matching HDR map through PMREM, with the equirectangular HDR as a fallback if PMREM fails.
- High and Ultra post effects are skipped on software renderers so the Cloud Agent VM can still boot Foundry. Hardware presets keep those effects.
- Software renderers skip PMREM and keep direct lighting plus the sky panorama. Hardware presets build HDR image-based lighting with PMREM.
- Mixamo clips were not acquired because Mixamo requires Adobe login: https://www.mixamo.com/
- Sketchfab downloads were blocked by HTTP 401 without an authenticated session: https://sketchfab.com/
- The HUD includes a performance overlay. It is off by default and can be enabled in Settings.
- Capability detection can report WebGPU while the active backend is WebGL 2.
- Weapon and hit audio is synthesized in the browser. The later audio phase will replace it with a Howler mix.
- Quality and renderer backend changes apply on the next session start.
- Pointer lock requires a click; some browsers exit lock on Escape before the pause menu appears.
- Integrated GPUs should use Low quality if shadows hitch.
- Offline modes simulate movement and combat locally. Online multiplayer reconciles movement and applies server-authoritative vitals and kills.
- The first rendered frames can hitch while shaders compile.
- Default headless Chrome can capture a blank WebGPU canvas even when the simulation is running.

## Remaining phases

Visual overhaul Phases 8.1–8.8 are complete. Reconcile the original gameplay roadmap as follows:

| Phase | Status | Notes |
| --- | --- | --- |
| 1–7 | Done | Engine, movement, maps pipeline, weapons, combat, characters, AI |
| 8 | Done | Deathmatch, Foundry, rendering, characters, visual acceptance |
| 9 | Done | Production UI, round game, buy/loadout, Relay objective on Sirocco |
| **10** | **Done** | Eight weapon categories in `public/weapons/`, extended `WeaponSystem` (semi/auto/burst/shotgun pellets/melee/ADS/recoil/move penalties), drop-pickup inventory, Movement Range shooting lane |
| 11 | Planned | Authoritative multiplayer: Colyseus, prediction, interpolation, lag compensation |
| 12 | Planned | Audio and presentation: Howler mix, footsteps, per-weapon samples; **do not** regress Phase 8 PBR art |
| 13 | Planned | Content and performance: more production maps, settings polish, iGPU budgets |

Phase 11 no longer implies a separate “visual reconstruction” pass — presentation upgrades must respect `AGENTS.md`. `VISUAL_RECONSTRUCTION.md` is historical context for what shipped in Phase 8.

Weapon tuning workflow: **Main menu → Offline match → Shooting range** on Movement Range. Rack weapons spawn at the lane; press **E** to pick up, **G** to drop, **1/2/3** for slots, **Mouse 2** to aim down sights on scoped weapons.

Do not start Phase 11 automatically.

## Verification

After each phase:

```bash
npm run typecheck
npm test
npm run build
```

Then play a deathmatch: open match setup, start a short Foundry match, wait through the countdown, fight bots, hold Tab for the scoreboard, finish on the timer or kill limit, restart, and return to the menu without refreshing. Rebuild map collision assets with `npm run maps`. Verify production art with `npm run characters`.
