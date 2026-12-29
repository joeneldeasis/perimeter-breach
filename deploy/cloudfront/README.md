# CloudFront + S3 static hosting

1. Create a private S3 bucket and enable OAI/OAC for CloudFront.
2. Upload the Vite `dist/` output (`scripts/sync-static-to-s3.sh`).
3. Create a distribution:
   - **Default root object:** `index.html`
   - **Compress objects automatically:** enabled (Brotli/gzip)
   - **Error pages:** 403/404 → `/index.html` (200) for client-side routes if you add them later
4. **Cache behaviors:**
   - `/assets/*` — TTL 30 days, cache policy with `Cache-Control` from origin (set on sync)
   - `*.js`, `*.css`, `*.wasm` — TTL 7 days
   - `/index.html` — TTL 0–60s; invalidate on deploy
5. **Response headers policy** (mirror `deploy/nginx/frontend.conf`):
   - Content-Security-Policy (adjust `connect-src` if your `wss://` host is fixed)
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `Referrer-Policy: strict-origin-when-cross-origin`
6. **Alternate domain:** `play.example.com` with ACM certificate in `us-east-1` for CloudFront.

Build the client with the production game URL:

```bash
VITE_DEFAULT_COLYSEUS_URL=wss://game.example.com npm run build
```

Never upload `server/.env` or admin tokens to S3.