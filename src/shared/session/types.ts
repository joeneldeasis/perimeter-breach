import type { MatchConfig } from "../match";
import type { OnlineMatchConfig } from "../net/config";
import type { RoundConfig } from "../round";

export type GameSession =
  | { type: "deathmatch"; config: MatchConfig }
  | { type: "round"; config: RoundConfig }
  | { type: "shooting-range" }
  | { type: "multiplayer"; config: OnlineMatchConfig; serverUrl?: string };

export function sessionMapId(session: GameSession): string {
  if (session.type === "shooting-range") {
    return "movement-range";
  }
  if (session.type === "multiplayer") {
    return session.config.mapId;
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
  if (session.type === "shooting-range" || session.type === "multiplayer") {
    return 0;
  }
  return session.type === "deathmatch" ? session.config.botCount : session.config.botCount;
}

export function sessionIsOnline(session: GameSession): boolean {
  return session.type === "multiplayer";
}

export function sessionUsesPracticeTargets(session: GameSession): boolean {
  return session.type === "shooting-range";
}