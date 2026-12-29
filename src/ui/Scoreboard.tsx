import type { MatchHudState } from "../shared/match";

interface ScoreboardProps {
  match: MatchHudState;
  embedded?: boolean;
}

export function Scoreboard({ match, embedded = false }: ScoreboardProps) {
  return (
    <div
      className={`${
        embedded ? "relative w-full" : "absolute left-1/2 top-20 w-[34rem] max-w-[92vw] -translate-x-1/2"
      } border border-[#2a3344] bg-[#0a0e14]/90 p-4 font-mono text-sm text-slate-100 backdrop-blur-sm`}
    >
      <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.22em] text-[#c9a227]/80">
        <span>{match.kind === "ffa" ? "Free-for-all" : "Team deathmatch"}</span>
        <span>{match.killLimit > 0 ? `Limit ${match.killLimit}` : "No limit"}</span>
      </div>
      {match.kind === "tdm" ? (
        <div className="mb-3 flex justify-between text-[#e8d5a8]">
          <span>Vesper {match.teamScores.find((entry) => entry.team === "attack")?.kills ?? 0}</span>
          <span>Aegis {match.teamScores.find((entry) => entry.team === "defend")?.kills ?? 0}</span>
        </div>
      ) : null}
      <div
        className="grid grid-cols-[1fr_3rem_3rem] gap-y-1 text-xs"
      >
        <div className="text-slate-500">Operator</div>
        <div className="text-right text-slate-500">K</div>
        <div className="text-right text-slate-500">D</div>
        {match.scores.map((entry) => (
          <div key={entry.id} className="contents">
            <div className={entry.id === "local" ? "text-[#c9a227]" : ""}>
              {entry.name}
              {match.kind === "tdm" ? ` · ${entry.team === "attack" ? "VES" : "AEG"}` : ""}
            </div>
            <div className="text-right tabular-nums">{entry.kills}</div>
            <div className="text-right tabular-nums">{entry.deaths}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

