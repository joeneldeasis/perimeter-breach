# Multiplayer security (Phase 18)

Perimeter Breach multiplayer is designed for **server authority**: clients send **inputs and intent only**. Health, position, ammunition, damage, scores, and economy outcomes are computed on the Colyseus server.

## Client → server messages (audited)

| Message | Client may send | Server validates |
| --- | --- | --- |
| `input` | Movement/look/fire/reload intent | `parseInputEnvelope`, rate limit, seq replay window, queue cap |
| `tactical_throw` | Grenade type + aim vector | Schema, owner = session id, rate limit; inventory on server |
| `buy` | Weapon/equipment id (competitive) | Schema, rate limit; `simPurchase*` checks money |
| `switch_team` | Empty payload | Schema; server enforces allowance |
| Lobby `lobby:*` | Ready/team/config (Phase 16) | Host/rate rules in `RoomLobbyHost` |

Clients **cannot** send health, armor, position, speed, ammo counts, damage, or score changes. Those fields exist only on server snapshots.

## Server controls

- **Strict schemas** — `src/shared/net/messages.ts`
- **Input rate limiting & replay protection** — `ClientSecurityGate` (token bucket + monotonic `seq`)
- **Movement anomaly detection** — speed / teleport checks after simulation step
- **Fire-rate validation** — shot events capped from weapon `fireRateRpm`
- **Ammunition** — `ServerWeaponAuthority` / `WeaponSystem` on server only
- **Session expiration** — idle (12 min) and max session (3 h)
- **Connection limits** — per-IP connections and room joins
- **IP bans** — admin API (`PERIMETER_BREACH_ADMIN_TOKEN`)
- **Structured security log** — JSON lines via `SecurityLog.ts`; `GET /api/admin/security-log`
- **Moderation** — `POST /api/admin/kick`, lobby host kick, report endpoint (Phase 16)

## State disclosure

- Player snapshots are sent **per client** with `exposePlayerList`: other players’ **magazine/reserve** are hidden (`-1` sentinel).
- Competitive **round HUD** is sent per client with only that client’s `hudByPlayer` entry (money/loadout not broadcast to enemies).

## Administrative API

Set `PERIMETER_BREACH_ADMIN_TOKEN` on the server process.

```bash
curl -H "Authorization: Bearer $PERIMETER_BREACH_ADMIN_TOKEN" \
  http://127.0.0.1:2567/api/admin/security-log

curl -X POST -H "Authorization: Bearer $PERIMETER_BREACH_ADMIN_TOKEN" \
  -H "content-type: application/json" \
  -d '{"roomId":"...","sessionId":"..."}' \
  http://127.0.0.1:2567/api/admin/kick
```

## Browser anti-cheat limitations

This game runs in the user’s browser. **JavaScript obfuscation is not a security boundary.** A modified client can:

- Automate inputs, aim assistance, or wallhacks using memory read of rendered state
- Ignore UI and send crafted WebSocket payloads (mitigated by server schemas and authority, not eliminated)
- Use external overlays unaffected by server code

What server authority **does** provide: fair hit resolution, ammo and fire cadence, economy, match scores, and resistance to trivial wire edits (god mode, infinite ammo messages, score spoofing).

What it **does not** provide: kernel-level anti-cheat, driver attestation, or guaranteed detection of subtle aimbots. High-stakes competitive play should assume client-side tooling is possible and prioritize server validation, logging, and human review.

## Tests

```bash
npm test -- tests/security-messages.test.ts tests/security-gate.test.ts
```