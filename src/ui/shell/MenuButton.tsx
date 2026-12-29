interface MenuButtonProps {
  label: string;
  hint?: string;
  primary?: boolean;
  disabled?: boolean;
  onClick: () => void;
}

export function MenuButton({ label, hint, primary, disabled, onClick }: MenuButtonProps) {
  return (
    <button
      className={`group flex w-full items-center justify-between border px-4 py-3 text-left transition-colors duration-150 ${
        primary
          ? "border-[#c9a227]/50 bg-[#c9a227]/12 text-[#f4e8c8] hover:bg-[#c9a227]/20"
          : "border-[#2a3344] bg-[#0a0e14]/80 text-slate-200 hover:border-[#3d4a61] hover:bg-[#121820]"
      } disabled:cursor-not-allowed disabled:opacity-45`}
      disabled={disabled}
      onClick={onClick}
      type="button"
    >
      <span className="text-sm font-semibold tracking-[0.12em] uppercase">{label}</span>
      {hint ? (
        <span className="text-[10px] tracking-wider text-slate-500 group-hover:text-slate-400">{hint}</span>
      ) : null}
    </button>
  );
}