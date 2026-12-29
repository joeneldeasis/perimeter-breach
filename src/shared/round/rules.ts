import { parseDifficulty } from "../ai";
import { MATCH_WEAPONS } from "../match";
import type { CombatTeam } from "../combat";
import type { KillEvent } from "../combat";
import { DEFAULT_COMPETITIVE_ECONOMY } from "./competitive";
import {
  DEFAULT_ROUND_CONFIG,
  ROUND_MAPS,
  type RoundConfig,
  type RoundResult,
  type RoundSite,
  type MatchRoundResult,
} from "./types";
import type { ChargeState } from "./objective";
import { chargeDetonated, teamAliveCount } from "./objective";

const MAP_IDS = new Set<string>(ROUND_MAPS.map((map) => map.id));
const WEAPON_IDS = new Set<string>(MATCH_WEAPONS.map((weapon) => weapon.id));

export function sanitizeRoundConfig(input: Partial<RoundConfig> | null | undefined): RoundConfig {
  const merged = { ...DEFAULT_ROUND_CONFIG, ...input };
  const weaponIds = (merged.weaponIds ?? DEFAULT_ROUND_CONFIG.weaponIds).filter((id) => WEAPON_IDS.has(id));
  return {
    mapId: MAP_IDS.has(merged.mapId) ? merged.mapId : DEFAULT_ROUND_CONFIG.mapId,
    botCount: clampInt(merged.botCount, 2, 10, DEFAULT_ROUND_CONFIG.botCount),
    botDifficulty: parseDifficulty(merged.botDifficulty),
    freezeSeconds: clampInt(merged.freezeSeconds, 5, 30, DEFAULT_ROUND_CONFIG.freezeSeconds),
    roundSeconds: clampInt(merged.roundSeconds, 45, 180, DEFAULT_ROUND_CONFIG.roundSeconds),
    plantSeconds: clampInt(merged.plantSeconds, 2, 8, DEFAULT_ROUND_CONFIG.plantSeconds),
    defuseSeconds: clampInt(merged.defuseSeconds, 3, 10, DEFAULT_ROUND_CONFIG.defuseSeconds),
    chargeFuseSeconds: clampInt(merged.chargeFuseSeconds, 20, 60, DEFAULT_ROUND_CONFIG.chargeFuseSeconds),
    roundsToWin: clampInt(merged.roundsToWin, 3, 13, DEFAULT_ROUND_CONFIG.roundsToWin),
    weaponIds: weaponIds.length > 0 ? weaponIds : [...DEFAULT_ROUND_CONFIG.weaponIds],
    preferredTeam:
      merged.preferredTeam === "attack" || merged.preferredTeam === "defend"
        ? merged.preferredTeam
        : "auto",
    halftimeRound: clampInt(
      merged.halftimeRound,
      1,
      24,
      clampInt(merged.roundsToWin, 3, 13, DEFAULT_ROUND_CONFIG.roundsToWin),
    ),
    teamSwitchAllowance: clampInt(
      merged.teamSwitchAllowance,
      0,
      3,
      DEFAULT_ROUND_CONFIG.teamSwitchAllowance,
    ),
    economy: sanitizeEconomy(merged.economy),
  };
}

function sanitizeEconomy(raw: Partial<RoundConfig["economy"]> | undefined): RoundConfig["economy"] {
  const base = DEFAULT_COMPETITIVE_ECONOMY;
  const merged = { ...base, ...raw };
  return {
    startMoney: clampInt(merged.startMoney, 0, 20000, base.startMoney),
    maxMoney: clampInt(merged.maxMoney, 1000, 50000, base.maxMoney),
    killReward: clampInt(merged.killReward, 0, 10000, base.killReward),
    winReward: clampInt(merged.winReward, 0, 20000, base.winReward),
    lossReward: clampInt(merged.lossReward, 0, 20000, base.lossReward),
    plantReward: clampInt(merged.plantReward, 0, 5000, base.plantReward),
    lossBonusPerStreak: clampInt(merged.lossBonusPerStreak, 0, 5000, base.lossBonusPerStreak),
    maxLossStreak: clampInt(merged.maxLossStreak, 0, 10, base.maxLossStreak),
  };
}

export function evaluateRoundEnd(
  charge: ChargeState,
  roundTimeLeft: number,
  combatants: Array<{ id: string; team: CombatTeam; alive: boolean }>,
): RoundResult | null {
  const attackAlive = teamAliveCount(combatants, "attack");
  const defendAlive = teamAliveCount(combatants, "defend");

  if (chargeDetonated(charge)) {
    return { winnerTeam: "attack", roundWinner: "attack", reason: "charge" };
  }
  if (attackAlive === 0 && !charge.planted) {
    return { winnerTeam: "defend", roundWinner: "defend", reason: "elimination" };
  }
  if (defendAlive === 0) {
    return { winnerTeam: "attack", roundWinner: "attack", reason: "elimination" };
  }
  if (roundTimeLeft <= 0 && !charge.planted) {
    return { winnerTeam: "defend", roundWinner: "defend", reason: "time" };
  }
  return null;
}

export function matchWinner(
  attackRounds: number,
  defendRounds: number,
  roundsToWin: number,
): CombatTeam | null {
  if (attackRounds >= roundsToWin) {
    return "attack";
  }
  if (defendRounds >= roundsToWin) {
    return "defend";
  }
  return null;
}

export function formatRoundWinner(team: CombatTeam | null): string {
  if (team === "attack") {
    return "Vesper";
  }
  if (team === "defend") {
    return "Aegis";
  }
  return "Draw";
}

export function buildMatchResult(
  attackRounds: number,
  defendRounds: number,
  roundsToWin: number,
): MatchRoundResult {
  const winnerTeam = matchWinner(attackRounds, defendRounds, roundsToWin);
  return {
    winnerTeam,
    winnerName: formatRoundWinner(winnerTeam),
    attackRounds,
    defendRounds,
  };
}

export function siteName(sites: RoundSite[], siteId: string | null): string | null {
  if (!siteId) {
    return null;
  }
  return sites.find((site) => site.id === siteId)?.name ?? siteId;
}

export function roundKillCredits(scores: Map<string, number>, event: KillEvent): Map<string, number> {
  const next = new Map(scores);
  if (event.attackerId !== event.victimId) {
    next.set(event.attackerId, (next.get(event.attackerId) ?? 0) + 1);
  }
  return next;
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  const n = Number(value);
  if (!Number.isFinite(n)) {
    return fallback;
  }
  return Math.max(min, Math.min(max, Math.round(n)));
}