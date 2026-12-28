import type { MatchHudState } from "../shared/match";
import { Scoreboard } from "./Scoreboard";

interface MatchResultsProps {
  match: MatchHudState;
  onRestart: () => void;
  onMenu: () => void;
}

export function MatchResults({ match, onRestart, onMenu }: MatchResultsProps) {
  const result = match.result;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-6">
      <div className="w-full max-w-xl rounded-xl border border-white/10 bg-[#141820] p-6">
        <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Match complete</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">{result?.winnerName ?? "Draw"}</h2>
        <p className="mt-2 text-sm text-slate-300">
          {result?.reason === "kill-limit"
            ? "The kill limit decided the winner."
            : result?.reason === "time"
              ? "Time expired."
              : "The match ended in a draw."}
        </p>
        <div className="mt-4 max-h-64 overflow-auto">
          <Scoreboard match={match} embedded />
        </div>
        <div className="mt-6 flex gap-3">
          <button
            className="rounded bg-amber-400 px-5 py-2 text-sm font-semibold text-black"
            onClick={onRestart}
            type="button"
          >
            Restart match
          </button>
          <button
            className="rounded border border-white/20 px-5 py-2 text-sm text-slate-100"
            onClick={onMenu}
            type="button"
          >
            Return to main menu
          </button>
        </div>
      </div>
    </div>
  );
}
