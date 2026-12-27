interface PauseMenuProps {
  onResume: () => void;
  onSettings: () => void;
  onQuit: () => void;
}

export function PauseMenu({ onResume, onSettings, onQuit }: PauseMenuProps) {
  return (
    <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/55">
      <div className="w-80 rounded-xl border border-white/10 bg-[#141820] p-6">
        <h2 className="mb-5 text-2xl font-semibold text-white">Paused</h2>
        <div className="flex flex-col gap-2">
          <button
            className="rounded bg-amber-400 px-4 py-2 text-sm font-semibold text-black"
            onClick={onResume}
            type="button"
          >
            Resume
          </button>
          <button
            className="rounded border border-white/15 px-4 py-2 text-sm text-slate-100"
            onClick={onSettings}
            type="button"
          >
            Settings
          </button>
          <button
            className="rounded border border-white/15 px-4 py-2 text-sm text-slate-100"
            onClick={onQuit}
            type="button"
          >
            Leave range
          </button>
        </div>
      </div>
    </div>
  );
}
