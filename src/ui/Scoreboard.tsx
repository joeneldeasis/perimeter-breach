import type { MatchHudState } from "../shared/match";

interface ScoreboardProps {
  match: MatchHudState;
  embedded?: boolean;
}

export function Scoreboard({ match, embedded = false }: ScoreboardProps) {
  return (
    <div
      className={`${
        embedded ? "relative w-full" : "absolute left-1/2 top-20 w-[34rem] -translate-x-1/2"
      } rounded-xl border border-white/10 bg-black/75 p-4 font-mono text-sm text-slate-100`}
    >
      <div className="mb-3 flex items-center justify-between text-xs uppercase tracking-[0.2em] text-amber-200/80">
        <span>{match.kind === "ffa" ? "Free-for-all" : "Team deathmatch"}</span>
        <span>
          {match.killLimit > 0 ? `Limit ${match.killLimit}` : "No kill limit"}
        </span>
      </div>
      {match.kind === "tdm" ? (
        <div className="mb-3 flex justify-between text-amber-100">
          <span>Vesper {match.teamScores.find((entry) => entry.team === "attack")?.kills ?? 0}</span>
          <span>Aegis {match.teamScores.find((entry) => entry.team === "defend")?.kills ?? 0}</span>
        </div>
      ) : null}
      <div className="grid grid-cols-[1fr_3rem_3rem] gap-y-1 text-xs">
        <div className="text-slate-500">Operator</div>
        <div className="text-right text-slate-500">K</div>
        <div className="text-right text-slate-500">D</div>
        {match.scores.map((entry) => (
          <div key={entry.id} className="contents">
            <div className={entry.id === "local" ? "text-amber-200" : ""}>
              {entry.name}
              {match.kind === "tdm" ? ` · ${entry.team === "attack" ? "Vesper" : "Aegis"}` : ""}
            </div>
            <div className="text-right">{entry.kills}</div>
            <div className="text-right">{entry.deaths}</div>
          </div>
        ))}
      </div>
    </div>
  );
}
