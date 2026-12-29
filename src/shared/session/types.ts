import type { MatchConfig } from "../match";
import type { RoundConfig } from "../round";

export type GameSession =
  | { type: "deathmatch"; config: MatchConfig }
  | { type: "round"; config: RoundConfig };

export function sessionMapId(session: GameSession): string {
  return session.type === "deathmatch" ? session.config.mapId : session.config.mapId;
}

export function sessionBotDifficulty(session: GameSession) {
  return session.type === "deathmatch" ? session.config.botDifficulty : session.config.botDifficulty;
}

export function sessionBotCount(session: GameSession): number {
  return session.type === "deathmatch" ? session.config.botCount : session.config.botCount;
}