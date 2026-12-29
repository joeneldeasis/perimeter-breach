import type { MatchConfig } from "../match";
import type { LobbyTeamPreference, OnlineRoomType, RoomVisibility } from "../lobby/types";

/** Authoritative simulation rate (must match shared/constants TICK_RATE). */
export const NET_TICK_RATE = 64;
export const NET_TICK_DT = 1 / NET_TICK_RATE;

/** Max rewind for lag-compensated hit tests (seconds). */
export const LAG_COMPENSATION_SECONDS = 0.2;

/** How long we keep pose history per player for lag compensation. */
export const POSE_HISTORY_SECONDS = 1.0;

/** Discard client inputs more than this many ticks ahead of the server. */
export const MAX_INPUT_LEAD_TICKS = 8;

/** Snap reconciliation when prediction error exceeds this distance (meters). */
export const RECONCILE_SNAP_DISTANCE = 1.25;

/** Soft reconciliation blend factor per tick. */
export const RECONCILE_BLEND = 0.35;

export const DEFAULT_COLYSEUS_URL =
  typeof location !== "undefined"
    ? `${location.protocol === "https:" ? "wss" : "ws"}://${location.hostname}:2567`
    : "ws://127.0.0.1:2567";

export interface OnlineMatchConfig extends MatchConfig {
  roomName: string;
  maxPlayers: number;
  roomType: OnlineRoomType;
  visibility: RoomVisibility;
  password?: string;
  displayName: string;
  guestId: string;
  preferredTeam: LobbyTeamPreference;
  /** When true, uses `create` instead of `joinOrCreate` for the room name slot. */
  createRoom: boolean;
}

export const DEFAULT_ONLINE_MATCH: OnlineMatchConfig = {
  roomName: "foundry-tdm",
  maxPlayers: 16,
  roomType: "deathmatch",
  visibility: "public",
  displayName: "Operator",
  guestId: "",
  preferredTeam: "any",
  createRoom: false,
  mapId: "relay",
  kind: "tdm",
  botCount: 0,
  botDifficulty: "normal",
  durationSeconds: 180,
  killLimit: 30,
  weaponIds: ["kestrel", "needle"],
};