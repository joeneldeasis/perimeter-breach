import type { GuestProfile, MatchHistoryEntry } from "../../shared/lobby/types";
import { cryptoGuestId, sanitizeDisplayName } from "../../shared/lobby/validation";
import type { GameSettings } from "../../shared/types";

const PROFILE_KEY = "perimeter-breach.profile.v1";
const HISTORY_KEY = "perimeter-breach.matchHistory.v1";
const LEGACY_PROFILE_KEY = "breachline.profile.v1";
const LEGACY_HISTORY_KEY = "breachline.matchHistory.v1";
const HISTORY_LIMIT = 24;

export function loadGuestProfile(): GuestProfile {
  try {
    let raw = localStorage.getItem(PROFILE_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_PROFILE_KEY);
      if (raw) {
        localStorage.setItem(PROFILE_KEY, raw);
        localStorage.removeItem(LEGACY_PROFILE_KEY);
      }
    }
    if (raw) {
      const parsed = JSON.parse(raw) as GuestProfile;
      if (parsed.guestId && parsed.displayName) {
        return {
          guestId: parsed.guestId,
          displayName: sanitizeDisplayName(parsed.displayName, "Operator"),
          createdAtMs: parsed.createdAtMs ?? Date.now(),
          settingsRevision: parsed.settingsRevision ?? 0,
        };
      }
    }
  } catch {
    /* ignore */
  }
  const profile: GuestProfile = {
    guestId: cryptoGuestId(),
    displayName: "Operator",
    createdAtMs: Date.now(),
    settingsRevision: 0,
  };
  saveGuestProfile(profile);
  return profile;
}

export function saveGuestProfile(profile: GuestProfile): void {
  localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));
}

export function updateProfileName(name: string): GuestProfile {
  const profile = loadGuestProfile();
  const next = { ...profile, displayName: sanitizeDisplayName(name, profile.displayName) };
  saveGuestProfile(next);
  return next;
}

export function touchProfileSettings(_settings: GameSettings): void {
  const profile = loadGuestProfile();
  saveGuestProfile({ ...profile, settingsRevision: (profile.settingsRevision ?? 0) + 1 });
}

export function loadMatchHistory(): MatchHistoryEntry[] {
  try {
    let raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) {
      raw = localStorage.getItem(LEGACY_HISTORY_KEY);
      if (raw) {
        localStorage.setItem(HISTORY_KEY, raw);
        localStorage.removeItem(LEGACY_HISTORY_KEY);
      }
    }
    if (!raw) {
      return [];
    }
    const parsed = JSON.parse(raw) as MatchHistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, HISTORY_LIMIT) : [];
  } catch {
    return [];
  }
}

export function appendMatchHistory(entry: MatchHistoryEntry): void {
  const list = [entry, ...loadMatchHistory()].slice(0, HISTORY_LIMIT);
  localStorage.setItem(HISTORY_KEY, JSON.stringify(list));
}