import type { CombatTeam } from "../combat";
import type { KillEvent } from "../combat";
import { parseDifficulty } from "../ai";
import {
  DEFAULT_MATCH_CONFIG,
  MATCH_MAPS,
  MATCH_WEAPONS,
  type MatchConfig,
  type MatchKind,
  type MatchResult,
  type ScoreEntry,
  type TeamScore,
} from "./types";

const MAP_IDS = new Set<string>(MATCH_MAPS.map((map) => map.id));
const WEAPON_IDS = new Set<string>(MATCH_WEAPONS.map((weapon) => weapon.id));

export function sanitizeMatchConfig(input: Partial<MatchConfig> | null | undefined): MatchConfig {
  const merged = { ...DEFAULT_MATCH_CONFIG, ...input };
  const weaponIds = (merged.weaponIds ?? DEFAULT_MATCH_CONFIG.weaponIds).filter((id) => WEAPON_IDS.has(id));
  return {
    mapId: MAP_IDS.has(merged.mapId) ? merged.mapId : DEFAULT_MATCH_CONFIG.mapId,
    kind: merged.kind === "ffa" ? "ffa" : "tdm",
    botCount: clampInt(merged.botCount, 0, 16, DEFAULT_MATCH_CONFIG.botCount),
    botDifficulty: parseDifficulty(merged.botDifficulty),
    durationSeconds: clampInt(merged.durationSeconds, 30, 900, DEFAULT_MATCH_CONFIG.durationSeconds),
    killLimit: clampInt(merged.killLimit, 0, 100, DEFAULT_MATCH_CONFIG.killLimit),
    weaponIds: weaponIds.length > 0 ? weaponIds : [...DEFAULT_MATCH_CONFIG.weaponIds],
  };
}

export function createScoreboard(
  combatants: Array<{ id: string; name: string; team: CombatTeam }>,
): ScoreEntry[] {
  return combatants.map((combatant) => ({
    id: combatant.id,
    name: combatant.name,
    team: combatant.team,
    kills: 0,
    deaths: 0,
  }));
}

export function applyKill(scores: ScoreEntry[], event: KillEvent): ScoreEntry[] {
  return scores.map((entry) => {
    if (entry.id === event.attackerId && event.attackerId !== event.victimId) {
      return { ...entry, kills: entry.kills + 1 };
    }
    if (entry.id === event.victimId) {
      return { ...entry, deaths: entry.deaths + 1 };
    }
    return entry;
  });
}

export function teamScores(scores: ScoreEntry[]): TeamScore[] {
  const attack = scores.filter((entry) => entry.team === "attack").reduce((sum, entry) => sum + entry.kills, 0);
  const defend = scores.filter((entry) => entry.team === "defend").reduce((sum, entry) => sum + entry.kills, 0);
  return [
    { team: "attack", kills: attack },
    { team: "defend", kills: defend },
  ];
}

export function leadingScore(scores: ScoreEntry[]): ScoreEntry | null {
  return [...scores].sort(compareScore)[0] ?? null;
}

export function reachedKillLimit(kind: MatchKind, scores: ScoreEntry[], killLimit: number): boolean {
  if (killLimit <= 0) {
    return false;
  }
  if (kind === "ffa") {
    return scores.some((entry) => entry.kills >= killLimit);
  }
  return teamScores(scores).some((entry) => entry.kills >= killLimit);
}

export function determineWinner(
  kind: MatchKind,
  scores: ScoreEntry[],
  reason: MatchResult["reason"],
): MatchResult {
  const ranked = [...scores].sort(compareScore);
  const teams = teamScores(scores);
  if (kind === "ffa") {
    const best = ranked[0];
    const tied = ranked.filter((entry) => best && entry.kills === best.kills && entry.deaths === best.deaths);
    if (!best || tied.length !== 1) {
      return {
        kind,
        winnerId: null,
        winnerName: "Draw",
        winnerTeam: null,
        reason: "draw",
        scores: ranked,
        teamScores: teams,
      };
    }
    return {
      kind,
      winnerId: best.id,
      winnerName: best.name,
      winnerTeam: best.team,
      reason,
      scores: ranked,
      teamScores: teams,
    };
  }

  if (teams[0].kills === teams[1].kills) {
    return {
      kind,
      winnerId: null,
      winnerName: "Draw",
      winnerTeam: null,
      reason: "draw",
      scores: ranked,
      teamScores: teams,
    };
  }
  const winnerTeam = teams[0].kills > teams[1].kills ? "attack" : "defend";
  return {
    kind,
    winnerId: winnerTeam,
    winnerName: winnerTeam === "attack" ? "Vesper" : "Aegis",
    winnerTeam,
    reason,
    scores: ranked,
    teamScores: teams,
  };
}

export function validSpawns<T extends { team: CombatTeam }>(
  spawns: T[],
  kind: MatchKind,
  team: CombatTeam,
): T[] {
  if (spawns.length === 0) {
    return [];
  }
  if (kind === "ffa") {
    return spawns;
  }
  const preferred = spawns.filter((spawn) =>
    team === "defend" ? spawn.team === "defend" : spawn.team === "attack" || spawn.team === "range",
  );
  return preferred.length > 0 ? preferred : spawns;
}

export function pickSpawn<T extends { team: CombatTeam; position: [number, number, number] }>(
  spawns: T[],
  kind: MatchKind,
  team: CombatTeam,
  occupied: Array<{ x: number; z: number }> = [],
  random: () => number = Math.random,
): T {
  const pool = validSpawns(spawns, kind, team);
  if (pool.length === 0) {
    throw new Error("No valid spawn points are available.");
  }
  const ranked = pool
    .map((spawn) => ({
      spawn,
      clearance: occupied.reduce((best, point) => {
        const dist = Math.hypot(spawn.position[0] - point.x, spawn.position[2] - point.z);
        return Math.min(best, dist);
      }, Infinity),
    }))
    .sort((a, b) => b.clearance - a.clearance);
  const shortlist = ranked.slice(0, Math.max(1, Math.ceil(ranked.length / 2)));
  return shortlist[Math.floor(random() * shortlist.length)].spawn;
}

export function teamForBot(index: number, botCount: number, kind: MatchKind): CombatTeam {
  if (kind === "ffa") {
    return index % 2 === 0 ? "attack" : "defend";
  }
  const defendCount = Math.ceil((botCount + 1) / 2);
  const attackBots = botCount - defendCount;
  return index < attackBots ? "attack" : "defend";
}

function compareScore(a: ScoreEntry, b: ScoreEntry): number {
  if (b.kills !== a.kills) {
    return b.kills - a.kills;
  }
  if (a.deaths !== b.deaths) {
    return a.deaths - b.deaths;
  }
  return a.name.localeCompare(b.name);
}

function clampInt(value: number, min: number, max: number, fallback: number): number {
  const next = Math.round(Number(value));
  if (!Number.isFinite(next)) {
    return fallback;
  }
  return Math.min(max, Math.max(min, next));
}
