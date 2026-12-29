import type { DamageIndicatorState, GameSettings, HudState, RadarState } from "../../shared/types";

export function Crosshair({ combat }: { combat: HudState["combat"] }) {
  const confirm = combat?.hitConfirm;
  const kill = combat?.killed;
  const head = combat?.headshot;
  const color = kill ? "#f87171" : head ? "#f5d565" : confirm ? "#f8fafc" : "rgba(251, 236, 200, 0.92)";
  return (
    <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2">
      <div className="relative h-5 w-5">
        <span
          className="absolute left-1/2 top-0 h-2 w-px -translate-x-1/2 transition-colors duration-75"
          style={{ backgroundColor: color }}
        />
        <span
          className="absolute bottom-0 left-1/2 h-2 w-px -translate-x-1/2 transition-colors duration-75"
          style={{ backgroundColor: color }}
        />
        <span
          className="absolute left-0 top-1/2 h-px w-2 -translate-y-1/2 transition-colors duration-75"
          style={{ backgroundColor: color }}
        />
        <span
          className="absolute right-0 top-1/2 h-px w-2 -translate-y-1/2 transition-colors duration-75"
          style={{ backgroundColor: color }}
        />
        <span className="absolute left-1/2 top-1/2 h-0.5 w-0.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-black/40" />
      </div>
    </div>
  );
}

export function VitalsPanel({ combat }: { combat: NonNullable<HudState["combat"]> }) {
  const hp = combat.alive ? combat.health : 0;
  const ar = combat.alive ? combat.armor : 0;
  return (
    <div className="absolute bottom-6 left-6 min-w-[10rem] border border-[#2a3344]/90 bg-[#0a0e14]/75 px-3 py-2 font-mono text-slate-100 backdrop-blur-[2px]">
      <div
        className="flex items-end gap-3"
      >
        <div>
          <p className="text-[9px] tracking-[0.22em] text-[#c9a227]/85">HP</p>
          <p className="text-2xl font-semibold leading-none tabular-nums">{hp}</p>
        </div>
        <div>
          <p className="text-[9px] tracking-[0.22em] text-[#6b9ec8]/90">AR</p>
          <p className="text-lg font-medium leading-none tabular-nums text-sky-100">{ar}</p>
        </div>
      </div>
      <div
        className="mt-2 h-1 w-full overflow-hidden bg-[#1a2230]"
      >
        <div
          className="h-full bg-gradient-to-r from-[#8b1e1e] via-[#c9a227] to-[#d4d4d4] transition-all duration-200"
          style={{ width: `${Math.max(0, Math.min(100, hp))}%` }}
        />
      </div>
      {combat.spawnProtected ? <p className="mt-1 text-[10px] uppercase tracking-wider text-sky-300/90">Spawn shield</p> : null}
    </div>
  );
}

export function TacticalPanel({ tactical }: { tactical: NonNullable<HudState["tactical"]> }) {
  const rows = [
    { id: "frag", label: "F4" },
    { id: "flash", label: "F5" },
    { id: "smoke", label: "F6" },
    { id: "decoy", label: "F7" },
    { id: "incendiary", label: "F8" },
  ] as const;
  return (
    <div className="absolute bottom-24 right-6 font-mono text-[10px] uppercase tracking-wider text-slate-300">
      <p className="text-[9px] text-slate-500">Tactical · V throw</p>
      <ul className="mt-1 space-y-0.5">
        {rows.map((row) => {
          const count = tactical.counts[row.id] ?? 0;
          const active = tactical.selected === row.id;
          return (
            <li
              key={row.id}
              className={active ? "text-amber-300" : count <= 0 ? "text-slate-600" : "text-slate-400"}
            >
              {row.label} {row.id} ×{count}
              {tactical.throwing && active ? ` · ${Math.round(tactical.throwProgress * 100)}%` : ""}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AmmoPanel({ weapon }: { weapon: NonNullable<HudState["weapon"]> }) {
  return (
    <div
      className="absolute bottom-6 right-6 border border-[#2a3344]/90 bg-[#0a0e14]/75 px-3 py-2 text-right font-mono text-slate-100 backdrop-blur-[2px]"
    >
      <WeaponBadge slot={weapon.id === "kestrel" ? 1 : 2} name={weapon.name} />
      <p className="mt-1 text-2xl font-semibold tabular-nums">
        {weapon.magazine}
        <span className="ml-1 text-base font-normal text-slate-500">/ {weapon.reserve}</span>
      </p>
      {weapon.reloading ? <p className="text-[10px] uppercase tracking-[0.18em] text-[#c9a227]">Reloading</p> : null}
    </div>
  );
}

function WeaponBadge({ slot, name }: { slot: number; name: string }) {
  return (
    <div className="flex items-center justify-end gap-2">
      <span className="text-[10px] uppercase tracking-[0.2em] text-slate-400">{name}</span>
      <span className="flex h-5 w-5 items-center justify-center border border-[#3d4a61] text-[10px] text-[#c9a227]">
        {slot}
      </span>
    </div>
  );
}

export function MatchBanner({ hud }: { hud: HudState }) {
  if (hud.round) {
    const r = hud.round;
    return (
      <div className="absolute left-1/2 top-5 -translate-x-1/2 border border-[#2a3344]/80 bg-[#0a0e14]/70 px-4 py-1.5 text-center font-mono text-[11px] uppercase tracking-[0.2em] text-[#e8d5a8]">
        <div>
          R{r.roundNumber} · VES {r.attackRounds} · AEG {r.defendRounds}
        </div>
        <div className="mt-0.5 text-[10px] tracking-[0.16em] text-slate-400">
          {r.roundBanner
            ? r.roundBanner
            : r.phase === "freeze"
              ? `Buy ${Math.ceil(r.freezeLeft)}s`
              : r.chargePlanted
                ? `Fuse ${formatClock(r.fuseLeft ?? 0)} · ${r.chargeSiteName}`
                : r.bombDropped
                  ? `Charge dropped · Round ${formatClock(r.roundTimeLeft)}`
                  : r.bombCarrierName
                    ? `Carrier: ${r.bombCarrierName} · ${formatClock(r.roundTimeLeft)}`
                    : `Round ${formatClock(r.roundTimeLeft)}`}
        </div>
        {r.spectator ? (
          <div className="mt-1 text-[9px] normal-case tracking-normal text-sky-300/90">
            Spectating — shoot to cycle teammates
          </div>
        ) : null}
      </div>
    );
  }
  if (!hud.match) {
    return null;
  }
  const m = hud.match;
  return (
    <p className="absolute left-1/2 top-5 -translate-x-1/2 border border-[#2a3344]/80 bg-[#0a0e14]/70 px-4 py-1.5 font-mono text-[11px] uppercase tracking-[0.2em] text-[#e8d5a8]">
      {m.kind === "ffa"
        ? `FFA ${formatClock(m.timeLeft)}`
        : `TDM ${formatClock(m.timeLeft)} · VES ${
            m.teamScores.find((t) => t.team === "attack")?.kills ?? 0
          } · AEG ${m.teamScores.find((t) => t.team === "defend")?.kills ?? 0}`}
    </p>
  );
}

export function KillFeedPanel({ entries }: { entries: HudState["combat"] extends null ? never : NonNullable<HudState["combat"]>["killFeed"] }) {
  if (!entries.length) {
    return null;
  }
  return (
    <div
      className="absolute right-5 top-16 space-y-1 text-right font-mono text-[11px] text-slate-100"
    >
      {entries.map((entry, index) => (
        <div
          key={`${entry.attackerName}-${entry.victimName}-${index}`}
          className="border border-[#2a3344]/70 bg-[#0a0e14]/70 px-2 py-1"
        >
          <span className="text-slate-200">{entry.attackerName}</span>{" "}
          <span className="text-[#c9a227]/90">[{entry.weaponId}{entry.headshot ? " HS" : ""}]</span>{" "}
          <span className="text-slate-300">{entry.victimName}</span>
        </div>
      ))}
    </div>
  );
}

export function RadarPanel({ radar }: { radar: RadarState }) {
  const size = 132;
  const cx = size / 2;
  return (
    <div className="absolute bottom-6 left-[11.5rem] border border-[#2a3344]/90 bg-[#0a0e14]/78 backdrop-blur-[2px]">
      <div className="border-b border-[#2a3344]/80 px-2 py-0.5 text-[9px] uppercase tracking-[0.24em] text-slate-500">
        Radar
      </div>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="block">
        <rect x={0} y={0} width={size} height={size} fill="#080b10" />
        <circle cx={cx} cy={cx} r={cx - 4} fill="none" stroke="#1e2736" strokeWidth={1} />
        <circle cx={cx} cy={cx} r={(cx - 4) * 0.5} fill="none" stroke="#1e2736" strokeWidth={0.5} />
        <line x1={cx} y1={4} x2={cx} y2={size - 4} stroke="#1e2736" strokeWidth={0.5} />
        <line x1={4} y1={cx} x2={size - 4} y2={cx} stroke="#1e2736" strokeWidth={0.5} />
        {radar.blips.map((blip, index) => {
          if (!blip.alive && !blip.local) {
            return null;
          }
          const scale = (cx - 8) / radar.range;
          const rx = blip.x * Math.cos(-radar.yaw) - blip.z * Math.sin(-radar.yaw);
          const rz = blip.x * Math.sin(-radar.yaw) + blip.z * Math.cos(-radar.yaw);
          const px = cx + rx * scale;
          const py = cx - rz * scale;
          if (px < 4 || py < 4 || px > size - 4 || py > size - 4) {
            return null;
          }
          const fill = blip.local ? "#f8fafc" : blip.team === "attack" ? "#c9a227" : "#6b9ec8";
          return <circle key={`${blip.x}-${blip.z}-${index}`} cx={px} cy={py} r={blip.local ? 3 : 2.5} fill={fill} />;
        })}
        <polygon
          points={`${cx},${cx - 6} ${cx - 4},${cx + 4} ${cx + 4},${cx + 4}`}
          fill="#c9a227"
          opacity={0.9}
        />
      </svg>
    </div>
  );
}

export function DamageIndicator({ indicator }: { indicator: DamageIndicatorState }) {
  const deg = (indicator.angle * 180) / Math.PI;
  const opacity = 0.25 + indicator.strength * 0.55;
  return (
    <div
      className="pointer-events-none absolute inset-0"
      style={{
        background: `conic-gradient(from ${deg - 28}deg at 50% 50%, rgba(220, 60, 60, ${opacity}) 0deg, transparent 56deg, transparent 360deg)`,
      }}
    />
  );
}

export function PerfStrip({ hud, settings }: { hud: HudState; settings: GameSettings }) {
  if (!settings.hudShowFps && !settings.hudShowLatency && !settings.showPerf) {
    return null;
  }
  return (
    <div className="absolute left-4 top-4 flex gap-3 font-mono text-[10px] uppercase tracking-wider text-slate-400">
      {settings.hudShowFps ? <span>{Math.round(hud.fps)} fps</span> : null}
      {settings.hudShowLatency ? <span>{hud.pingMs === 0 ? "local 0ms" : `${hud.pingMs}ms`}</span> : null}
      {settings.showPerf ? (
        <span className="hidden sm:inline">
          {hud.cpuFrameMs.toFixed(1)}ms · {hud.drawCalls} dc · p95{" "}
          {(hud.perf?.frameTimeP95Ms ?? hud.frameMs).toFixed(0)}ms
        </span>
      ) : null}
    </div>
  );
}

function formatClock(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(whole / 60);
  const s = whole % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}
