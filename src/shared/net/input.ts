import type { Vec3 } from "../math";

export interface PlayerInputFrame {
  seq: number;
  /** Monotonic client time (ms) used for latency and lag compensation estimates. */
  clientTimeMs: number;
  forward: number;
  strafe: number;
  jump: boolean;
  crouch: boolean;
  walk: boolean;
  yaw: number;
  pitch: number;
  firePressed: boolean;
  fireHeld: boolean;
  reloadPressed: boolean;
  aimHeld: boolean;
  slot: number | null;
  interact: boolean;
}

export interface PlayerInputMessage {
  type: "input";
  frame: PlayerInputFrame;
}

export interface CreateRoomMessage {
  type: "create_room";
  roomName: string;
  config: {
    mapId: string;
    kind: "ffa" | "tdm";
    durationSeconds: number;
    killLimit: number;
    weaponIds: string[];
    maxPlayers: number;
  };
}

export interface JoinRoomMessage {
  type: "join_room";
  roomName: string;
}

export type ClientMessage = PlayerInputMessage | CreateRoomMessage | JoinRoomMessage;

export function sanitizeInputFrame(raw: Partial<PlayerInputFrame>): PlayerInputFrame | null {
  if (typeof raw.seq !== "number" || !Number.isFinite(raw.seq)) {
    return null;
  }
  return {
    seq: Math.floor(raw.seq),
    clientTimeMs: Number(raw.clientTimeMs) || 0,
    forward: clampAxis(raw.forward),
    strafe: clampAxis(raw.strafe),
    jump: Boolean(raw.jump),
    crouch: Boolean(raw.crouch),
    walk: Boolean(raw.walk),
    yaw: Number(raw.yaw) || 0,
    pitch: Number(raw.pitch) || 0,
    firePressed: Boolean(raw.firePressed),
    fireHeld: Boolean(raw.fireHeld),
    reloadPressed: Boolean(raw.reloadPressed),
    aimHeld: Boolean(raw.aimHeld),
    slot: raw.slot === null || raw.slot === undefined ? null : Math.floor(Number(raw.slot)),
    interact: Boolean(raw.interact),
  };
}

function clampAxis(value: unknown): number {
  const n = Number(value) || 0;
  return Math.max(-1, Math.min(1, n));
}

export function moveIntentFromFrame(frame: PlayerInputFrame): {
  forward: number;
  strafe: number;
  jump: boolean;
  crouch: boolean;
  walk: boolean;
} {
  return {
    forward: frame.forward,
    strafe: frame.strafe,
    jump: frame.jump,
    crouch: frame.crouch,
    walk: frame.walk,
  };
}

export interface RoundBuyMessage {
  weaponId?: string;
  equipmentId?: "armor" | "defuse_kit";
}

export interface RoundTeamSwitchMessage {
  type: "switch_team";
}

export function distance3(a: Vec3, b: Vec3): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}