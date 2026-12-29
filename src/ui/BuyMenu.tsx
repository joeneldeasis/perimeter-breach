import type { RoundHudState } from "../shared/round";
import { MATCH_WEAPONS } from "../shared/match";
import { DEFAULT_EQUIPMENT_CATALOG, type EquipmentId } from "../shared/round/competitive";
import type { GrenadeEquipmentId, TacticalHudState } from "../shared/equipment";

interface BuyMenuProps {
  round: RoundHudState;
  prices: Record<string, number>;
  tactical: TacticalHudState | null;
  onBuy: (weaponId: string) => void;
  onBuyEquipment: (item: EquipmentId) => void;
  onBuyGrenade: (id: GrenadeEquipmentId) => void;
  onSwitchTeam: () => void;
  onClose: () => void;
}

const GRENADE_SHOP: Array<{ id: GrenadeEquipmentId; name: string; price: number; max: number }> = [
  { id: "frag", name: "Shard-9 frag", price: 300, max: 2 },
  { id: "flash", name: "Glare-3 flash", price: 250, max: 2 },
  { id: "smoke", name: "Veil-6 smoke", price: 300, max: 2 },
  { id: "decoy", name: "Echo-2 decoy", price: 200, max: 2 },
  { id: "incendiary", name: "Cinder-5 molotov", price: 400, max: 2 },
];

const EQUIPMENT: Array<{ id: EquipmentId; name: string }> = [
  { id: "armor", name: "Composite vest" },
  { id: "defuse_kit", name: "Defuse kit" },
];

export function BuyMenu({
  round,
  prices,
  tactical,
  onBuy,
  onBuyEquipment,
  onBuyGrenade,
  onSwitchTeam,
  onClose,
}: BuyMenuProps) {
  if (round.phase !== "freeze") {
    return null;
  }

  const owned = new Set(round.loadout);
  const equipPrices = DEFAULT_EQUIPMENT_CATALOG.prices;

  return (
    <div className="pointer-events-auto absolute inset-0 z-25 flex items-center justify-center bg-black/55 p-6">
      <div className="w-full max-w-md rounded-xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs uppercase tracking-[0.3em] text-amber-300/80">Buy phase</p>
            <h2 className="mt-1 text-2xl font-semibold text-white">Loadout</h2>
            <p className="mt-2 text-sm text-slate-300">
              Round {round.roundNumber} · ${round.money} · freeze {Math.ceil(round.freezeLeft)}s ·{" "}
              {round.localTeam === "attack" ? "Vesper attack" : "Aegis defend"}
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
        {round.teamSwitchLeft > 0 ? (
          <button
            className="mt-3 w-full rounded border border-amber-400/40 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-400/10"
            onClick={onSwitchTeam}
            type="button"
          >
            Switch team ({round.teamSwitchLeft} left this half)
          </button>
        ) : null}
        <p className="mt-4 text-[10px] uppercase tracking-widest text-slate-500">Weapons</p>
        <ul className="mt-2 space-y-2">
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
                  {have ? "Owned" : "Buy"}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[10px] uppercase tracking-widest text-slate-500">Equipment</p>
        <ul className="mt-2 space-y-2">
          {EQUIPMENT.map((item) => {
            const price = equipPrices[item.id];
            const have = item.id === "armor" ? round.hasArmor : round.hasDefuseKit;
            const afford = round.money >= price;
            return (
              <li
                key={item.id}
                className="flex items-center justify-between rounded border border-white/10 bg-[#0f1319] px-3 py-2"
              >
                <div>
                  <p className="font-medium text-slate-100">{item.name}</p>
                  <p className="text-xs text-slate-400">{have ? "Owned" : `$${price}`}</p>
                </div>
                <button
                  className="rounded bg-sky-400 px-3 py-1 text-xs font-semibold text-black disabled:opacity-40"
                  disabled={have || !afford}
                  onClick={() => onBuyEquipment(item.id)}
                  type="button"
                >
                  {have ? "Owned" : "Buy"}
                </button>
              </li>
            );
          })}
        </ul>
        <p className="mt-4 text-[10px] uppercase tracking-widest text-slate-500">Grenades</p>
        <ul className="mt-2 space-y-2">
          {GRENADE_SHOP.map((item) => {
            const count = tactical?.counts[item.id] ?? 0;
            const full = count >= item.max;
            const afford = round.money >= item.price;
            return (
              <li
                key={item.id}
                className="flex items-center justify-between rounded border border-white/10 bg-[#0f1319] px-3 py-2"
              >
                <div>
                  <p className="font-medium text-slate-100">{item.name}</p>
                  <p className="text-xs text-slate-400">
                    Carrying {count}/{item.max} · ${item.price}
                  </p>
                </div>
                <button
                  className="rounded bg-emerald-400 px-3 py-1 text-xs font-semibold text-black disabled:opacity-40"
                  disabled={full || !afford}
                  onClick={() => onBuyGrenade(item.id)}
                  type="button"
                >
                  {full ? "Full" : "Buy"}
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}