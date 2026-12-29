export type SecurityEventKind =
  | "schema_reject"
  | "rate_limit"
  | "replay_reject"
  | "movement_anomaly"
  | "fire_anomaly"
  | "state_impossible"
  | "session_expired"
  | "connection_denied"
  | "admin_action"
  | "abuse_strike";

export interface SecurityEvent {
  atMs: number;
  kind: SecurityEventKind;
  sessionId?: string;
  roomId?: string;
  guestId?: string;
  ip?: string;
  detail: string;
}

const MAX_EVENTS = 2000;
const events: SecurityEvent[] = [];

export function logSecurity(event: Omit<SecurityEvent, "atMs">): void {
  const entry: SecurityEvent = { ...event, atMs: Date.now() };
  events.unshift(entry);
  if (events.length > MAX_EVENTS) {
    events.length = MAX_EVENTS;
  }
  console.warn("[security]", JSON.stringify(entry));
}

export function recentSecurityEvents(limit = 64): SecurityEvent[] {
  return events.slice(0, limit);
}