/** Shared multiplayer security limits (client + server). */
export const INPUT_MAX_PER_SECOND = 70;
export const INPUT_BURST_TOKENS = 24;
export const INPUT_MAX_QUEUE = 48;
export const INPUT_SEQ_MAX_LEAD = 8;
export const INPUT_SEQ_MAX_REWIND = 4;
export const SESSION_IDLE_MS = 12 * 60 * 1000;
export const SESSION_MAX_MS = 3 * 60 * 60 * 1000;
export const MAX_CONNECTIONS_PER_IP = 6;
export const MAX_ROOMS_PER_IP = 4;
export const MOVEMENT_MAX_SPEED_MPS = 8.5;
export const MOVEMENT_TELEPORT_M = 1.75;
export const TACTICAL_THROW_MAX_PER_SECOND = 3;
export const BUY_MESSAGE_MAX_PER_SECOND = 8;
export const PITCH_LIMIT_RAD = (89 * Math.PI) / 180;