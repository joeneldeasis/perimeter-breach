# Perimeter Breach static frontend (production)
# Build: docker build --build-arg VITE_DEFAULT_COLYSEUS_URL=wss://game.example.com -f Dockerfile .

FROM node:22-bookworm-slim AS build
WORKDIR /app

ARG VITE_DEFAULT_COLYSEUS_URL=
ARG VITE_APP_BUILD_ID=local
ENV VITE_DEFAULT_COLYSEUS_URL=$VITE_DEFAULT_COLYSEUS_URL
ENV VITE_APP_BUILD_ID=$VITE_APP_BUILD_ID

COPY package.json package-lock.json ./
RUN npm ci

COPY . .
RUN npm run build

FROM nginx:1.27-alpine AS runtime
COPY deploy/nginx/frontend.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/dist /usr/share/nginx/html

HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz || exit 1

EXPOSE 80
CMD ["nginx", "-g", "daemon off;"]