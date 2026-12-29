import type { CreateRoomOptions, JoinRoomOptions } from "./types";
import { MATCH_MAPS, type MatchConfig } from "../match/types";

const MAP_IDS: Set<string> = new Set(MATCH_MAPS.map((map) => map.id));

const NAME_RE = /^[a-zA-Z0-9 _\-'.]{2,20}$/;
const ROOM_RE = /^[a-zA-Z0-9\-_]{3,24}$/;
const PASSWORD_MAX = 32;

export function sanitizeDisplayName(value: unknown, fallback: string): string {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!raw || !NAME_RE.test(raw)) {
    return fallback;
  }
  return raw.slice(0, 20);
}

export function sanitizeGuestId(value: unknown): string | null {
  const raw = typeof value === "string" ? value.trim() : "";
  if (!/^[a-f0-9-]{16,64}$/i.test(raw)) {
    return null;
  }
  return raw.slice(0, 64);
}

export function sanitizeRoomName(value: unknown, fallback = "foundry-tdm"): string {
  const raw = typeof value === "string" ? value.trim().toLowerCase() : "";
  if (!raw || !ROOM_RE.test(raw)) {
    return fallback;
  }
  return raw;
}

export function sanitizePassword(value: unknown): string | undefined {
  const raw = typeof value === "string" ? value : "";
  if (!raw) {
    return undefined;
  }
  return raw.slice(0, PASSWORD_MAX);
}

export function sanitizeJoinOptions(input: Partial<JoinRoomOptions>, fallbackName: string): JoinRoomOptions {
  const guestId = sanitizeGuestId(input.guestId) ?? cryptoGuestId();
  return {
    displayName: sanitizeDisplayName(input.displayName, fallbackName),
    guestId,
    password: sanitizePassword(input.password),
    inviteCode: typeof input.inviteCode === "string" ? input.inviteCode.trim().toUpperCase().slice(0, 8) : undefined,
    preferredTeam:
      input.preferredTeam === "attack" || input.preferredTeam === "defend" ? input.preferredTeam : "any",
  };
}

export function sanitizeCreateOptions(
  input: Partial<CreateRoomOptions>,
  fallbackName: string,
): CreateRoomOptions {
  const join = sanitizeJoinOptions(input, fallbackName);
  const rawMapId = typeof input.mapId === "string" ? input.mapId : "";
  const mapId: MatchConfig["mapId"] = MAP_IDS.has(rawMapId) ? (rawMapId as MatchConfig["mapId"]) : "foundry";
  return {
    ...join,
    roomName: sanitizeRoomName(input.roomName),
    visibility: input.visibility === "private" ? "private" : "public",
    roomType: input.roomType === "competitive" ? "competitive" : "deathmatch",
    mapId,
    kind: input.kind === "ffa" ? "ffa" : "tdm",
    maxPlayers: clampInt(input.maxPlayers, 2, 16, 12),
    durationSeconds: clampInt(input.durationSeconds, 60, 900, 180),
    killLimit: clampInt(input.killLimit, 5, 100, 30),
    weaponIds: Array.isArray(input.weaponIds) ? input.weaponIds.map(String).slice(0, 8) : ["kestrel", "needle"],
  };
}

export function cryptoGuestId(): string {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `guest-${Date.now().toString(16)}-${Math.random().toString(16).slice(2)}`;
}

function clampInt(value: unknown, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, Math.floor(n)));
}