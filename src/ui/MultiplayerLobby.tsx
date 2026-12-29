import { useCallback, useEffect, useState } from "react";
import {
  DEFAULT_ONLINE_MATCH,
  type OnlineMatchConfig,
} from "../shared/net/config";
import { DEFAULT_COLYSEUS_URL } from "../shared/net/defaultColyseusUrl";
import { MATCH_MAPS, MATCH_WEAPONS, type MatchKind } from "../shared/match";
import { sanitizeCreateOptions } from "../shared/lobby/validation";
import type { GuestProfile, LobbyRoomListing, OnlineRoomType, RoomVisibility } from "../shared/lobby/types";
import {
  fetchPublicRooms,
  readInviteFromUrl,
  resolveInvite,
} from "../engine/lobby/LobbyClient";
import {
  loadGuestProfile,
  loadMatchHistory,
  updateProfileName,
} from "../engine/lobby/PlayerProfileStore";
import { MenuButton } from "./shell/MenuButton";
import { MenuShell, TacticalPanel } from "./shell/TacticalPanel";

type LobbyTab = "browse" | "create" | "profile" | "history";

interface MultiplayerLobbyProps {
  loading: boolean;
  error: string | null;
  onBack: () => void;
  onJoin: (serverUrl: string, config: OnlineMatchConfig) => void;
}

export function MultiplayerLobby({ loading, error, onBack, onJoin }: MultiplayerLobbyProps) {
  const [tab, setTab] = useState<LobbyTab>("browse");
  const [serverUrl, setServerUrl] = useState(DEFAULT_COLYSEUS_URL);
  const [profile, setProfile] = useState<GuestProfile>(() => loadGuestProfile());
  const [rooms, setRooms] = useState<LobbyRoomListing[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [joinPassword, setJoinPassword] = useState("");
  const [history] = useState(() => loadMatchHistory());

  const [roomName, setRoomName] = useState(DEFAULT_ONLINE_MATCH.roomName);
  const [visibility, setVisibility] = useState<RoomVisibility>("public");
  const [password, setPassword] = useState("");
  const [roomType, setRoomType] = useState<OnlineRoomType>("deathmatch");
  const [mapId, setMapId] = useState(DEFAULT_ONLINE_MATCH.mapId);
  const [kind, setKind] = useState<MatchKind>(DEFAULT_ONLINE_MATCH.kind);
  const [maxPlayers, setMaxPlayers] = useState(DEFAULT_ONLINE_MATCH.maxPlayers);
  const [durationSeconds, setDurationSeconds] = useState(DEFAULT_ONLINE_MATCH.durationSeconds);
  const [killLimit, setKillLimit] = useState(DEFAULT_ONLINE_MATCH.killLimit);

  const refreshRooms = useCallback(async () => {
    setRefreshing(true);
    setListError(null);
    try {
      const list = await fetchPublicRooms(serverUrl);
      setRooms(list);
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Could not reach lobby API.";
      setListError(message);
      setRooms([]);
    } finally {
      setRefreshing(false);
    }
  }, [serverUrl]);

  useEffect(() => {
    if (tab === "browse") {
      void refreshRooms();
    }
  }, [tab, refreshRooms]);

  useEffect(() => {
    const code = readInviteFromUrl();
    if (!code) {
      return;
    }
    void (async () => {
      try {
        const invite = await resolveInvite(serverUrl, code);
        setRoomName(invite.roomName);
        setRoomType(invite.roomType === "competitive" ? "competitive" : "deathmatch");
        setTab("create");
      } catch {
        /* ignore invalid invite */
      }
    })();
  }, [serverUrl]);

  const buildConfig = useCallback(
    (patch: Partial<OnlineMatchConfig> & { createRoom?: boolean }): OnlineMatchConfig => {
      const base = sanitizeCreateOptions(
        {
          roomName: patch.roomName ?? roomName,
          visibility: patch.visibility ?? visibility,
          password: patch.password ?? (password || joinPassword),
          roomType: patch.roomType ?? roomType,
          mapId: patch.mapId ?? mapId,
          kind: patch.kind ?? kind,
          maxPlayers: patch.maxPlayers ?? maxPlayers,
          durationSeconds: patch.durationSeconds ?? durationSeconds,
          killLimit: patch.killLimit ?? killLimit,
          displayName: profile.displayName,
          guestId: profile.guestId,
          weaponIds: patch.weaponIds ?? DEFAULT_ONLINE_MATCH.weaponIds,
        },
        profile.displayName,
      );
      return {
        ...DEFAULT_ONLINE_MATCH,
        ...base,
        botCount: 0,
        displayName: base.displayName,
        guestId: base.guestId,
        preferredTeam: patch.preferredTeam ?? "any",
        createRoom: patch.createRoom ?? false,
        password: base.password,
      };
    },
    [
      durationSeconds,
      joinPassword,
      killLimit,
      kind,
      mapId,
      maxPlayers,
      password,
      profile.displayName,
      profile.guestId,
      roomName,
      roomType,
      visibility,
    ],
  );

  const joinListing = (listing: LobbyRoomListing): void => {
    onJoin(
      serverUrl.trim(),
      buildConfig({
        roomName: listing.roomName,
        roomType: listing.roomType,
        mapId: listing.mapId,
        kind: listing.kind,
        maxPlayers: listing.maxClients,
        createRoom: false,
        password: listing.passwordProtected ? joinPassword : undefined,
      }),
    );
  };

  return (
    <MenuShell>
      <aside className="flex w-full flex-col border-b border-[#1a2230] p-6 lg:w-64 lg:border-b-0 lg:border-r">
        <p className="text-[10px] uppercase tracking-[0.35em] text-slate-500">Operations</p>
        <h2 className="mt-2 text-xl font-semibold text-[#f4f0e6]">Multiplayer lobby</h2>
        <nav className="mt-6 flex flex-row gap-2 lg:flex-col">
          {(
            [
              ["browse", "Server browser"],
              ["create", "Create room"],
              ["profile", "Guest profile"],
              ["history", "Match history"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              className={`rounded px-3 py-2 text-left text-sm ${
                tab === id ? "bg-[#1a2230] text-[#f4f0e6]" : "text-slate-400 hover:text-slate-200"
              }`}
              onClick={() => setTab(id)}
            >
              {label}
            </button>
          ))}
        </nav>
        <div className="mt-8 flex-1" />
        <MenuButton label="Back to menu" onClick={onBack} />
      </aside>

      <main className="flex flex-1 items-start justify-center overflow-y-auto p-6">
        <TacticalPanel className="w-full max-w-2xl p-6 sm:p-8">
          <label className="block text-xs text-slate-400">
            Server WebSocket URL
            <input
              className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm text-slate-100"
              value={serverUrl}
              onChange={(event) => setServerUrl(event.target.value)}
            />
          </label>

          {tab === "browse" ? (
            <div className="mt-6">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Public rooms</p>
                <button
                  type="button"
                  className="text-xs text-[#c9a227] hover:underline"
                  disabled={refreshing}
                  onClick={() => void refreshRooms()}
                >
                  {refreshing ? "Refreshing…" : "Refresh"}
                </button>
              </div>
              {listError ? <p className="mt-2 text-sm text-amber-200/80">{listError}</p> : null}
              <label className="mt-4 block text-xs text-slate-400">
                Room password (when joining protected rooms)
                <input
                  type="password"
                  className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm"
                  value={joinPassword}
                  onChange={(event) => setJoinPassword(event.target.value)}
                  autoComplete="off"
                />
              </label>
              <ul className="mt-4 space-y-2">
                {rooms.length === 0 ? (
                  <li className="text-sm text-slate-500">No public rooms right now. Create one or use a direct room name.</li>
                ) : (
                  rooms.map((room) => (
                    <li
                      key={room.roomId}
                      className="flex flex-wrap items-center justify-between gap-2 rounded border border-[#1a2230] bg-[#0c1018]/70 px-3 py-3 text-sm"
                    >
                      <div>
                        <p className="font-medium text-slate-100">{room.roomName}</p>
                        <p className="text-xs text-slate-500">
                          {room.roomType} · {room.mapId} · {room.clients}/{room.maxClients}
                          {room.passwordProtected ? " · lock" : ""}
                          {room.pingMs != null ? ` · ${room.pingMs}ms` : ""}
                        </p>
                      </div>
                      <MenuButton label="Join" disabled={loading} onClick={() => joinListing(room)} />
                    </li>
                  ))
                )}
              </ul>
              <QuickJoinPanel
                loading={loading}
                onJoin={(name: string) =>
                  onJoin(serverUrl.trim(), buildConfig({ roomName: name, createRoom: false }))
                }
              />
            </div>
          ) : null}

          {tab === "create" ? (
            <div className="mt-6 space-y-4">
              <label className="block text-xs text-slate-400">
                Room name
                <input
                  className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm"
                  value={roomName}
                  onChange={(event) => setRoomName(event.target.value)}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-400">
                  Visibility
                  <select
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
                    value={visibility}
                    onChange={(event) => setVisibility(event.target.value as RoomVisibility)}
                  >
                    <option value="public">Public (browser)</option>
                    <option value="private">Private (invite only)</option>
                  </select>
                </label>
                <label className="text-xs text-slate-400">
                  Game mode
                  <select
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
                    value={roomType}
                    onChange={(event) => setRoomType(event.target.value as OnlineRoomType)}
                  >
                    <option value="deathmatch">Deathmatch</option>
                    <option value="competitive">Competitive</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs text-slate-400">
                Password (optional)
                <input
                  type="password"
                  className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="text-xs text-slate-400">
                  Map
                  <select
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
                    value={mapId}
                    onChange={(event) => setMapId(event.target.value)}
                  >
                    {MATCH_MAPS.map((map) => (
                      <option key={map.id} value={map.id}>
                        {map.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-400">
                  Rules
                  <select
                    className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-2 py-2 text-sm"
                    value={kind}
                    onChange={(event) => setKind(event.target.value as MatchKind)}
                    disabled={roomType === "competitive"}
                  >
                    <option value="tdm">Team deathmatch</option>
                    <option value="ffa">Free-for-all</option>
                  </select>
                </label>
              </div>
              <label className="block text-xs text-slate-400">
                Max players ({maxPlayers})
                <input
                  type="range"
                  min={2}
                  max={roomType === "competitive" ? 10 : 16}
                  className="mt-1 w-full"
                  value={maxPlayers}
                  onChange={(event) => setMaxPlayers(Number(event.target.value))}
                />
              </label>
              <label className="block text-xs text-slate-400">
                {roomType === "competitive" ? "Rounds to win" : "Kill limit"} ({killLimit})
                <input
                  type="range"
                  min={5}
                  max={roomType === "competitive" ? 16 : 60}
                  className="mt-1 w-full"
                  value={killLimit}
                  onChange={(event) => setKillLimit(Number(event.target.value))}
                />
              </label>
              <label className="block text-xs text-slate-400">
                Duration cap ({Math.floor(durationSeconds / 60)} min)
                <input
                  type="range"
                  min={60}
                  max={900}
                  step={30}
                  className="mt-1 w-full"
                  value={durationSeconds}
                  onChange={(event) => setDurationSeconds(Number(event.target.value))}
                />
              </label>
              <p className="text-[10px] text-slate-600">Weapons: {MATCH_WEAPONS.map((w) => w.name).join(", ")}</p>
              <div className="grid grid-cols-2 gap-2 pt-2">
                <MenuButton
                  primary
                  label="Host room"
                  disabled={loading}
                  onClick={() => onJoin(serverUrl.trim(), buildConfig({ createRoom: true }))}
                />
                <MenuButton
                  label="Join existing"
                  disabled={loading}
                  onClick={() => onJoin(serverUrl.trim(), buildConfig({ createRoom: false }))}
                />
              </div>
            </div>
          ) : null}

          {tab === "profile" ? (
            <div className="mt-6 space-y-4">
              <p className="text-sm text-slate-400">
                Guest play — no account required. Your display name and settings stay on this device.
              </p>
              <label className="block text-xs text-slate-400">
                Display name
                <input
                  className="mt-1 w-full rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm"
                  value={profile.displayName}
                  onChange={(event) => setProfile({ ...profile, displayName: event.target.value })}
                  onBlur={() => setProfile(updateProfileName(profile.displayName))}
                />
              </label>
              <p className="text-xs text-slate-500 font-mono break-all">Guest ID: {profile.guestId}</p>
              <p className="text-xs text-slate-500">Settings revision: {profile.settingsRevision}</p>
            </div>
          ) : null}

          {tab === "history" ? (
            <div className="mt-6">
              {history.length === 0 ? (
                <p className="text-sm text-slate-500">No matches recorded yet.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {history.map((entry) => (
                    <li key={entry.id} className="rounded border border-[#1a2230] bg-[#0c1018]/70 px-3 py-2">
                      <p className="text-slate-200">{entry.roomName}</p>
                      <p className="text-xs text-slate-500">
                        {new Date(entry.finishedAtMs).toLocaleString()} · {entry.mode} · {entry.mapId} · {entry.outcome} ·{" "}
                        {entry.pingMs}ms
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}

          {error ? <p className="mt-4 text-sm text-red-300/90">{error}</p> : null}
        </TacticalPanel>
      </main>
    </MenuShell>
  );
}

function QuickJoinPanel({
  loading,
  onJoin,
}: {
  loading: boolean;
  onJoin: (roomName: string) => void;
}) {
  const [quickName, setQuickName] = useState(DEFAULT_ONLINE_MATCH.roomName);
  return (
    <div className="mt-6 border-t border-[#1a2230] pt-4">
      <p className="text-xs uppercase tracking-[0.25em] text-slate-500">Direct join</p>
      <QuickJoinFields loading={loading} quickName={quickName} setQuickName={setQuickName} onJoin={onJoin} />
    </div>
  );
}

function QuickJoinFields({
  loading,
  quickName,
  setQuickName,
  onJoin,
}: {
  loading: boolean;
  quickName: string;
  setQuickName: (value: string) => void;
  onJoin: (roomName: string) => void;
}) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <input
        className="min-w-[12rem] flex-1 rounded border border-[#1a2230] bg-[#0c1018] px-3 py-2 text-sm"
        value={quickName}
        onChange={(event) => setQuickName(event.target.value)}
      />
      <MenuButton label="Join by name" disabled={loading} onClick={() => onJoin(quickName.trim())} />
    </div>
  );
}