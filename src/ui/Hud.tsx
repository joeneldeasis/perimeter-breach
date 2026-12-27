import type { GameSettings, HudState } from "../shared/types";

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
          <div>footsteps {hud.snapshot.footsteps}</div>
        </div>
      ) : null}
    </div>
  );
}
