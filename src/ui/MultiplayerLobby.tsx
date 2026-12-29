import { useState } from "react";
import { DEFAULT_COLYSEUS_URL, DEFAULT_ONLINE_MATCH } from "../shared/net/config";
import type { OnlineMatchConfig } from "../shared/net/config";
import { MenuButton } from "./shell/MenuButton";
import { MenuShell, TacticalPanel } from "./shell/TacticalPanel";

interface MultiplayerLobbyProps {
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onJoin: (serverUrl: string, config: OnlineMatchConfig) => void;
}

export function MultiplayerLobby({ loading, error, onBack, onJoin }: MultiplayerLobbyProps) {
  const [serverUrl, setServerUrl] = useState(DEFAULT_COLYSEUS_URL);
  const [roomName, setRoomName] = useState(DEFAULT_ONLINE_MATCH.roomName);
  const [latency, setLatency] = useState(0);
  const [jitter, setJitter] = useState(0);
  const [drop, setDrop] = useState(0);

  const config: OnlineMatchConfig = {
    ...DEFAULT_ONLINE_MATCH,
    roomName: roomName.trim() || DEFAULT_ONLINE_MATCH.roomName,
    botCount: 0,
  };

  return (
    <MenuShell>
      <main className="flex flex-1 items-center justify-center p-6">
        <TacticalPanel className="w-full max-w-lg p-6 sm:p-8">
          <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Multiplayer</p>
          <h2 className="mt-2 text-2xl font-semibold text-[#f4f0e6]">Authoritative match</h2>
          <p className="mt-2 text-sm text-slate-400">
            Clients send inputs only. The Colyseus server runs 64 Hz simulation, validates shots, ammo, and movement.
          </p>

          <div className="mt-6 space-y-4">
            <label className="block text-xs text-slate-400">
              Server WebSocket URL
              <input
                className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm text-slate-100"
                value={serverUrl}
                onChange={(e) => setServerUrl(e.target.value)}
              />
            </label>
            <label className="block text-xs text-slate-400">
              Room name
              <input
                className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm text-slate-100"
                value={roomName}
                onChange={(e) => setRoomName(e.target.value)}
              />
            </label>

            <details className="text-xs text-slate-500">
              <summary className="cursor-pointer text-slate-400">Network simulation (testing)</summary>
              <div className="mt-3 grid grid-cols-3 gap-2">
                <label>
                  Latency ms
                  <input
                    type="number"
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-1 text-slate-100"
                    value={latency}
                    onChange={(e) => setLatency(Number(e.target.value))}
                  />
                </label>
                <label>
                  Jitter ms
                  <input
                    type="number"
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-1 text-slate-100"
                    value={jitter}
                    onChange={(e) => setJitter(Number(e.target.value))}
                  />
                </label>
                <label>
                  Drop 0–1
                  <input
                    type="number"
                    step={0.05}
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-1 text-slate-100"
                    value={drop}
                    onChange={(e) => setDrop(Number(e.target.value))}
                  />
                </label>
              </div>
              <p className="mt-2 text-[10px] text-slate-600">
                Or use URL params: net_latency, net_jitter, net_drop
              </p>
            </details>
          </div>

          <div className="mt-6 space-y-2">
            <MenuButton
              primary
              label="Join room"
              disabled={loading}
              onClick={() => {
                const params = new URLSearchParams(window.location.search);
                if (latency > 0) {
                  params.set("net_latency", String(latency));
                }
                if (jitter > 0) {
                  params.set("net_jitter", String(jitter));
                }
                if (drop > 0) {
                  params.set("net_drop", String(drop));
                }
                const qs = params.toString();
                if (qs) {
                  window.history.replaceState({}, "", `${window.location.pathname}?${qs}`);
                }
                onJoin(serverUrl.trim(), config);
              }}
            />
            <MenuButton label="Back" onClick={onBack} />
          </div>

          {error ? <p className="mt-4 text-sm text-red-300/90">{error}</p> : null}
        </TacticalPanel>
      </main>
    </MenuShell>
  );
}