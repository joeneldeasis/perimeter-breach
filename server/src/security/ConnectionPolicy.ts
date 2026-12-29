import { MAX_CONNECTIONS_PER_IP, MAX_ROOMS_PER_IP } from "../../../src/shared/net/securityPolicy.js";
import { logSecurity } from "./SecurityLog.js";

const byIp = new Map<string, { connections: number; rooms: Set<string> }>();
const bans = new Map<string, number>();

export function clientIp(
  req?: { headers: Record<string, unknown>; socket: { remoteAddress?: string } },
): string {
  if (!req) {
    return "unknown";
  }
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.length > 0) {
    return forwarded.split(",")[0].trim();
  }
  return req.socket.remoteAddress ?? "unknown";
}

export function isBanned(ip: string): boolean {
  const until = bans.get(ip);
  if (!until) {
    return false;
  }
  if (until < Date.now()) {
    bans.delete(ip);
    return false;
  }
  return true;
}

export function banIp(ip: string, durationMs: number): void {
  bans.set(ip, Date.now() + durationMs);
  logSecurity({ kind: "admin_action", ip, detail: `ban ${durationMs}ms` });
}

export function admitConnection(ip: string, roomId: string): boolean {
  if (isBanned(ip)) {
    logSecurity({ kind: "connection_denied", ip, detail: "banned" });
    return false;
  }
  const entry = byIp.get(ip) ?? { connections: 0, rooms: new Set() };
  if (entry.connections >= MAX_CONNECTIONS_PER_IP) {
    logSecurity({ kind: "connection_denied", ip, detail: "max connections" });
    return false;
  }
  if (!entry.rooms.has(roomId) && entry.rooms.size >= MAX_ROOMS_PER_IP) {
    logSecurity({ kind: "connection_denied", ip, detail: "max rooms" });
    return false;
  }
  entry.connections += 1;
  entry.rooms.add(roomId);
  byIp.set(ip, entry);
  return true;
}

export function releaseConnection(ip: string, roomId: string): void {
  const entry = byIp.get(ip);
  if (!entry) {
    return;
  }
  entry.connections = Math.max(0, entry.connections - 1);
  entry.rooms.delete(roomId);
  if (entry.connections === 0) {
    byIp.delete(ip);
  }
}