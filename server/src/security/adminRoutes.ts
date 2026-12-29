import type { Express } from "express";
import { matchMaker } from "@colyseus/core";
import { banIp } from "./ConnectionPolicy.js";
import { logSecurity, recentSecurityEvents } from "./SecurityLog.js";

function authorized(req: { headers: Record<string, unknown> }): boolean {
  const secret =
    process.env.PERIMETER_BREACH_ADMIN_TOKEN ?? process.env.BREACHLINE_ADMIN_TOKEN;
  if (!secret) {
    return false;
  }
  const header = req.headers.authorization;
  if (typeof header !== "string" || !header.startsWith("Bearer ")) {
    return false;
  }
  return header.slice(7) === secret;
}

export function mountAdminRoutes(app: Express): void {
  app.get("/api/admin/security-log", (req, res) => {
    if (!authorized(req)) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }
    res.json({ events: recentSecurityEvents(100) });
  });

  app.post("/api/admin/ban-ip", (req, res) => {
    if (!authorized(req)) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }
    const ip = typeof req.body?.ip === "string" ? req.body.ip.trim() : "";
    const minutes = Number(req.body?.minutes) || 60;
    if (!ip) {
      res.status(400).json({ error: "Missing ip." });
      return;
    }
    banIp(ip, minutes * 60 * 1000);
    res.json({ ok: true });
  });

  app.post("/api/admin/kick", async (req, res) => {
    if (!authorized(req)) {
      res.status(401).json({ error: "Unauthorized." });
      return;
    }
    const roomId = typeof req.body?.roomId === "string" ? req.body.roomId : "";
    const sessionId = typeof req.body?.sessionId === "string" ? req.body.sessionId : "";
    if (!roomId || !sessionId) {
      res.status(400).json({ error: "roomId and sessionId required." });
      return;
    }
    try {
      const rooms = await matchMaker.query({ roomId });
      const room = rooms[0];
      if (!room) {
        res.status(404).json({ error: "Room not found." });
        return;
      }
      await matchMaker.remoteRoomCall(room.roomId, "adminKick", [sessionId]);
      logSecurity({ kind: "admin_action", sessionId, detail: `kick room=${roomId}` });
      res.json({ ok: true });
    } catch (error) {
      res.status(500).json({ error: String(error) });
    }
  });
}