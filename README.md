# Perimeter Breach

Perimeter Breach is an original browser-based tactical first-person shooter. The long-term target is Counter-Strike-like round play: precise movement, readable maps, authoritative multiplayer, and responsive gunplay. The repo includes offline and online modes through **Phase 20** (see [AGENTS.md](AGENTS.md), [DEVELOPMENT.md](DEVELOPMENT.md), [QA_REPORT.md](QA_REPORT.md)). Visual and performance notes: [VISUAL_RECONSTRUCTION.md](VISUAL_RECONSTRUCTION.md), [PERFORMANCE.md](PERFORMANCE.md). Production hosting: [DEPLOYMENT.md](DEPLOYMENT.md).

No Counter-Strike or other commercial game assets are used. Production models, textures, and the HDRI are licensed third-party assets listed in `assets/manifest.json`. Gameplay code, maps, UI, and weapon definitions remain original.

## Current playable slice

- Main menu, settings, pause, and HUD
- WebGPU renderer with automatic WebGL 2 fallback
- Rapier physics world and kinematic character controller
- Source-like ground/air movement, walking, crouching, and jumping
- Original Relay blockout map
- Movement Range with stairs, ramps, corridors, and obstacles
- Sirocco, an original desert competitive map loaded from glTF/GLB
- Foundry, the default deathmatch map: an abandoned industrial warehouse assembled from modular production assets
- Dev Yard, a lightweight textured map for collision and material checks
- Data-driven map files, static colliders, spawns, bombsites, and a generated navigation mesh
- Production rendering: linear/sRGB color management, HDR image-based lighting, AgX tone mapping, exposure, PBR maps, ambient occlusion, soft shadows, atmospheric fog, and Low/Medium/High/Ultra presets
- First-person Kestrel heavy pistol and Needle sidearm, using the production service pistol model and licensed weapon definitions
- Hitscan shooting, recoil, spread, reload, weapon switching, muzzle flash, shell ejection, and impact marks
- Health, armor, hitboxes, damage falloff, death, respawn, spawn protection, hit confirmation, and a kill feed
- Rigged Vesper and Aegis operators from the Microsoft Rocketbox library, with distinct tactical kits, locomotion and combat clips, character LODs, plus first-person tactical arms
- Ten AI operators with navmesh pathing, patrol, cover, pursuit, retreat, and imperfect combat
- Easy, Normal, Hard, and Expert bot difficulty
- Offline free-for-all and team deathmatch with countdown, scoreboard, kill/time limits, results, and restart
- Optional head bobbing and footstep event hooks
- Modular engine systems for scene, input, physics, assets, audio, combat, characters, AI, and configuration
- Graphics capability detection and boot error handling

Competitive attack/defend rounds, Colyseus multiplayer (deathmatch + competitive), spatial audio, and production deployment packaging are included. Run `npm run qa` for the automated quality gate; see [QA_REPORT.md](QA_REPORT.md) for what is verified vs not.

## Requirements

- Node.js 22+
- A browser with WebGL 2. WebGPU is used when available.

## Setup

```bash
npm install
npm run dev
```

Open `http://127.0.0.1:5173`.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite dev server |
| `npm run typecheck` | TypeScript check |
| `npm test` | Run unit tests |
| `npm run build` | Typecheck and production build |
| `npm run preview` | Preview the production build |
| `npm run qa` | Tests, typecheck, production build, bundle secret scan, server typecheck |
| `npm run test:net-smoke` | Join two Colyseus clients (server must be running) |
| `npm run dev:mp` | Vite + authoritative server |
| `npm run characters` | Verify production character, weapon, and environment assets |

## Controls

| Action | Input |
| --- | --- |
| Move | WASD |
| Look | Mouse (click the view to capture) |
| Jump | Space |
| Walk | Shift |
| Crouch | Ctrl or C |
| Fire | Mouse 1 |
| Reload | R |
| Weapons | 1 and 2 |
| Scoreboard | Hold Tab |
| Debug hitboxes | F3 or Settings → Development mode |
| Pause | Esc |

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — modules, simulation, and rendering
- [DEVELOPMENT.md](DEVELOPMENT.md) — completed work, known issues, remaining phases
- [VISUAL_RECONSTRUCTION.md](VISUAL_RECONSTRUCTION.md) — visual audit, production rules, and reconstruction plan
- [PERFORMANCE.md](PERFORMANCE.md) — benchmark method and recorded results
- [SECURITY.md](SECURITY.md) — multiplayer trust model and limits
- [DEPLOYMENT.md](DEPLOYMENT.md) — Docker, Nginx, S3/CloudFront, CI
- [QA_REPORT.md](QA_REPORT.md) — Phase 20 audit, test matrix, limitations
- [AGENTS.md](AGENTS.md) — rules for future development sessions
