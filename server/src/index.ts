import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { monitor } from "@colyseus/monitor";
import { createServer, type Server as HttpServer } from "node:http";
import express from "express";
import { DeathmatchRoom } from "./rooms/DeathmatchRoom.js";
import { CompetitiveRoundRoom } from "./rooms/CompetitiveRoundRoom.js";
import { mountLobbyRoutes } from "./lobby/lobbyRoutes.js";
import { mountAdminRoutes } from "./security/adminRoutes.js";
import { serverEnv } from "./config/env.js";
import { mountHttpMiddleware } from "./http/middleware.js";
import { logger } from "./observability/logger.js";

const app = express();
app.use(express.json({ limit: "16kb" }));
mountHttpMiddleware(app);

let acceptingConnections = false;

app.get("/health", (_req, res) => {
  res.json({ ok: true, tickRate: 64, uptimeSec: Math.floor(process.uptime()) });
});

app.get("/ready", (_req, res) => {
  if (!acceptingConnections) {
    res.status(503).json({ ready: false });
    return;
  }
  res.json({ ready: true, tickRate: 64 });
});

const httpServer = createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define("deathmatch", DeathmatchRoom).filterBy(["roomName"]);
gameServer.define("competitive", CompetitiveRoundRoom).filterBy(["roomName"]);

mountLobbyRoutes(app);
mountAdminRoutes(app);

if (serverEnv.enableMonitor) {
  app.use("/colyseus", monitor());
  logger.warn("Colyseus monitor enabled — protect this route in production.");
}

let shuttingDown = false;

async function gracefulShutdown(signal: string): Promise<void> {
  if (shuttingDown) {
    return;
  }
  shuttingDown = true;
  acceptingConnections = false;
  logger.info("Graceful shutdown started", { signal });
  const forceTimer = setTimeout(() => {
    logger.error("Shutdown grace exceeded — exiting", { graceMs: serverEnv.shutdownGraceMs });
    process.exit(1);
  }, serverEnv.shutdownGraceMs);
  forceTimer.unref();
  try {
    await gameServer.gracefullyShutdown(false);
    await closeHttp(httpServer);
    logger.info("Graceful shutdown complete", { signal });
    clearTimeout(forceTimer);
    process.exit(0);
  } catch (error) {
    logger.error("Shutdown error", { signal, error: String(error) });
    clearTimeout(forceTimer);
    process.exit(1);
  }
}

function closeHttp(server: HttpServer): Promise<void> {
  return new Promise((resolve, reject) => {
    server.close((error) => {
      if (error) {
        reject(error);
        return;
      }
      resolve();
    });
  });
}

process.on("SIGTERM", () => void gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => void gracefulShutdown("SIGINT"));

httpServer.listen(serverEnv.port, serverEnv.host, () => {
  acceptingConnections = true;
  logger.info("Game server listening", {
    host: serverEnv.host,
    port: serverEnv.port,
    behindProxy: serverEnv.behindProxy,
    corsOrigins: serverEnv.corsOrigins.length,
  });
});