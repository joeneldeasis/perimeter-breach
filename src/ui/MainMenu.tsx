import { MenuButton } from "./shell/MenuButton";
import { MenuShell, TacticalPanel } from "./shell/TacticalPanel";

export type MainMenuView =
  | "root"
  | "play"
  | "offline"
  | "multiplayer"
  | "controls"
  | "credits";

interface MainMenuProps {
  view: MainMenuView;
  onView: (view: MainMenuView) => void;
  onQuickDeathmatch: () => void;
  onOfflineDeathmatch: () => void;
  onOfflineRounds: () => void;
  onShootingRange: () => void;
  onMultiplayerLobby: () => void;
  onSettings: () => void;
  loading: boolean;
  error: string | null;
}

export function MainMenu({
  view,
  onView,
  onQuickDeathmatch,
  onOfflineDeathmatch,
  onOfflineRounds,
  onShootingRange,
  onMultiplayerLobby,
  onSettings,
  loading,
  error,
}: MainMenuProps) {
  return (
    <MenuShell>
      <aside className="flex flex-1 flex-col justify-between border-r border-[#1a2230] p-8 lg:max-w-md">
        <div
          className=""
        >
          <p className="text-[10px] font-medium tracking-[0.45em] text-[#c9a227]/80">TACTICAL FPS</p>
          <h1 className="mt-3 text-5xl font-semibold tracking-tight text-[#f4f0e6] sm:text-6xl">Perimeter Breach</h1>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-slate-400">
            Precision movement, readable gunplay, and production visuals tuned for competitive offline play.
          </p>
        </div>
        <p className="text-[10px] uppercase tracking-[0.3em] text-slate-600">Phase 12 competitive · v0.1</p>
      </aside>

      <main className="flex flex-1 items-center justify-center p-6 sm:p-10">
        <TacticalPanel className="p-6 sm:p-8">
          {view === "root" ? (
            <RootNav
              loading={loading}
              onPlay={() => onView("play")}
              onOffline={() => onView("offline")}
              onMultiplayer={() => onView("multiplayer")}
              onSettings={onSettings}
              onControls={() => onView("controls")}
              onCredits={() => onView("credits")}
            />
          ) : null}
          {view === "play" ? (
            <PlayNav onBack={() => onView("root")} onQuick={onQuickDeathmatch} loading={loading} />
          ) : null}
          {view === "offline" ? (
            <OfflineNav
              onBack={() => onView("root")}
              onDeathmatch={onOfflineDeathmatch}
              onRounds={onOfflineRounds}
              onShootingRange={onShootingRange}
              loading={loading}
            />
          ) : null}
          {view === "multiplayer" ? (
            <MultiplayerPanel onBack={() => onView("root")} onEnter={onMultiplayerLobby} />
          ) : null}
          {view === "controls" ? <ControlsPanel onBack={() => onView("root")} /> : null}
          {view === "credits" ? <CreditsPanel onBack={() => onView("root")} /> : null}
          {error ? <p className="mt-4 text-sm text-red-300/90">{error}</p> : null}
        </TacticalPanel>
      </main>
    </MenuShell>
  );
}

function RootNav({
  loading,
  onPlay,
  onOffline,
  onMultiplayer,
  onSettings,
  onControls,
  onCredits,
}: {
  loading: boolean;
  onPlay: () => void;
  onOffline: () => void;
  onMultiplayer: () => void;
  onSettings: () => void;
  onControls: () => void;
  onCredits: () => void;
}) {
  return (
    <div className="space-y-2">
      <p className="mb-4 text-[10px] uppercase tracking-[0.35em] text-slate-500">Main menu</p>
      <MenuButton primary label="Play" hint="Quick start" disabled={loading} onClick={onPlay} />
      <MenuButton label="Offline match" hint="Configure" disabled={loading} onClick={onOffline} />
      <MenuButton label="Multiplayer" hint="Colyseus" onClick={onMultiplayer} />
      <div className="grid grid-cols-1 gap-2 pt-2 sm:grid-cols-2">
        <MenuButton label="Settings" onClick={onSettings} />
        <MenuButton label="Controls" onClick={onControls} />
      </div>
      <MenuButton label="Credits" onClick={onCredits} />
    </div>
  );
}

function PlayNav({
  onBack,
  onQuick,
  loading,
}: {
  onBack: () => void;
  onQuick: () => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-2">
      <Header title="Play" onBack={onBack} />
      <p className="mb-3 text-sm text-slate-400">Jump into the default Foundry team deathmatch with ten bots.</p>
      <MenuButton primary label="Quick match" hint="Foundry TDM" disabled={loading} onClick={onQuick} />
    </div>
  );
}

function OfflineNav({
  onBack,
  onDeathmatch,
  onRounds,
  onShootingRange,
  loading,
}: {
  onBack: () => void;
  onDeathmatch: () => void;
  onRounds: () => void;
  onShootingRange: () => void;
  loading: boolean;
}) {
  return (
    <div className="space-y-2">
      <Header title="Offline match" onBack={onBack} />
      <MenuButton primary label="Deathmatch" hint="Foundry" disabled={loading} onClick={onDeathmatch} />
      <MenuButton label="Round game" hint="Sirocco" disabled={loading} onClick={onRounds} />
      <MenuButton label="Shooting range" hint="Full arsenal" disabled={loading} onClick={onShootingRange} />
    </div>
  );
}

function MultiplayerPanel({ onBack, onEnter }: { onBack: () => void; onEnter: () => void }) {
  return (
    <div className="">
      <Header title="Multiplayer" onBack={onBack} />
      <p className="text-sm leading-relaxed text-slate-300">
        Online deathmatch uses an authoritative Colyseus server. Start the Node server with npm run dev:server, then
        join a room. Offline modes are unchanged.
      </p>
      <div className="mt-4">
        <MenuButton primary label="Find match" onClick={onEnter} />
      </div>
    </div>
  );
}

function ControlsPanel({ onBack }: { onBack: () => void }) {
  const rows = [
    ["Movement", "W A S D"],
    ["Jump / Crouch", "Space / Ctrl"],
    ["Walk", "Shift"],
    ["Fire / Aim / Reload", "Mouse 1 / 2 / R"],
    ["Weapons / Drop", "1 / 2 / 3 · G"],
    ["Scoreboard", "Hold Tab"],
    ["Pause", "Esc"],
    ["Use / Plant", "Hold E"],
    ["Buy menu", "B (round freeze)"],
  ];
  return (
    <div
      className=""
    >
      <Header title="Controls" onBack={onBack} />
      <p className="mb-4 text-xs text-slate-500">Defaults — customize bindings in Settings.</p>
      <dl className="grid gap-2 font-mono text-sm">
        {rows.map(([action, keys]) => (
          <div
            key={action}
            className="flex items-center justify-between border border-[#1e2736] bg-[#0a0e14]/60 px-3 py-2"
          >
            <dt className="text-slate-400">{action}</dt>
            <dd className="text-[#e8d5a8]">{keys}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function CreditsPanel({ onBack }: { onBack: () => void }) {
  return (
    <div
      className=""
    >
      <Header title="Credits" onBack={onBack} />
      <ul className="space-y-3 text-sm leading-relaxed text-slate-300">
        <li>
          <span className="text-[#c9a227]/90">Perimeter Breach</span> — original game by the project authors.
        </li>
        <li>Microsoft Rocketbox characters and tactical arms (MIT).</li>
        <li>Poly Haven models, HDRIs, and textures (CC0).</li>
        <li>ambientCG surfaces and decals (CC0).</li>
        <li>Quaternius animation clips (CC0), retargeted to Rocketbox.</li>
      </ul>
      <p className="mt-4 text-xs text-slate-500">Full license detail: ASSET_LICENSES.md</p>
    </div>
  );
}

function Header({ title, onBack }: { title: string; onBack: () => void }) {
  return (
    <div
      className="mb-4 flex items-center justify-between"
    >
      <h2 className="text-lg font-semibold tracking-[0.14em] uppercase text-[#e8d5a8]">{title}</h2>
      <button
        className="text-[10px] uppercase tracking-[0.2em] text-slate-500 hover:text-slate-300"
        onClick={onBack}
        type="button"
      >
        Back
      </button>
    </div>
  );
}

