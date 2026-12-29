interface MainMenuProps {
  onDeathmatch: () => void;
  onRounds: () => void;
  onSettings: () => void;
  loading: boolean;
  error: string | null;
}

export function MainMenu({ onDeathmatch, onRounds, onSettings, loading, error }: MainMenuProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-[radial-gradient(circle_at_top,_#243044,_#0c0e12_58%)]">
      <div className="w-full max-w-xl px-8">
        <p className="mb-2 text-xs uppercase tracking-[0.35em] text-amber-300/80">Original tactical FPS</p>
        <h1 className="text-6xl font-semibold tracking-tight text-white">Breachline</h1>
        <p className="mt-4 max-w-md text-sm leading-6 text-slate-300">
          Foundry deathmatch and Sirocco round play with buy phases, the Relay charge objective, and full tactical
          production visuals.
        </p>

        <div className="mt-8 flex flex-wrap gap-3">
          <button
            className="rounded bg-amber-400 px-6 py-3 text-sm font-semibold text-black hover:bg-amber-300 disabled:opacity-60"
            onClick={onDeathmatch}
            disabled={loading}
            type="button"
          >
            Deathmatch
          </button>
          <button
            className="rounded border border-amber-400/40 px-6 py-3 text-sm font-semibold text-amber-100 hover:bg-amber-400/10 disabled:opacity-60"
            onClick={onRounds}
            disabled={loading}
            type="button"
          >
            Round game
          </button>
          <button
            className="rounded border border-white/20 px-6 py-3 text-sm text-slate-100 hover:bg-white/10"
            onClick={onSettings}
            type="button"
          >
            Settings
          </button>
        </div>

        {error ? <p className="mt-4 text-sm text-red-300">{error}</p> : null}

        <dl className="mt-10 grid grid-cols-2 gap-3 text-xs text-slate-400">
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Move</dt>
            <dd>WASD</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Look</dt>
            <dd>Mouse, click to capture</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Scoreboard</dt>
            <dd>Hold Tab</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Fire / Reload</dt>
            <dd>Mouse 1 / R</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Weapons / Pause</dt>
            <dd>1 and 2 / Esc</dd>
          </div>
          <div>
            <dt className="uppercase tracking-wider text-slate-500">Jump / Crouch</dt>
            <dd>Space / Ctrl</dd>
          </div>
        </dl>
      </div>
    </div>
  );
}
