import type { LobbyRoomListing } from "../../shared/lobby/types";

export function wsToHttpBase(serverUrl: string): string {
  const trimmed = serverUrl.trim().replace(/\/$/, "");
  if (trimmed.startsWith("wss://")) {
    return `https://${trimmed.slice(6)}`;
  }
  if (trimmed.startsWith("ws://")) {
    return `http://${trimmed.slice(5)}`;
  }
  if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
    return trimmed;
  }
  return `http://${trimmed}`;
}

export async function fetchPublicRooms(serverUrl: string): Promise<LobbyRoomListing[]> {
  const base = wsToHttpBase(serverUrl);
  const started = performance.now();
  const response = await fetch(`${base}/api/lobby/rooms`, { method: "GET" });
  if (!response.ok) {
    throw new Error(`Lobby list failed (${response.status})`);
  }
  const payload = (await response.json()) as { rooms: LobbyRoomListing[] };
  const pingMs = Math.round(performance.now() - started);
  return (payload.rooms ?? []).map((room) => ({
    ...room,
    pingMs: room.pingMs ?? pingMs,
  }));
}

export async function resolveInvite(serverUrl: string, inviteCode: string): Promise<{ roomName: string; roomType: string }> {
  const base = wsToHttpBase(serverUrl);
  const response = await fetch(`${base}/api/lobby/invite/${encodeURIComponent(inviteCode)}`);
  if (!response.ok) {
    throw new Error("Invite not found or expired.");
  }
  return response.json() as Promise<{ roomName: string; roomType: string }>;
}

export async function submitPlayerReport(payload: {
  serverUrl: string;
  roomName: string;
  reporterGuestId: string;
  targetSessionId: string;
  reason: string;
}): Promise<void> {
  const base = wsToHttpBase(payload.serverUrl);
  await fetch(`${base}/api/lobby/report`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      roomName: payload.roomName,
      reporterGuestId: payload.reporterGuestId,
      targetSessionId: payload.targetSessionId,
      reason: payload.reason.slice(0, 280),
    }),
  });
}

export function readInviteFromUrl(): string | null {
  const code = new URLSearchParams(window.location.search).get("invite");
  return code?.trim().toUpperCase() || null;
}