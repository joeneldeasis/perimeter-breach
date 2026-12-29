interface InviteEntry {
  roomId: string;
  roomName: string;
  roomType: string;
  expiresAtMs: number;
}

const invites = new Map<string, InviteEntry>();

export function registerInvite(code: string, entry: Omit<InviteEntry, "expiresAtMs">, ttlMs = 1000 * 60 * 60 * 6): void {
  invites.set(code.toUpperCase(), {
    ...entry,
    expiresAtMs: Date.now() + ttlMs,
  });
}

export function resolveInvite(code: string): InviteEntry | null {
  const entry = invites.get(code.toUpperCase());
  if (!entry) {
    return null;
  }
  if (entry.expiresAtMs < Date.now()) {
    invites.delete(code.toUpperCase());
    return null;
  }
  return entry;
}