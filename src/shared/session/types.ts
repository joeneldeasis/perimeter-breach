import type { MatchConfig } from "../match";
import type { RoundConfig } from "../round";

export type GameSession =
  | { type: "deathmatch"; config: MatchConfig }
  | { type: "round"; config: RoundConfig }
  | { type: "shooting-range" };

export function sessionMapId(session: GameSession): string {
  if (session.type === "shooting-range") {
    return "movement-range";
  }
  return session.type === "deathmatch" ? session.config.mapId : session.config.mapId;
}

export function sessionBotDifficulty(session: GameSession) {
  if (session.type === "shooting-range") {
    return "normal" as const;
  }
  return session.type === "deathmatch" ? session.config.botDifficulty : session.config.botDifficulty;
}

export function sessionBotCount(session: GameSession): number {
  if (session.type === "shooting-range") {
    return 0;
  }
  return session.type === "deathmatch" ? session.config.botCount : session.config.botCount;
}

export function sessionUsesPracticeTargets(session: GameSession): boolean {
  return session.type === "shooting-range";
}