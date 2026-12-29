# Production deployment (Phase 19)

Perimeter Breach splits **static frontend** (Vite build → Nginx, S3, or CloudFront) from the **authoritative game server** (Node.js + Colyseus). Only the game server holds secrets (`PERIMETER_BREACH_ADMIN_TOKEN`); the browser bundle uses public `VITE_*` variables at build time.

## Architecture

```mermaid
flowchart LR
  subgraph clients [Players]
    B[Browser]
  end
  subgraph static [Static hosting]
    CF[CloudFront / Nginx]
    S3[(S3 bucket)]
  end
  subgraph game_host [Game VPS / EC2]
    NGX[Nginx edge TLS]
    GS[perimeter-breach-game container]
  end
  B -->|HTTPS| CF
  CF --> S3
  B -->|WSS + lobby HTTPS| NGX
  NGX --> GS
```

| Component | Host | Ports | Notes |
| --- | --- | --- | --- |
| Frontend | S3 + CloudFront, or `web` container | 443 / 80 | CSP and long-cache headers on `/assets/` |
| Game server | EC2 / VPS `game` container | 2567 internal | `/health`, `/ready`, Colyseus WebSocket |
| Edge (optional) | Same host as game | 443 | `deploy/nginx/game-edge.conf` terminates TLS and proxies WSS |

## Prerequisites

- Linux VPS or AWS EC2 (Ubuntu 22.04+ recommended)
- Docker Engine 24+ and Docker Compose v2
- Domain names, e.g. `play.example.com` (static) and `game.example.com` (multiplayer)
- TLS certificates (Let’s Encrypt or ACM on a load balancer)

## Configuration

1. Copy templates:
   ```bash
   cp .env.example .env
   cp server/.env.example server/.env
   ```
2. Set **`VITE_DEFAULT_COLYSEUS_URL`** to the public WebSocket URL players will use, e.g. `wss://game.example.com`.
3. Set **`CORS_ORIGINS`** on the game server to your static origin(s), e.g. `https://play.example.com`.
4. Set **`PERIMETER_BREACH_ADMIN_TOKEN`** only in `server/.env` (never prefix with `VITE_`).

See `.env.example` and `server/.env.example` for all options.

## Docker (single machine — staging)

```bash
docker compose build
docker compose up -d
```

- Game: `ws://127.0.0.1:2567`
- Frontend: http://127.0.0.1:8080

Build the frontend image with the correct server URL:

```bash
docker build \
  --build-arg VITE_DEFAULT_COLYSEUS_URL=ws://127.0.0.1:2567 \
  -f Dockerfile -t perimeter-breach-web .
```

## Docker (production game edge)

On the game host:

```bash
# Place TLS files: deploy/certs/fullchain.pem, deploy/certs/privkey.pem
# Edit server_name in deploy/nginx/game-edge.conf
export CORS_ORIGINS=https://play.example.com
docker compose -f docker-compose.prod.yml up -d --build
```

Health checks:

- Liveness: `GET https://game.example.com/health`
- Readiness: `GET https://game.example.com/ready`

Graceful shutdown: `docker compose stop` sends SIGTERM; the server drains Colyseus rooms up to `SHUTDOWN_GRACE_MS` (default 15s).

## Static frontend on S3 + CloudFront

1. Build locally or in CI:
   ```bash
   export VITE_DEFAULT_COLYSEUS_URL=wss://game.example.com
   npm ci && npm run build
   ```
2. Upload `dist/`:
   ```bash
   ./scripts/sync-static-to-s3.sh my-bucket-name
   ```
3. CloudFront: origin = S3 bucket, default root object `index.html`, compress objects (gzip/brotli). Mirror cache rules from `deploy/nginx/frontend.conf` (long TTL for hashed `/assets/`, short TTL for `index.html`). See `deploy/cloudfront/README.md`.

**CSP:** If your game host differs from the static origin, ensure CloudFront **response headers policy** allows `connect-src` to your `wss://` game URL (the Nginx frontend config allows `connect-src 'self' https: wss:`).

## AWS EC2 (summary)

1. Launch an instance (e.g. `t3.small`) in a security group allowing **443** (and **80** for redirect) from the internet; **do not** expose 2567 publicly if using the Nginx edge.
2. Install Docker, clone the repo, configure `server/.env` and TLS certs.
3. `docker compose -f docker-compose.prod.yml up -d --build`
4. Point `game.example.com` A/AAAA record to the instance.
5. Host static files on S3/CloudFront as above; point `play.example.com` to CloudFront.

## HTTPS and secure WebSockets

- Players on `https://play...` require **`wss://`** to the game server.
- Nginx `game-edge.conf` upgrades WebSockets on `/` and forwards lobby routes under `/api/`.
- Set `BEHIND_PROXY=true` on the game server so IP limits and bans use `X-Forwarded-For`.

## Security controls

| Control | Where |
| --- | --- |
| CSP, frame deny | `deploy/nginx/frontend.conf` / CloudFront |
| HSTS | `deploy/nginx/game-edge.conf` |
| HTTP API rate limit | Nginx `limit_req` + server `HTTP_RATE_LIMIT_*` |
| CORS | `CORS_ORIGINS` on game server |
| No secrets in bundle | CI `npm run check:bundle-secrets` after `vite build` |

JavaScript obfuscation is **not** used as a security boundary (see `SECURITY.md`).

## CI/CD

GitHub Actions workflow `.github/workflows/ci.yml` runs on push/PR:

- `npm test`
- `npm run build`
- `server` typecheck
- Secret scan on production bundle

Extend the workflow with your registry deploy steps (ECR, GHCR) and `docker compose pull` on the VPS.

## Scaling

- **Static:** CloudFront scales automatically; invalidate `index.html` on deploy (`/*` not required for hashed assets).
- **Game:** One process handles multiple rooms; scale **horizontally** by running additional game instances behind a TCP/WebSocket load balancer **with sticky sessions** (same client → same instance). Colyseus room state is in-memory per process—plan shard-by-room or migrate to Redis presence for multi-node matchmaking later.
- **Database:** Not required for current lobby listing (in-memory matchMaker query).

## Rollback

1. **Frontend:** Re-deploy previous `dist/` from CI artifacts or S3 versioning; CloudFront invalidation on `index.html` only.
2. **Game server:** `docker compose pull` previous image tag (pin tags in compose, not `:latest`) and `docker compose up -d`; clients reconnect automatically.
3. **Config:** Keep previous `server/.env` revision; rollback env and restart.

## Installation (bare metal, no Docker)

Not recommended for production; use Docker. For development:

```bash
npm ci && npm run build
npm ci --prefix server
cp server/.env.example server/.env
npm run start --prefix server
npx vite preview --host 0.0.0.0 --port 8080
```

## Logging

Game server logs are **JSON lines** (`service: perimeter-breach-game-server`). Ship stdout to CloudWatch, Datadog, or journald on the VPS.

Structured security events remain in-memory (`/api/admin/security-log`); persist via log shipping in production.