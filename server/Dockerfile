# Perimeter Breach authoritative game server
# Build from repository root:
#   docker build -f server/Dockerfile .

FROM node:22-bookworm-slim AS runtime
WORKDIR /app

RUN apt-get update \
  && apt-get install -y --no-install-recommends wget ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production

COPY package.json package-lock.json ./
COPY server/package.json server/package-lock.json ./server/
RUN npm ci --omit=dev && npm ci --omit=dev --prefix server

COPY src ./src
COPY public ./public
COPY server ./server

WORKDIR /app/server

HEALTHCHECK --interval=30s --timeout=5s --start-period=20s --retries=3 \
  CMD wget -qO- http://127.0.0.1:2567/health || exit 1

EXPOSE 2567
CMD ["npx", "tsx", "src/index.ts"]