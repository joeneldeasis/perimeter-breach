import { Server } from "@colyseus/core";
import { WebSocketTransport } from "@colyseus/ws-transport";
import { monitor } from "@colyseus/monitor";
import { createServer } from "node:http";
import express from "express";
import { DeathmatchRoom } from "./rooms/DeathmatchRoom.js";
import { CompetitiveRoundRoom } from "./rooms/CompetitiveRoundRoom.js";
import { mountLobbyRoutes } from "./lobby/lobbyRoutes.js";
import { mountAdminRoutes } from "./security/adminRoutes.js";

const port = Number(process.env.PORT ?? 2567);
const app = express();
app.use(express.json({ limit: "16kb" }));

app.get("/health", (_req, res) => {
  res.json({ ok: true, tickRate: 64 });
});

const httpServer = createServer(app);
const gameServer = new Server({
  transport: new WebSocketTransport({ server: httpServer }),
});

gameServer.define("deathmatch", DeathmatchRoom).filterBy(["roomName"]);
gameServer.define("competitive", CompetitiveRoundRoom).filterBy(["roomName"]);

mountLobbyRoutes(app);
mountAdminRoutes(app);

app.use("/colyseus", monitor());
httpServer.listen(port, () => {
  console.log(`Breachline Colyseus server listening on ws://127.0.0.1:${port}`);
  console.log("Monitor: http://127.0.0.1:%s/colyseus", port);
});