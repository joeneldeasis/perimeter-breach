# Breachline

Breachline is an original browser-based tactical first-person shooter. The long-term target is Counter-Strike-like round play: precise movement, readable maps, authoritative multiplayer, and responsive gunplay. This repository currently contains **Phase 2: Tactical FPS Player Controller**.

No Counter-Strike or other commercial game assets are used. Maps, UI, and code in this repo are original.

## Current playable slice

- Main menu, settings, pause, and HUD
- WebGPU renderer with automatic WebGL 2 fallback
- Rapier physics world and kinematic character controller
- Source-like ground/air movement, walking, crouching, and jumping
- Original Relay blockout map
- Movement Range with stairs, ramps, corridors, and obstacles
- Optional head bobbing and footstep event hooks
- Modular engine systems for scene, input, physics, assets, audio unlock, and configuration
- Graphics capability detection and boot error handling
- glTF/GLB loader ready for later art phases

Weapons, damage, rounds, Colyseus multiplayer, bots, and sound playback are **not** in this phase.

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

## Controls

| Action | Input |
| --- | --- |
| Move | WASD |
| Look | Mouse (click the view to capture) |
| Jump | Space |
| Walk | Shift |
| Crouch | Ctrl or C |
| Pause | Esc |

## Documentation

- [ARCHITECTURE.md](ARCHITECTURE.md) — modules, simulation, and rendering
- [DEVELOPMENT.md](DEVELOPMENT.md) — completed work, known issues, remaining phases
- [AGENTS.md](AGENTS.md) — rules for future development sessions
