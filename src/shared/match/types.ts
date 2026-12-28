import type { BotDifficulty } from "../types";
import type { CombatTeam } from "../combat";

export type MatchKind = "ffa" | "tdm";
export type MatchPhase = "countdown" | "live" | "ended";

export interface MatchConfig {
  mapId: string;
  kind: MatchKind;
  botCount: number;
  botDifficulty: BotDifficulty;
  durationSeconds: number;
  killLimit: number;
  weaponIds: string[];
}

export interface ScoreEntry {
  id: string;
  name: string;
  team: CombatTeam;
  kills: number;
  deaths: number;
}

export interface TeamScore {
  team: CombatTeam;
  kills: number;
}

export interface MatchResult {
  kind: MatchKind;
  winnerId: string | null;
  winnerName: string;
  winnerTeam: CombatTeam | null;
  reason: "kill-limit" | "time" | "draw";
  scores: ScoreEntry[];
  teamScores: TeamScore[];
}

export interface MatchHudState {
  kind: MatchKind;
  phase: MatchPhase;
  countdown: number;
  timeLeft: number;
  durationSeconds: number;
  killLimit: number;
  scores: ScoreEntry[];
  teamScores: TeamScore[];
  result: MatchResult | null;
  localKills: number;
  localDeaths: number;
}

export const MATCH_MAPS = [
  { id: "sirocco", name: "Sirocco" },
  { id: "dev-yard", name: "Dev Yard" },
  { id: "relay", name: "Relay" },
  { id: "movement-range", name: "Movement Range" },
] as const;

export const MATCH_WEAPONS = [
  { id: "kestrel", name: "Kestrel" },
  { id: "needle", name: "Needle" },
] as const;

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  mapId: "dev-yard",
  kind: "tdm",
  botCount: 10,
  botDifficulty: "normal",
  durationSeconds: 180,
  killLimit: 30,
  weaponIds: ["kestrel", "needle"],
};

export const COUNTDOWN_SECONDS = 3;
