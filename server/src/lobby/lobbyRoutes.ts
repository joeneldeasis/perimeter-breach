import type { Express, Request, Response } from "express";
import { matchMaker } from "@colyseus/core";
import { sanitizeGuestId, sanitizeRoomName } from "../../../src/shared/lobby/validation.js";
import type { LobbyRoomListing } from "../../../src/shared/lobby/types.js";
import { resolveInvite } from "./inviteRegistry.js";
import { allowReport } from "./rateLimit.js";
import { recordPlayerReport } from "./reports.js";
import { ClientRateLimiter } from "./rateLimit.js";

const listLimiter = new ClientRateLimiter(20, 8);

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress ?? "unknown";
}

function gate(limiter: ClientRateLimiter, req: Request, res: Response): boolean {
  if (!limiter.allow(clientKey(req), 1)) {
    res.status(429).json({ error: "Rate limit exceeded." });
    return false;
  }
  return true;
}

export function mountLobbyRoutes(app: Express): void {
  app.get("/api/lobby/rooms", async (req, res) => {
    if (!gate(listLimiter, req, res)) {
      return;
    }
    try {
      const caches = await matchMaker.query({});
      const rooms: LobbyRoomListing[] = [];
      for (const cache of caches) {
        const meta = (cache.metadata ?? {}) as Record<string, unknown>;
        const visibility = meta.visibility === "private" ? "private" : "public";
        if (visibility !== "public") {
          continue;
        }
        const roomType =
          meta.roomType === "competitive" || cache.name === "competitive" ? "competitive" : "deathmatch";
        rooms.push({
          roomId: cache.roomId,
          roomName: String(meta.roomName ?? cache.roomId),
          roomType,
          mapId: String(meta.mapId ?? "relay"),
          kind: meta.kind === "ffa" ? "ffa" : "tdm",
          clients: cache.clients,
          maxClients: cache.maxClients,
          passwordProtected: Boolean(meta.passwordProtected),
          visibility: "public",
          pingMs: null,
        });
      }
      res.json({ rooms });
    } catch (error) {
      console.error("[lobby:rooms]", error);
      res.status(500).json({ error: "Unable to list rooms." });
    }
  });

  app.get("/api/lobby/invite/:code", (req, res) => {
    if (!gate(listLimiter, req, res)) {
      return;
    }
    const code = String(req.params.code ?? "").trim();
    const entry = resolveInvite(code);
    if (!entry) {
      res.status(404).json({ error: "Invite expired." });
      return;
    }
    res.json({ roomName: entry.roomName, roomType: entry.roomType });
  });

  app.post("/api/lobby/report", (req, res) => {
    const body = req.body as Record<string, unknown>;
    const reporterGuestId = sanitizeGuestId(body.reporterGuestId);
    if (!reporterGuestId || !allowReport(reporterGuestId)) {
      res.status(429).json({ error: "Report limit exceeded." });
      return;
    }
    const roomName = sanitizeRoomName(body.roomName, "");
    const targetSessionId = typeof body.targetSessionId === "string" ? body.targetSessionId.slice(0, 64) : "";
    const reason = typeof body.reason === "string" ? body.reason.trim().slice(0, 280) : "";
    if (!roomName || !targetSessionId || reason.length < 3) {
      res.status(400).json({ error: "Invalid report payload." });
      return;
    }
    recordPlayerReport({
      reportedAtMs: Date.now(),
      roomName,
      reporterGuestId,
      targetSessionId,
      reason,
    });
    res.json({ ok: true });
  });
}