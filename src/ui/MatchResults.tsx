import type { MatchHudState } from "../shared/match";
import { Scoreboard } from "./Scoreboard";
import { TacticalPanel } from "./shell/TacticalPanel";

interface MatchResultsProps {
  match: MatchHudState;
  onRestart: () => void;
  onMenu: () => void;
}

export function MatchResults({ match, onRestart, onMenu }: MatchResultsProps) {
  const result = match.result;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-6">
      <TacticalPanel className="p-6">
        <p className="text-[10px] uppercase tracking-[0.3em] text-slate-500">Match results</p>
        <h2 className="mt-2 text-3xl font-semibold text-[#e8d5a8]">{result?.winnerName ?? "Draw"}</h2>
        <p className="mt-2 text-sm text-slate-400">
          {result?.reason === "kill-limit"
            ? "Kill limit reached."
            : result?.reason === "time"
              ? "Time expired."
              : "Match drawn."}
        </p>
        <div
          className="mt-4 max-h-64 overflow-auto"
        >
          <Scoreboard match={match} embedded />
        </div>
        <div
          className="mt-6 flex flex-wrap gap-3"
        >
          <button
            className="border border-[#c9a227]/50 bg-[#c9a227]/15 px-5 py-2 text-sm font-semibold uppercase tracking-[0.12em] text-[#f4e8c8]"
            onClick={onRestart}
            type="button"
          >
            Restart
          </button>
          <button
            className="border border-[#2a3344] px-5 py-2 text-sm uppercase tracking-[0.12em] text-slate-200"
            onClick={onMenu}
            type="button"
          >
            Main menu
          </button>
        </div>
      </TacticalPanel>
    </div>
  );
}

