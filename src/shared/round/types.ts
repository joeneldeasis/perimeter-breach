import type { BotDifficulty } from "../types";
import type { CombatTeam } from "../combat";

export type RoundPhase = "freeze" | "live" | "round-ended" | "match-ended";

export interface RoundConfig {
  mapId: string;
  botCount: number;
  botDifficulty: BotDifficulty;
  freezeSeconds: number;
  roundSeconds: number;
  plantSeconds: number;
  defuseSeconds: number;
  chargeFuseSeconds: number;
  roundsToWin: number;
  weaponIds: string[];
}

export interface RoundSite {
  id: string;
  name: string;
  position: [number, number, number];
  radius: number;
}

export interface RoundScore {
  attackRounds: number;
  defendRounds: number;
}

export interface RoundResult {
  winnerTeam: CombatTeam | null;
  reason: "charge" | "defuse" | "elimination" | "time" | "draw";
  roundWinner: CombatTeam | null;
}

export interface MatchRoundResult {
  winnerTeam: CombatTeam | null;
  winnerName: string;
  attackRounds: number;
  defendRounds: number;
}

export interface RoundHudState {
  phase: RoundPhase;
  roundNumber: number;
  freezeLeft: number;
  roundTimeLeft: number;
  attackRounds: number;
  defendRounds: number;
  roundsToWin: number;
  money: number;
  loadout: string[];
  chargePlanted: boolean;
  chargeSiteName: string | null;
  fuseLeft: number | null;
  plantProgress: number;
  defuseProgress: number;
  localTeam: CombatTeam;
  result: MatchRoundResult | null;
  interactHint: string | null;
}

export const ROUND_MAPS = [{ id: "sirocco", name: "Sirocco" }] as const;

export const DEFAULT_ROUND_CONFIG: RoundConfig = {
  mapId: "sirocco",
  botCount: 9,
  botDifficulty: "normal",
  freezeSeconds: 12,
  roundSeconds: 105,
  plantSeconds: 3.2,
  defuseSeconds: 5,
  chargeFuseSeconds: 40,
  roundsToWin: 5,
  weaponIds: ["kestrel", "needle"],
};