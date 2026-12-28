import type { KillEvent } from "../../shared/combat";
import {
  applyKill,
  COUNTDOWN_SECONDS,
  createScoreboard,
  determineWinner,
  reachedKillLimit,
  teamScores,
  type MatchConfig,
  type MatchHudState,
  type MatchPhase,
  type MatchResult,
  type ScoreEntry,
} from "../../shared/match";
import type { GameMode } from "./GameMode";

export class DeathmatchMode implements GameMode {
  readonly id = "deathmatch";
  readonly mapId: string;
  readonly config: MatchConfig;
  phase: MatchPhase = "countdown";
  countdown = COUNTDOWN_SECONDS;
  timeLeft: number;
  scores: ScoreEntry[] = [];
  result: MatchResult | null = null;

  constructor(config: MatchConfig) {
    this.config = config;
    this.mapId = config.mapId;
    this.timeLeft = config.durationSeconds;
  }

  start(immediate = false): void {
    this.phase = immediate ? "live" : "countdown";
    this.countdown = immediate ? 0 : COUNTDOWN_SECONDS;
    this.timeLeft = this.config.durationSeconds;
    this.result = null;
  }

  seed(combatants: Array<{ id: string; name: string; team: ScoreEntry["team"] }>): void {
    this.scores = createScoreboard(combatants);
  }

  get live(): boolean {
    return this.phase === "live";
  }

  recordKill(event: KillEvent): void {
    if (this.phase !== "live") {
      return;
    }
    this.scores = applyKill(this.scores, event);
    if (reachedKillLimit(this.config.kind, this.scores, this.config.killLimit)) {
      this.finish("kill-limit");
    }
  }

  update(dt: number): void {
    if (this.phase === "countdown") {
      this.countdown = Math.max(0, this.countdown - dt);
      if (this.countdown <= 0) {
        this.phase = "live";
      }
      return;
    }
    if (this.phase !== "live") {
      return;
    }
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (this.timeLeft <= 0) {
      this.finish("time");
    }
  }

  hud(): MatchHudState {
    const local = this.scores.find((entry) => entry.id === "local");
    return {
      kind: this.config.kind,
      phase: this.phase,
      countdown: this.countdown,
      timeLeft: this.timeLeft,
      durationSeconds: this.config.durationSeconds,
      killLimit: this.config.killLimit,
      scores: [...this.scores].sort((a, b) => b.kills - a.kills || a.deaths - b.deaths),
      teamScores: teamScores(this.scores),
      result: this.result,
      localKills: local?.kills ?? 0,
      localDeaths: local?.deaths ?? 0,
    };
  }

  dispose(): void {
    this.scores = [];
    this.result = null;
  }

  private finish(reason: MatchResult["reason"]): void {
    this.phase = "ended";
    this.result = determineWinner(this.config.kind, this.scores, reason);
  }
}
