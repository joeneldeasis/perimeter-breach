function flag(name: string, defaultValue = false): boolean {
  const raw = process.env[name];
  if (raw === undefined) {
    return defaultValue;
  }
  return raw === "1" || raw.toLowerCase() === "true" || raw.toLowerCase() === "yes";
}

export const serverEnv = {
  port: Number(process.env.PORT ?? 2567),
  host: process.env.HOST ?? "0.0.0.0",
  behindProxy: flag("BEHIND_PROXY"),
  enableMonitor: flag("ENABLE_COLYSEUS_MONITOR", false),
  corsOrigins: (process.env.CORS_ORIGINS ?? "")
    .split(",")
    .map((origin) => origin.trim())
    .filter(Boolean),
  shutdownGraceMs: Number(process.env.SHUTDOWN_GRACE_MS ?? 15_000),
  httpRateLimitPerIp: Number(process.env.HTTP_RATE_LIMIT_PER_IP ?? 120),
  httpRateLimitBurst: Number(process.env.HTTP_RATE_LIMIT_BURST ?? 40),
};