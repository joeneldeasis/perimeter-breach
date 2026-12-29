import type { EquipmentId } from "../round/competitive";
import type { GrenadeEquipmentId } from "../equipment/types";
import { sanitizeInputFrame, type PlayerInputFrame } from "./input";
import { INPUT_SEQ_MAX_LEAD, PITCH_LIMIT_RAD } from "./securityPolicy";

export type ClientMessageType = "input" | "tactical_throw" | "buy" | "switch_team";

export interface ParsedInputEnvelope {
  kind: "input";
  frame: PlayerInputFrame;
  clientTimeMs: number;
}

export interface ParsedTacticalThrow {
  kind: "tactical_throw";
  type: GrenadeEquipmentId;
  origin: { x: number; y: number; z: number };
  direction: { x: number; y: number; z: number };
  seq: number;
}

export interface ParsedBuyMessage {
  kind: "buy";
  weaponId?: string;
  equipmentId?: EquipmentId;
}

export interface ParsedSwitchTeam {
  kind: "switch_team";
}

export type ParsedClientMessage =
  | ParsedInputEnvelope
  | ParsedTacticalThrow
  | ParsedBuyMessage
  | ParsedSwitchTeam
  | null;

export function parseInputEnvelope(payload: unknown): ParsedInputEnvelope | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const body = payload as Record<string, unknown>;
  if (body.frame === undefined || body.frame === null) {
    return null;
  }
  const frame = sanitizeInputFrame(body.frame as Partial<PlayerInputFrame>);
  if (!frame) {
    return null;
  }
  const pitch = Number(frame.pitch);
  if (!Number.isFinite(pitch) || Math.abs(pitch) > PITCH_LIMIT_RAD) {
    return null;
  }
  if (!Number.isFinite(frame.yaw)) {
    return null;
  }
  if (frame.slot !== null && (frame.slot < 0 || frame.slot > 8)) {
    return null;
  }
  const clientTimeMs =
    typeof body.clientTimeMs === "number" && Number.isFinite(body.clientTimeMs)
      ? Math.floor(body.clientTimeMs)
      : frame.clientTimeMs;
  return { kind: "input", frame, clientTimeMs };
}

export function validateInputLead(frame: PlayerInputFrame, lastProcessedSeq: number): boolean {
  const rewind = lastProcessedSeq - frame.seq;
  if (rewind > INPUT_SEQ_MAX_LEAD + 32) {
    return false;
  }
  const lead = frame.seq - lastProcessedSeq;
  return lead <= INPUT_SEQ_MAX_LEAD + 32;
}

export function parseTacticalThrowMessage(
  payload: unknown,
  ownerSessionId: string,
): ParsedTacticalThrow | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const body = payload as Record<string, unknown>;
  if (typeof body.ownerId === "string" && body.ownerId !== ownerSessionId) {
    return null;
  }
  const type = body.type;
  if (
    type !== "frag" &&
    type !== "flash" &&
    type !== "smoke" &&
    type !== "decoy" &&
    type !== "incendiary"
  ) {
    return null;
  }
  const origin = vec3(body.origin);
  const direction = vec3(body.direction);
  if (!origin || !direction) {
    return null;
  }
  const seq = typeof body.seq === "number" && Number.isFinite(body.seq) ? Math.floor(body.seq) : 0;
  const len = Math.hypot(direction.x, direction.y, direction.z);
  if (len < 0.01 || len > 2) {
    return null;
  }
  return {
    kind: "tactical_throw",
    type,
    origin,
    direction: { x: direction.x / len, y: direction.y / len, z: direction.z / len },
    seq,
  };
}

export function parseBuyMessage(payload: unknown): ParsedBuyMessage | null {
  if (!payload || typeof payload !== "object") {
    return null;
  }
  const body = payload as Record<string, unknown>;
  const weaponId = typeof body.weaponId === "string" ? body.weaponId.slice(0, 32) : undefined;
  const equipmentId =
    body.equipmentId === "armor" || body.equipmentId === "defuse_kit" ? body.equipmentId : undefined;
  if (!weaponId && !equipmentId) {
    return null;
  }
  return { kind: "buy", weaponId, equipmentId };
}

export function parseSwitchTeamMessage(payload: unknown): ParsedSwitchTeam | null {
  if (payload === undefined || payload === null || payload === "") {
    return { kind: "switch_team" };
  }
  if (typeof payload === "object" && Object.keys(payload as object).length === 0) {
    return { kind: "switch_team" };
  }
  return null;
}

function vec3(value: unknown): { x: number; y: number; z: number } | null {
  if (!value || typeof value !== "object") {
    return null;
  }
  const v = value as Record<string, unknown>;
  const x = Number(v.x);
  const y = Number(v.y);
  const z = Number(v.z);
  if (![x, y, z].every((n) => Number.isFinite(n))) {
    return null;
  }
  if (Math.abs(x) > 512 || Math.abs(y) > 64 || Math.abs(z) > 512) {
    return null;
  }
  return { x, y, z };
}