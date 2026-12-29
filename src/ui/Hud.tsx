import type { GameSettings, HudState } from "../shared/types";
import { Scoreboard } from "./Scoreboard";

interface HudProps {
  hud: HudState | null;
  settings: GameSettings;
  locked: boolean;
  paused: boolean;
}

export function Hud({ hud, settings, locked, paused }: HudProps) {
  return (
    <div className="pointer-events-none absolute inset-0 z-10">
      <div className="absolute left-1/2 top-1/2 h-4 w-4 -translate-x-1/2 -translate-y-1/2">
        <span className="absolute left-1/2 top-0 h-4 w-px -translate-x-1/2 bg-amber-200/90" />
        <span className="absolute left-0 top-1/2 h-px w-4 -translate-y-1/2 bg-amber-200/90" />
      </div>

      {!locked && !paused ? (
        <div className="absolute bottom-10 left-1/2 -translate-x-1/2 rounded bg-black/55 px-4 py-2 text-sm text-slate-100">
          Click the view to capture the mouse
        </div>
      ) : null}

      {hud?.combat?.hitConfirm ? (
        <div className="absolute left-1/2 top-1/2 h-6 w-6 -translate-x-1/2 -translate-y-1/2">
          <span
            className={`absolute left-1/2 top-0 h-6 w-0.5 -translate-x-1/2 ${
              hud.combat.killed ? "bg-red-400" : hud.combat.headshot ? "bg-amber-300" : "bg-white"
            }`}
          />
          <span
            className={`absolute left-0 top-1/2 h-0.5 w-6 -translate-y-1/2 ${
              hud.combat.killed ? "bg-red-400" : hud.combat.headshot ? "bg-amber-300" : "bg-white"
            }`}
          />
        </div>
      ) : null}

      {hud?.round ? (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-black/50 px-3 py-1 text-center font-mono text-xs uppercase tracking-[0.18em] text-amber-100">
          <div>
            ROUND {hud.round.roundNumber} · Vesper {hud.round.attackRounds} · Aegis {hud.round.defendRounds}
          </div>
          <div className="mt-1 text-[10px] tracking-[0.16em] text-slate-300">
            {hud.round.phase === "freeze"
              ? `Buy ${Math.ceil(hud.round.freezeLeft)}s · $${hud.round.money}`
              : hud.round.chargePlanted
                ? `Charge ${hud.round.chargeSiteName} · fuse ${formatTime(hud.round.fuseLeft ?? 0)}`
                : `Live ${formatTime(hud.round.roundTimeLeft)}`}
          </div>
        </div>
      ) : hud?.match ? (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-black/50 px-3 py-1 text-center font-mono text-xs uppercase tracking-[0.18em] text-amber-100">
          <div>
            {hud.match.kind === "ffa"
              ? `FFA · ${formatTime(hud.match.timeLeft)} · ${hud.match.localKills}/${hud.match.localDeaths}`
              : `TDM · ${formatTime(hud.match.timeLeft)} · Vesper ${
                  hud.match.teamScores.find((entry) => entry.team === "attack")?.kills ?? 0
                } · Aegis ${hud.match.teamScores.find((entry) => entry.team === "defend")?.kills ?? 0}`}
          </div>
          {hud.bots ? (
            <div className="mt-1 text-[10px] tracking-[0.16em] text-slate-300">
              Bots {hud.bots.active}/{hud.bots.total} · {hud.bots.difficulty}
            </div>
          ) : null}
        </div>
      ) : hud?.bots ? (
        <div className="absolute left-1/2 top-4 -translate-x-1/2 rounded bg-black/50 px-3 py-1 font-mono text-xs uppercase tracking-[0.18em] text-amber-100">
          Bots {hud.bots.active}/{hud.bots.total} · {hud.bots.difficulty}
        </div>
      ) : null}

      {hud?.match?.phase === "countdown" ? (
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 text-5xl font-semibold text-amber-200">
          {Math.max(1, Math.ceil(hud.match.countdown))}
        </div>
      ) : null}

      {hud?.round?.phase === "freeze" ? (
        <div className="absolute left-1/2 top-1/3 -translate-x-1/2 text-center">
          <div className="text-4xl font-semibold text-amber-200">{Math.max(1, Math.ceil(hud.round.freezeLeft))}</div>
          <p className="mt-2 text-sm text-slate-300">Buy phase — press B</p>
        </div>
      ) : null}

      {hud?.round?.interactHint && hud.round.phase === "live" ? (
        <div className="absolute bottom-24 left-1/2 -translate-x-1/2 rounded bg-black/55 px-3 py-1 text-xs text-slate-200">
          {hud.round.interactHint}
          {hud.round.plantProgress > 0 && !hud.round.chargePlanted
            ? ` · ${Math.round(hud.round.plantProgress * 100)}%`
            : ""}
          {hud.round.defuseProgress > 0 ? ` · ${Math.round(hud.round.defuseProgress * 100)}%` : ""}
        </div>
      ) : null}

      {hud?.scoreboard && hud.match && hud.match.phase !== "ended" ? <Scoreboard match={hud.match} /> : null}

      {hud?.combat ? (
        <div className="absolute bottom-6 left-6 rounded bg-black/50 px-4 py-2 font-mono text-slate-100">
          <div className="text-xs uppercase tracking-[0.2em] text-amber-200/80">Vitals</div>
          <div className="text-2xl font-semibold">
            {hud.combat.alive ? hud.combat.health : 0} HP
            <span className="ml-3 text-base text-sky-200">AR {hud.combat.alive ? hud.combat.armor : 0}</span>
          </div>
          {hud.combat.spawnProtected ? <div className="text-xs text-sky-200">Spawn protection</div> : null}
          {!hud.combat.alive ? (
            <div className="text-xs text-red-300">{hud.round ? "Dead — wait for next round" : "Dead — respawning"}</div>
          ) : null}
        </div>
      ) : null}

      {hud?.combat?.killFeed.length ? (
        <div className="absolute right-6 top-6 space-y-1 text-right font-mono text-xs text-slate-100">
          {hud.combat.killFeed.map((entry, index) => (
            <div key={`${entry.attackerName}-${entry.victimName}-${index}`} className="rounded bg-black/50 px-2 py-1">
              {entry.attackerName} [{entry.weaponId}
              {entry.headshot ? " HS" : ""}] {entry.victimName}
            </div>
          ))}
        </div>
      ) : null}

      {hud?.weapon ? (
        <div className="absolute bottom-6 right-6 rounded bg-black/50 px-4 py-2 text-right font-mono text-slate-100">
          <div className="text-xs uppercase tracking-[0.2em] text-amber-200/80">{hud.weapon.name}</div>
          <div className="text-2xl font-semibold">
            {hud.weapon.magazine}
            <span className="text-base text-slate-400"> / {hud.weapon.reserve}</span>
          </div>
          {hud.weapon.reloading ? <div className="text-xs text-amber-200">Reloading</div> : null}
        </div>
      ) : null}

      {settings.showPerf && hud ? (
        <div className="absolute left-4 top-4 rounded bg-black/50 px-3 py-2 font-mono text-xs leading-5 text-slate-200">
          <div>
            {hud.fps.toFixed(0)} FPS · {hud.frameMs.toFixed(1)} ms · {hud.backend}
          </div>
          <div>
            {hud.mapName} · tick {hud.tick} · {hud.snapshot.stance}
            {hud.snapshot.grounded ? "" : " · air"}
          </div>
          <div>
            spd {hud.snapshot.speed.toFixed(2)} m/s · pos {hud.snapshot.position.x.toFixed(1)}{" "}
            {hud.snapshot.position.y.toFixed(1)} {hud.snapshot.position.z.toFixed(1)}
          </div>
          <div>
            caps webgpu {hud.webgpu ? "yes" : "no"} · webgl2 {hud.webgl2 ? "yes" : "no"}
          </div>
          <div>
            cpu {hud.cpuFrameMs.toFixed(1)} ms · sim {hud.cpuSimMs.toFixed(1)} · draw {hud.cpuRenderMs.toFixed(1)}
          </div>
          <div>
            calls {hud.drawCalls} · tris {hud.triangles} · pr {hud.pixelRatio.toFixed(2)}
          </div>
          <div>
            gpu {hud.gpuMs === null ? "n/a" : `${hud.gpuMs.toFixed(1)} ms`}
            {hud.fallbackReason ? ` · ${hud.fallbackReason}` : ""}
          </div>
          <div>footsteps {hud.snapshot.footsteps}</div>
        </div>
      ) : null}
    </div>
  );
}

function formatTime(seconds: number): string {
  const whole = Math.max(0, Math.ceil(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${rest.toString().padStart(2, "0")}`;
}
