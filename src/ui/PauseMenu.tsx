import { TacticalPanel } from "./shell/TacticalPanel";

interface PauseMenuProps {
  onResume: () => void;
  onRestart: () => void;
  onSettings: () => void;
  onQuit: () => void;
}

export function PauseMenu({ onResume, onRestart, onSettings, onQuit }: PauseMenuProps) {
  return (
    <div
      className="absolute inset-0 z-30 flex items-center justify-center bg-black/65 p-6"
    >
      <TacticalPanel className="w-full max-w-sm p-6">
        <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Paused</p>
        <h2 className="mt-2 text-2xl font-semibold tracking-wide text-[#e8d5a8]">Match halted</h2>
        <div
          className="mt-6 grid gap-2"
        >
          <PauseButton primary label="Resume" onClick={onResume} />
          <PauseButton label="Restart match" onClick={onRestart} />
          <PauseButton label="Settings" onClick={onSettings} />
          <PauseButton label="Main menu" onClick={onQuit} />
        </div>
      </TacticalPanel>
    </div>
  );
}

function PauseButton({
  label,
  primary,
  onClick,
}: {
  label: string;
  primary?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      className={`border px-4 py-2.5 text-left text-sm font-semibold uppercase tracking-[0.14em] ${
        primary
          ? "border-[#c9a227]/50 bg-[#c9a227]/12 text-[#f4e8c8]"
          : "border-[#2a3344] text-slate-200 hover:bg-[#121820]"
      }`}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

