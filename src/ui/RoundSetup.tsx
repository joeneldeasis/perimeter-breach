import { useState } from "react";
import {
  DEFAULT_ROUND_CONFIG,
  sanitizeRoundConfig,
  ROUND_MAPS,
  type RoundConfig,
} from "../shared/round";

interface RoundSetupProps {
  loading: boolean;
  onBack: () => void;
  onStart: (config: RoundConfig) => void;
}

export function RoundSetup({ loading, onBack, onStart }: RoundSetupProps) {
  const [config, setConfig] = useState<RoundConfig>(() => sanitizeRoundConfig(DEFAULT_ROUND_CONFIG));

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(circle_at_top,_#243044,_#0c0e12_58%)] p-6">
      <div className="w-full max-w-xl rounded-xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <p className="text-xs uppercase tracking-[0.35em] text-amber-300/80">Competitive tactical · offline</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">Attack / defend rounds</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Buy phase, bomb carrier, plant/defuse on Sirocco, economy rewards, and {config.roundsToWin}-round match victory.
          Bots fill the enemy team.
        </p>

        <label className="mt-6 block text-sm text-slate-300">
          Your team
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={config.preferredTeam}
            onChange={(event) =>
              setConfig(
                sanitizeRoundConfig({
                  ...config,
                  preferredTeam: event.target.value as RoundConfig["preferredTeam"],
                }),
              )
            }
          >
            <option value="auto">Auto balance</option>
            <option value="attack">Vesper (attack)</option>
            <option value="defend">Aegis (defend)</option>
          </select>
        </label>

        <label className="mt-6 block text-sm text-slate-300">
          Map
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={config.mapId}
            onChange={(event) => setConfig(sanitizeRoundConfig({ ...config, mapId: event.target.value }))}
          >
            {ROUND_MAPS.map((map) => (
              <option key={map.id} value={map.id}>
                {map.name}
              </option>
            ))}
          </select>
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Bots
          <input
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            type="number"
            min={2}
            max={10}
            value={config.botCount}
            onChange={(event) =>
              setConfig(sanitizeRoundConfig({ ...config, botCount: Number(event.target.value) }))
            }
          />
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Difficulty
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={config.botDifficulty}
            onChange={(event) =>
              setConfig(
                sanitizeRoundConfig({
                  ...config,
                  botDifficulty: event.target.value as RoundConfig["botDifficulty"],
                }),
              )
            }
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
            <option value="expert">Expert</option>
          </select>
        </label>

        <label className="mt-4 block text-sm text-slate-300">
          Rounds to win
          <input
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            type="number"
            min={3}
            max={9}
            value={config.roundsToWin}
            onChange={(event) =>
              setConfig(sanitizeRoundConfig({ ...config, roundsToWin: Number(event.target.value) }))
            }
          />
        </label>

        <div className="mt-8 flex gap-3">
          <button
            className="rounded bg-amber-400 px-5 py-2 text-sm font-semibold text-black hover:bg-amber-300 disabled:opacity-60"
            disabled={loading}
            onClick={() => onStart(sanitizeRoundConfig(config))}
            type="button"
          >
            Start match
          </button>
          <button
            className="rounded border border-white/20 px-5 py-2 text-sm text-slate-100 hover:bg-white/10"
            onClick={onBack}
            type="button"
          >
            Back
          </button>
        </div>
      </div>
    </div>
  );
}