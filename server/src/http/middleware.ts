import type { Express, NextFunction, Request, Response } from "express";
import { ClientRateLimiter } from "../lobby/rateLimit.js";
import { serverEnv } from "../config/env.js";

const globalApiLimiter = new ClientRateLimiter(
  serverEnv.httpRateLimitBurst,
  serverEnv.httpRateLimitPerIp / 60,
);

function clientKey(req: Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress ?? "unknown";
}

export function mountHttpMiddleware(app: Express): void {
  if (serverEnv.behindProxy) {
    app.set("trust proxy", 1);
  }

  app.use((_req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "interest-cohort=()");
    next();
  });

  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!origin || serverEnv.corsOrigins.length === 0) {
      next();
      return;
    }
    if (serverEnv.corsOrigins.includes(origin)) {
      res.setHeader("Access-Control-Allow-Origin", origin);
      res.setHeader("Vary", "Origin");
      res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
      res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    }
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  app.use((req, res, next) => {
    if (!req.path.startsWith("/api/")) {
      next();
      return;
    }
    if (!globalApiLimiter.allow(clientKey(req), 1)) {
      res.status(429).json({ error: "Rate limit exceeded." });
      return;
    }
    next();
  });
}