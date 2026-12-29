import type { GameSettings, HudState } from "../shared/types";
import { Scoreboard } from "./Scoreboard";
import {
  AmmoPanel,
  Crosshair,
  DamageIndicator,
  KillFeedPanel,
  MatchBanner,
  PerfStrip,
  RadarPanel,
  TacticalPanel,
  VitalsPanel,
} from "./hud/HudComponents";
import { PerformanceOverlayPanel } from "./hud/PerformanceOverlay";

interface HudProps {
  hud: HudState | null;
  settings: GameSettings;
  locked: boolean;
  paused: boolean;
}

export function Hud({ hud, settings, locked, paused }: HudProps) {
  if (!hud) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-0 z-10 select-none">
      <Crosshair combat={hud.combat} />

      {hud.combat?.damageIndicator ? <DamageIndicator indicator={hud.combat.damageIndicator} /> : null}

      <MatchBanner hud={hud} />
      <PerfStrip hud={hud} settings={settings} />
      <PerformanceOverlayPanel hud={hud} settings={settings} />

      {hud.round?.phase === "freeze" ? (
        <HudBanner freeze={Math.ceil(hud.round.freezeLeft)} />
      ) : null}

      {hud.match?.phase === "countdown" ? (
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 font-mono text-5xl font-semibold text-[#c9a227]">
          {Math.max(1, Math.ceil(hud.match.countdown))}
        </div>
      ) : null}

      {hud.scoreboard && hud.match && hud.match.phase !== "ended" ? <Scoreboard match={hud.match} /> : null}

      {hud.combat ? <VitalsPanel combat={hud.combat} /> : null}
      {hud.radar ? <RadarPanel radar={hud.radar} /> : null}
      {hud.weapon ? <AmmoPanel weapon={hud.weapon} /> : null}
      {hud.tactical ? <TacticalPanel tactical={hud.tactical} /> : null}
      {hud.combat?.killFeed.length ? <KillFeedPanel entries={hud.combat.killFeed} /> : null}

      {!hud.combat?.alive && hud.combat ? (
        <div className="absolute bottom-28 left-6 text-[11px] uppercase tracking-[0.2em] text-red-300/90">
          {hud.round ? "Eliminated — round in progress" : "Eliminated — respawning"}
        </div>
      ) : null}

      {hud.round?.interactHint && hud.round.phase === "live" ? (
        <div className="absolute bottom-28 left-1/2 max-w-md -translate-x-1/2 border border-[#2a3344]/80 bg-[#0a0e14]/75 px-3 py-1 text-center text-[11px] text-slate-300">
          {hud.round.interactHint}
        </div>
      ) : null}

      {!locked && !paused ? (
        <HudBanner message="Click to engage" subtle />
      ) : null}
    </div>
  );
}

function HudBanner({ freeze, message, subtle }: { freeze?: number; message?: string; subtle?: boolean }) {
  return (
    <div
      className={`absolute left-1/2 -translate-x-1/2 border border-[#2a3344]/80 bg-[#0a0e14]/80 px-4 py-2 font-mono text-xs uppercase tracking-[0.18em] text-slate-200 ${
        subtle ? "bottom-10" : "top-1/3"
      }`}
    >
      {freeze !== undefined ? `Buy phase ${freeze}s — press B` : message}
    </div>
  );
}