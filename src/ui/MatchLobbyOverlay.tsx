import { MATCH_MAPS } from "../shared/match";
import type { LobbyTeamPreference, LobbyWireState } from "../shared/lobby/types";
import { MenuButton } from "./shell/MenuButton";
import { TacticalPanel } from "./shell/TacticalPanel";

interface MatchLobbyOverlayProps {
  lobby: LobbyWireState;
  sessionId: string | null;
  pingMs: number;
  roomName: string;
  onReady: (ready: boolean) => void;
  onTeam: (team: LobbyTeamPreference) => void;
  onConfig: (patch: Partial<LobbyWireState["config"]>) => void;
  onStart: () => void;
  onKick: (targetId: string) => void;
  onReport: (targetId: string, reason: string) => void;
}

export function MatchLobbyOverlay({
  lobby,
  sessionId,
  pingMs,
  roomName,
  onReady,
  onTeam,
  onConfig,
  onStart,
  onKick,
  onReport,
}: MatchLobbyOverlayProps) {
  const local = lobby.players.find((player) => player.sessionId === sessionId);
  const isHost = local?.host ?? false;
  const mapName = MATCH_MAPS.find((map) => map.id === lobby.config.mapId)?.name ?? lobby.config.mapId;

  return (
    <div className="pointer-events-auto absolute inset-0 z-30 flex items-center justify-center bg-black/55 p-4 backdrop-blur-sm">
      <TacticalPanel wide className="max-h-[90vh] overflow-y-auto p-6 sm:p-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Pre-match lobby</p>
            <h2 className="mt-1 text-2xl font-semibold text-[#f4f0e6]">{roomName}</h2>
            <p className="mt-2 text-sm text-slate-400">
              {lobby.config.roomType === "competitive" ? "Competitive rounds" : "Deathmatch"} · {mapName} ·{" "}
              {lobby.players.length}/{lobby.config.maxPlayers} operators · ping {pingMs}ms
            </p>
          </div>
          {lobby.inviteCode ? (
            <div className="rounded border border-[#2a3344] bg-[#0c1018] px-3 py-2 text-xs text-slate-300">
              Invite{" "}
              <span className="font-mono text-[#c9a227]">{lobby.inviteCode}</span>
            </div>
          ) : null}
        </div>

        <div className="mt-6 grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
          <section>
            <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Roster</p>
            <ul className="mt-3 space-y-2">
              {lobby.players.map((player) => (
                <li
                  key={player.sessionId}
                  className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1a2230] bg-[#0c1018]/80 px-3 py-2 text-sm"
                >
                  <div className="flex items-center gap-2 text-slate-200">
                    <span
                      className={`h-2 w-2 rounded-full ${player.ready ? "bg-emerald-400" : "bg-slate-600"}`}
                      title={player.ready ? "Ready" : "Not ready"}
                    />
                    <span>{player.name}</span>
                    {player.host ? (
                      <span className="text-[10px] uppercase tracking-widest text-amber-400/90">Host</span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2 text-xs text-slate-400">
                    <span className="uppercase">{player.team === "any" ? "flex" : player.team}</span>
                    <span>{player.pingMs > 0 ? `${player.pingMs}ms` : "—"}</span>
                    {isHost && !player.host ? (
                      <>
                        <button
                          type="button"
                          className="text-red-300/80 hover:text-red-200"
                          onClick={() => onKick(player.sessionId)}
                        >
                          Kick
                        </button>
                        <button
                          type="button"
                          className="text-slate-400 hover:text-slate-200"
                          onClick={() => {
                            const reason = window.prompt("Report reason (required):");
                            if (reason && reason.trim().length >= 3) {
                              onReport(player.sessionId, reason.trim());
                            }
                          }}
                        >
                          Report
                        </button>
                      </>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </section>

          <section className="space-y-4">
            <div>
              <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Your slot</p>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <label className="text-xs text-slate-400">
                  Team
                  <select
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm text-slate-100"
                    value={local?.team ?? "any"}
                    onChange={(event) => onTeam(event.target.value as LobbyTeamPreference)}
                  >
                    <option value="any">Auto balance</option>
                    <option value="attack">Attack</option>
                    <option value="defend">Defend</option>
                  </select>
                </label>
                <div className="flex items-end">
                  <MenuButton
                    primary={!local?.ready}
                    label={local?.ready ? "Unready" : "Ready up"}
                    onClick={() => onReady(!local?.ready)}
                  />
                </div>
              </div>
            </div>

            {isHost ? (
              <HostConfigPanel lobby={lobby} onConfig={onConfig} />
            ) : (
              <div className="rounded border border-[#1a2230] bg-[#0c1018]/60 p-3 text-xs text-slate-400">
                <p>Mode: {lobby.config.kind === "ffa" ? "Free-for-all" : "Team deathmatch"}</p>
                <p>Goal: {lobby.config.killLimit} {lobby.config.roomType === "competitive" ? "rounds" : "kills"}</p>
                <p>Timer: {Math.floor(lobby.config.durationSeconds / 60)} min cap</p>
                {lobby.config.passwordProtected ? <p>Password protected</p> : null}
              </div>
            )}

            {isHost ? (
              <MenuButton
                primary
                label="Start match"
                disabled={!lobby.canStart}
                onClick={onStart}
              />
            ) : (
              <p className="text-center text-xs text-slate-500">
                {lobby.canStart ? "Waiting for host to start…" : "Ready up — everyone must be ready."}
              </p>
            )}
          </section>
        </div>
      </TacticalPanel>
    </div>
  );
}

function HostConfigPanel({
  lobby,
  onConfig,
}: {
  lobby: LobbyWireState;
  onConfig: (patch: Partial<LobbyWireState["config"]>) => void;
}) {
  return (
    <div className="space-y-3 rounded border border-[#1a2230] bg-[#0c1018]/60 p-3">
      <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Match config</p>
      <label className="block text-xs text-slate-400">
        Map
        <select
          className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
          value={lobby.config.mapId}
          onChange={(event) => onConfig({ mapId: event.target.value })}
        >
          {MATCH_MAPS.map((map) => (
            <option key={map.id} value={map.id}>
              {map.name}
            </option>
          ))}
        </select>
      </label>
      <label className="block text-xs text-slate-400">
        Mode
        <select
          className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
          value={lobby.config.kind}
          onChange={(event) => onConfig({ kind: event.target.value as "ffa" | "tdm" })}
        >
          <option value="tdm">Team deathmatch</option>
          <option value="ffa">Free-for-all</option>
        </select>
      </label>
      <label className="block text-xs text-slate-400">
        Max players ({lobby.config.maxPlayers})
        <input
          type="range"
          min={2}
          max={16}
          className="mt-1 w-full"
          value={lobby.config.maxPlayers}
          onChange={(event) => onConfig({ maxPlayers: Number(event.target.value) })}
        />
      </label>
      <label className="block text-xs text-slate-400">
        {lobby.config.roomType === "competitive" ? "Rounds to win" : "Kill limit"} ({lobby.config.killLimit})
        <input
          type="range"
          min={5}
          max={lobby.config.roomType === "competitive" ? 16 : 60}
          className="mt-1 w-full"
          value={lobby.config.killLimit}
          onChange={(event) => onConfig({ killLimit: Number(event.target.value) })}
        />
      </label>
    </div>
  );
}