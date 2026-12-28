import { useState } from "react";
import {
  DEFAULT_MATCH_CONFIG,
  MATCH_MAPS,
  MATCH_WEAPONS,
  sanitizeMatchConfig,
  type MatchConfig,
  type MatchKind,
} from "../shared/match";
import type { BotDifficulty } from "../shared/types";

interface MatchSetupProps {
  initial?: MatchConfig;
  loading: boolean;
  error: string | null;
  onStart: (config: MatchConfig) => void;
  onBack: () => void;
}

export function MatchSetup({ initial, loading, error, onStart, onBack }: MatchSetupProps) {
  const [config, setConfig] = useState<MatchConfig>(() => sanitizeMatchConfig(initial ?? DEFAULT_MATCH_CONFIG));

  const toggleWeapon = (id: string): void => {
    setConfig((current) => {
      const has = current.weaponIds.includes(id);
      const weaponIds = has ? current.weaponIds.filter((weaponId) => weaponId !== id) : [...current.weaponIds, id];
      return sanitizeMatchConfig({ ...current, weaponIds });
    });
  };

  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(circle_at_top,_#243044,_#0c0e12_58%)] p-6">
      <div className="w-full max-w-xl rounded-xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <p className="text-xs uppercase tracking-[0.35em] text-amber-300/80">Offline deathmatch</p>
        <h2 className="mt-2 text-3xl font-semibold text-white">Match setup</h2>
        <p className="mt-2 text-sm leading-6 text-slate-300">
          Choose the map, teams, bots, timer, and weapons. The match starts after a short countdown.
        </p>

        <div className="mt-5 grid grid-cols-2 gap-4">
          <label className="text-sm text-slate-300">
            Mode
            <select
              className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
              value={config.kind}
              onChange={(event) => setConfig({ ...config, kind: event.target.value as MatchKind })}
            >
              <option value="tdm">Team deathmatch</option>
              <option value="ffa">Free-for-all</option>
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Map
            <select
              className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
              value={config.mapId}
              onChange={(event) => setConfig({ ...config, mapId: event.target.value })}
            >
              {MATCH_MAPS.map((map) => (
                <option key={map.id} value={map.id}>
                  {map.name}
                </option>
              ))}
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Bot count ({config.botCount})
            <input
              className="mt-2 w-full"
              type="range"
              min={0}
              max={16}
              step={1}
              value={config.botCount}
              onChange={(event) => setConfig({ ...config, botCount: Number(event.target.value) })}
            />
          </label>
          <label className="text-sm text-slate-300">
            Bot difficulty
            <select
              className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
              value={config.botDifficulty}
              onChange={(event) => setConfig({ ...config, botDifficulty: event.target.value as BotDifficulty })}
            >
              <option value="easy">Easy</option>
              <option value="normal">Normal</option>
              <option value="hard">Hard</option>
              <option value="expert">Expert</option>
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Match duration
            <select
              className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
              value={config.durationSeconds}
              onChange={(event) => setConfig({ ...config, durationSeconds: Number(event.target.value) })}
            >
              <option value={30}>30 seconds</option>
              <option value={60}>1 minute</option>
              <option value={180}>3 minutes</option>
              <option value={300}>5 minutes</option>
              <option value={600}>10 minutes</option>
            </select>
          </label>
          <label className="text-sm text-slate-300">
            Kill limit
            <select
              className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
              value={config.killLimit}
              onChange={(event) => setConfig({ ...config, killLimit: Number(event.target.value) })}
            >
              <option value={0}>No kill limit</option>
              <option value={5}>5 kills</option>
              <option value={10}>10 kills</option>
              <option value={20}>20 kills</option>
              <option value={30}>30 kills</option>
              <option value={50}>50 kills</option>
            </select>
          </label>
        </div>

        <fieldset className="mt-4 text-sm text-slate-300">
          <legend className="mb-2">Available weapons</legend>
          <div className="flex gap-4">
            {MATCH_WEAPONS.map((weapon) => (
              <label key={weapon.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={config.weaponIds.includes(weapon.id)}
                  onChange={() => toggleWeapon(weapon.id)}
                />
                {weapon.name}
              </label>
            ))}
          </div>
        </fieldset>

        {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

        <div className="mt-6 flex gap-3">
          <button
            className="rounded bg-amber-400 px-5 py-2 text-sm font-semibold text-black hover:bg-amber-300 disabled:opacity-60"
            disabled={loading}
            onClick={() => onStart(sanitizeMatchConfig(config))}
            type="button"
          >
            {loading ? "Loading match..." : "Start match"}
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
