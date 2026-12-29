import type { RoundHudState } from "../shared/round";
import { MATCH_WEAPONS } from "../shared/match";

interface BuyMenuProps {
  round: RoundHudState;
  prices: Record<string, number>;
  onBuy: (weaponId: string) => void;
  onClose: () => void;
}

export function BuyMenu({ round, prices, onBuy, onClose }: BuyMenuProps) {
  if (round.phase !== "freeze") {
    return null;
  }

  const owned = new Set(round.loadout);

  return (
    <div className="pointer-events-auto absolute inset-0 z-25 flex items-center justify-center bg-black/55 p-6">
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Buy phase</p>
            <h2 className="mt-1 text-2xl font-semibold text-white">Loadout</h2>
            <p className="mt-2 text-sm text-slate-300">
              Round {round.roundNumber} · ${round.money} · freeze {Math.ceil(round.freezeLeft)}s
            </p>
          </div>
          <button
            className="rounded border border-white/15 px-3 py-1 text-sm text-slate-200 hover:bg-white/10"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <ul className="mt-4 space-y-2">
          {MATCH_WEAPONS.map((weapon) => {
            const price = prices[weapon.id] ?? 0;
            const have = owned.has(weapon.id);
            const afford = round.money >= price;
            return (
              <li
                key={weapon.id}
                className="flex items-center justify-between rounded border border-white/10 bg-[#0f1319] px-3 py-2"
              >
                <div>
                  <p className="font-medium text-slate-100">{weapon.name}</p>
                  <p className="text-xs text-slate-400">{have ? "Owned" : `$${price}`}</p>
                </div>
                <button
                  className="rounded bg-amber-400 px-3 py-1 text-xs font-semibold text-black disabled:opacity-40"
                  disabled={have || !afford}
                  onClick={() => onBuy(weapon.id)}
                  type="button"
                >
                  {have ? "Equipped" : "Buy"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}