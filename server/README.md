# Breachline authoritative server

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