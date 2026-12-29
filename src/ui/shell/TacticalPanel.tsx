import type { ReactNode } from "react";

interface TacticalPanelProps {
  children: ReactNode;
  className?: string;
  wide?: boolean;
}

export function TacticalPanel({ children, className = "", wide = false }: TacticalPanelProps) {
  return (
    <div
      className={`relative border border-[#2a3344] bg-[#0d1118]/94 shadow-[0_0_0_1px_rgba(0,0,0,0.6),inset_0_1px_0_rgba(255,255,255,0.04)] backdrop-blur-sm ${
        wide ? "max-w-3xl" : "max-w-xl"
      } w-full ${className}`}
    >
      <div className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-[#c9a227]/40 to-transparent" />
      {children}
    </div>
  );
}

export function MenuShell({ children }: { children: ReactNode }) {
  return (
    <div className="absolute inset-0 z-20 flex bg-[#06080c]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_20%_0%,rgba(201,162,39,0.12),transparent_55%),radial-gradient(ellipse_at_80%_100%,rgba(66,92,122,0.14),transparent_50%)]" />
      <div className="relative flex w-full flex-col lg:flex-row">
        {children}
      </div>
    </div>
  );
}