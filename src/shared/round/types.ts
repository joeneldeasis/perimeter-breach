import type { BotDifficulty } from "../types";
import type { CombatTeam } from "../combat";
import type { CompetitiveEconomyRules, PreferredTeam } from "./competitive";
import { DEFAULT_COMPETITIVE_ECONOMY } from "./competitive";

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
  /** Preferred side for the human player (offline / competitive lobby). */
  preferredTeam: PreferredTeam;
  /** Switch sides after this many completed rounds (typically roundsToWin). */
  halftimeRound: number;
  /** Freeze-time team swaps per player per match half. */
  teamSwitchAllowance: number;
  economy: CompetitiveEconomyRules;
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
  hasArmor: boolean;
  hasDefuseKit: boolean;
  chargePlanted: boolean;
  chargeSiteName: string | null;
  fuseLeft: number | null;
  plantProgress: number;
  defuseProgress: number;
  localTeam: CombatTeam;
  bombCarrierName: string | null;
  bombDropped: boolean;
  result: MatchRoundResult | null;
  interactHint: string | null;
  roundBanner: string | null;
  spectator: boolean;
  teamSwitchLeft: number;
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
  preferredTeam: "auto",
  halftimeRound: 5,
  teamSwitchAllowance: 1,
  economy: { ...DEFAULT_COMPETITIVE_ECONOMY },
};