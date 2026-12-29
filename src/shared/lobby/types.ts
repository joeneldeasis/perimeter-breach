import type { MatchKind } from "../match";

export type RoomVisibility = "public" | "private";
export type OnlineRoomType = "deathmatch" | "competitive";
export type LobbyTeamPreference = "attack" | "defend" | "any";

export interface GuestProfile {
  guestId: string;
  displayName: string;
  createdAtMs: number;
  /** Persistent gameplay settings snapshot (mirrors GameSettings subset). */
  settingsRevision: number;
}

export interface MatchHistoryEntry {
  id: string;
  finishedAtMs: number;
  roomName: string;
  mapId: string;
  mode: OnlineRoomType;
  kind: MatchKind;
  players: number;
  outcome: "win" | "loss" | "draw" | "left";
  pingMs: number;
}

export interface LobbyRoomListing {
  roomId: string;
  roomName: string;
  roomType: OnlineRoomType;
  mapId: string;
  kind: MatchKind;
  clients: number;
  maxClients: number;
  passwordProtected: boolean;
  visibility: RoomVisibility;
  pingMs: number | null;
}

export interface LobbyPlayerWire {
  sessionId: string;
  name: string;
  guestId: string;
  ready: boolean;
  team: LobbyTeamPreference;
  pingMs: number;
  host: boolean;
}

export interface LobbyConfigWire {
  mapId: string;
  kind: MatchKind;
  maxPlayers: number;
  visibility: RoomVisibility;
  passwordProtected: boolean;
  roomType: OnlineRoomType;
  durationSeconds: number;
  killLimit: number;
}

export interface LobbyWireState {
  phase: "lobby" | "countdown" | "live" | "ended";
  players: LobbyPlayerWire[];
  config: LobbyConfigWire;
  hostId: string;
  canStart: boolean;
  inviteCode: string | null;
}

export interface JoinRoomOptions {
  displayName: string;
  guestId: string;
  password?: string;
  inviteCode?: string;
  preferredTeam?: LobbyTeamPreference;
}

export interface CreateRoomOptions extends JoinRoomOptions {
  roomName: string;
  visibility: RoomVisibility;
  password?: string;
  roomType: OnlineRoomType;
  mapId: string;
  kind: MatchKind;
  maxPlayers: number;
  durationSeconds: number;
  killLimit: number;
  weaponIds: string[];
}