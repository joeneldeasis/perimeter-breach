import type { RoundHudState } from "../shared/round";

interface RoundResultsProps {
  round: RoundHudState;
  onRestart: () => void;
  onMenu: () => void;
}

export function RoundResults({ round, onRestart, onMenu }: RoundResultsProps) {
  const result = round.result;
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/60 p-6">
      <div className="w-full max-w-xl rounded-xl border border-white/10 bg-[#141820] p-6">
        <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Match complete</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">{result?.winnerName ?? "Draw"}</h2>
        <p className="mt-2 font-mono text-sm text-slate-300">
          Vesper {result?.attackRounds ?? round.attackRounds} · Aegis {result?.defendRounds ?? round.defendRounds}
        </p>
        <div className="mt-6 flex gap-3">
          <button
            className="rounded bg-amber-400 px-5 py-2 text-sm font-semibold text-black"
            onClick={onRestart}
            type="button"
          >
            Play again
          </button>
          <button
            className="rounded border border-white/20 px-5 py-2 text-sm text-slate-100"
            onClick={onMenu}
            type="button"
          >
            Main menu
          </button>
        </div>
      </div>
    </div>
  );
}