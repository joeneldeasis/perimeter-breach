# Perimeter Breach authoritative server

Node.js + Colyseus at **64 Hz**: **`deathmatch`** (FFA/TDM) and **`competitive`** (attack/defend rounds on Sirocco). Shared rules live in `../src/shared/round/sim.ts` for the competitive room. Clients send inputs and buy/switch messages only — never positions, damage, or round outcomes.

## Commands

```bash
npm install
npm run dev    # watch mode on ws://127.0.0.1:2567
npm run start  # single run
```

From the repo root:

```bash
npm run dev:server
```

Open the game → **Multiplayer** → set server URL to `ws://127.0.0.1:2567` → join the same room name from two browser tabs.

## Network simulation

Append query params (or use the lobby tuning fields):

- `net_latency` — extra input delay in ms
- `net_jitter` — random ± ms on each input
- `net_drop` — probability [0–1] to drop an input

## Monitor

http://127.0.0.1:2567/colyseus

## Lobby HTTP API

- `GET /api/lobby/rooms` — list **public** rooms for the in-game browser.
- `GET /api/lobby/invite/:code` — resolve invite codes for private rooms.
- `POST /api/lobby/report` — JSON `{ roomName, reporterGuestId, targetSessionId, reason }` (rate limited; logged server-side).

Rooms start in a **lobby** phase (`lobby:ready`, `lobby:team`, `lobby:config`, `lobby:start`, `lobby:kick`) before countdown.

## Security (Phase 18)

Wire parsers and policy limits live in `../src/shared/net/`. Room handlers use `ClientSecurityGate` for rate limiting, sequence replay rejection, movement and fire validation, and abuse strikes.

Set `PERIMETER_BREACH_ADMIN_TOKEN` to enable moderation HTTP routes:

- `GET /api/admin/security-log`
- `POST /api/admin/ban-ip` — JSON `{ "ip", "reason?" }`
- `POST /api/admin/kick` — JSON `{ "roomId", "sessionId" }`

See `../SECURITY.md` for the trust model and browser anti-cheat limitations.

## Production

- Docker: `docker build -f server/Dockerfile -t perimeter-breach-game ..` from repo root
- Env: `cp .env.example .env` in this folder (see `server/.env.example`)
- Health: `GET /health` (liveness), `GET /ready` (readiness)
- Logs: JSON lines on stdout (`LOG_LEVEL=debug` optional)
- Deploy guide: `../DEPLOYMENT.md`