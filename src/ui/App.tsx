import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "../engine/Game";
import { loadSettings, saveSettings } from "../engine/settings/GameSettings";
import { touchProfileSettings } from "../engine/lobby/PlayerProfileStore";
import {
  BENCHMARK_SCENARIO_DEFS,
  isBenchmarkScenarioId,
  type BenchmarkSample,
} from "../shared/benchmark";
import { setActiveBindings } from "../engine/input/activeBindings";
import { DEFAULT_MATCH_CONFIG, type MatchConfig } from "../shared/match";
import type { RoundConfig } from "../shared/round";
import type { GameSession } from "../shared/session";
import type { OnlineMatchConfig } from "../shared/net/config";
import { MultiplayerLobby } from "./MultiplayerLobby";
import { MatchLobbyOverlay } from "./MatchLobbyOverlay";
import { submitPlayerReport } from "../engine/lobby/LobbyClient";
import { appendMatchHistory, loadGuestProfile } from "../engine/lobby/PlayerProfileStore";
import type { GameSettings, HudState, QualityLevel, RendererPreference } from "../shared/types";
import { BuyMenu } from "./BuyMenu";
import { RoundResults } from "./RoundResults";
import { RoundSetup } from "./RoundSetup";
import { isQualityLevel } from "../engine/render/GraphicsPresets";
import { Hud } from "./Hud";
import { MainMenu } from "./MainMenu";
import { MatchResults } from "./MatchResults";
import { MatchSetup } from "./MatchSetup";
import { PauseMenu } from "./PauseMenu";
import { SettingsModal } from "./settings/SettingsModal";
import { FlashOverlay } from "./FlashOverlay";
import type { MainMenuView } from "./MainMenu";

type Screen = "menu" | "setup" | "round-setup" | "multiplayer" | "playing" | "paused";

declare global {
  interface Window {
    __PERIMETER_BREACH_BENCH__?: {
      ready: boolean;
      sample: BenchmarkSample | null;
      error: string | null;
    };
  }
}

function readBenchmarkRequest(): {
  scenario: keyof typeof BENCHMARK_SCENARIO_DEFS;
  backend: RendererPreference | null;
  shadows: boolean | null;
  quality: QualityLevel | null;
  seconds: number;
} | null {
  const params = new URLSearchParams(window.location.search);
  const bench = params.get("bench");
  if (!isBenchmarkScenarioId(bench)) {
    return null;
  }
  const backend = params.get("backend");
  const shadows = params.get("shadows");
  const quality = params.get("quality");
  return {
    scenario: bench,
    backend: backend === "webgpu" || backend === "webgl2" || backend === "auto" ? backend : null,
    shadows: shadows === null ? null : shadows !== "0",
    quality: isQualityLevel(quality) ? quality : null,
    seconds: Math.max(2, Number(params.get("seconds")) || 4),
  };
}

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(DEFAULT_MATCH_CONFIG);
  const [screen, setScreen] = useState<Screen>("menu");
  const [menuView, setMenuView] = useState<MainMenuView>("root");
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [locked, setLocked] = useState(false);
  const [showBuyMenu, setShowBuyMenu] = useState(false);
  const [onlineRoom, setOnlineRoom] = useState<{
    serverUrl: string;
    roomName: string;
    mapId: string;
    mode: OnlineMatchConfig["roomType"];
  } | null>(null);
  const matchHistorySaved = useRef(false);
  const shopPrices = { kestrel: 0, needle: 450 };
  const benchmark = readBenchmarkRequest();
  const benchmarkStarted = useRef(false);

  const persistSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    touchProfileSettings(next);
    setActiveBindings(next.keybindings);
    gameRef.current?.applySettings(next);
  }, []);

  useEffect(() => {
    setActiveBindings(loadSettings().keybindings);
  }, []);

  const stopGame = useCallback(() => {
    gameRef.current?.dispose();
    gameRef.current = null;
    setHud(null);
    setLocked(false);
  }, []);

  const startGame = useCallback(async (session: GameSession) => {
    const canvas = canvasRef.current;
    if (!canvas || loading) {
      return;
    }

    setLoading(true);
    setError(null);
    if (session.type === "deathmatch") {
      setMatchConfig(session.config);
    }
    if (session.type === "multiplayer") {
      setOnlineRoom({
        serverUrl: session.serverUrl ?? "",
        roomName: session.config.roomName,
        mapId: session.config.mapId,
        mode: session.config.roomType,
      });
      matchHistorySaved.current = false;
    }
    stopGame();
    setShowBuyMenu(session.type === "round");

    const bench = readBenchmarkRequest();
    const sessionSettings: GameSettings = {
      ...settings,
      rendererBackend: bench?.backend ?? settings.rendererBackend,
      shadows: bench?.shadows ?? settings.shadows,
      quality: bench?.quality ?? settings.quality,
    };

    try {
      const game = await Game.create(
        canvas,
        sessionSettings,
        {
          onHud: setHud,
          onPointerLock: setLocked,
          onPauseRequest: () => {
            setScreen((current) => (current === "playing" ? "paused" : current));
            gameRef.current?.pause();
          },
          onError: (message) => {
            setError(message);
          },
        },
        session,
        bench
          ? {
              benchmark: BENCHMARK_SCENARIO_DEFS[bench.scenario],
              shadows: sessionSettings.shadows,
            }
          : {},
      );
      gameRef.current = game;
      game.start();
      setScreen("playing");
      if (bench) {
        window.__PERIMETER_BREACH_BENCH__ = { ready: false, sample: null, error: null };
        const sample = await game.collectBenchmarkSample(bench.seconds);
        window.__PERIMETER_BREACH_BENCH__ = { ready: true, sample, error: null };
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Failed to start the renderer.";
      setError(message);
      if (bench) {
        window.__PERIMETER_BREACH_BENCH__ = { ready: true, sample: null, error: message };
      }
      stopGame();
      setScreen("setup");
    } finally {
      setLoading(false);
    }
  }, [loading, settings, stopGame]);

  useEffect(() => {
    return () => {
      stopGame();
    };
  }, [stopGame]);

  useEffect(() => {
    if (!benchmark || benchmarkStarted.current) {
      return;
    }
    benchmarkStarted.current = true;
    const scenario = BENCHMARK_SCENARIO_DEFS[benchmark.scenario];
    void startGame({
      type: "deathmatch",
      config: {
        ...DEFAULT_MATCH_CONFIG,
        mapId: scenario.mapId ?? "movement-range",
        botCount: scenario.bots,
        durationSeconds: 120,
      },
    });
  }, [benchmark, startGame]);

  const resume = (): void => {
    setScreen("playing");
    gameRef.current?.resume();
  };

  const restart = (): void => {
    gameRef.current?.restartMatch();
    setScreen("playing");
    gameRef.current?.resume();
  };

  const quit = (): void => {
    stopGame();
    setScreen("menu");
    setMenuView("root");
  };

  const startQuickDeathmatch = (): void => {
    void startGame({
      type: "deathmatch",
      config: { ...DEFAULT_MATCH_CONFIG, mapId: "foundry", kind: "tdm", botCount: 10 },
    });
  };

  const matchEnded = hud?.match?.phase === "ended";
  const roundEnded = hud?.round?.phase === "match-ended";
  const inMatchLobby = hud?.lobby?.phase === "lobby";

  useEffect(() => {
    if (!matchEnded || !hud?.match || matchHistorySaved.current || !onlineRoom) {
      return;
    }
    appendMatchHistory({
      id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
      finishedAtMs: Date.now(),
      roomName: onlineRoom.roomName,
      mapId: onlineRoom.mapId,
      mode: onlineRoom.mode,
      kind: hud.match.kind,
      players: hud.match.scores.length,
      outcome: "draw",
      pingMs: hud.pingMs,
    });
    matchHistorySaved.current = true;
  }, [matchEnded, hud, onlineRoom]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent): void => {
      if (event.code === settings.keybindings.buy && hud?.round?.phase === "freeze") {
        setShowBuyMenu((open) => !open);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [hud?.round?.phase, settings.keybindings.buy]);

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="game-canvas" />

      {screen !== "menu" && screen !== "setup" ? (
        <Hud hud={hud} settings={settings} locked={locked || Boolean(benchmark)} paused={screen === "paused"} />
      ) : null}

      {screen !== "menu" &&
      screen !== "setup" &&
      settings.screenEffects &&
      hud &&
      hud.flashOverlay > 0.02 ? (
        <FlashOverlay strength={hud.flashOverlay} />
      ) : null}

      {screen === "menu" && !benchmark ? (
        <MainMenu
          view={menuView}
          onView={setMenuView}
          onQuickDeathmatch={startQuickDeathmatch}
          onOfflineDeathmatch={() => setScreen("setup")}
          onOfflineRounds={() => setScreen("round-setup")}
          onShootingRange={() => {
            void startGame({ type: "shooting-range" });
          }}
          onMultiplayerLobby={() => setScreen("multiplayer")}
          onSettings={() => setShowSettings(true)}
          loading={loading}
          error={error}
        />
      ) : null}

      {screen === "multiplayer" ? (
        <MultiplayerLobby
          loading={loading}
          error={error}
          onBack={() => setScreen("menu")}
          onJoin={(serverUrl: string, config: OnlineMatchConfig) => {
            void startGame({ type: "multiplayer", serverUrl, config });
          }}
        />
      ) : null}

      {screen === "round-setup" ? (
        <RoundSetup
          loading={loading}
          onBack={() => setScreen("menu")}
          onStart={(config: RoundConfig) => {
            void startGame({ type: "round", config });
          }}
        />
      ) : null}

      {screen === "setup" ? (
        <MatchSetup
          initial={matchConfig}
          loading={loading}
          error={error}
          onStart={(config: MatchConfig) => {
            void startGame({ type: "deathmatch", config });
          }}
          onBack={() => setScreen("menu")}
        />
      ) : null}

      {screen === "paused" && !showSettings ? (
        <PauseMenu
          onResume={resume}
          onRestart={restart}
          onSettings={() => setShowSettings(true)}
          onQuit={quit}
        />
      ) : null}

      {error && (screen === "playing" || screen === "paused") ? (
        <div className="absolute left-1/2 top-20 z-20 -translate-x-1/2 rounded bg-black/70 px-4 py-2 text-sm text-red-200">
          {error}
        </div>
      ) : null}

      {inMatchLobby && hud.lobby && (screen === "playing" || screen === "paused") ? (
        <MatchLobbyOverlay
          lobby={hud.lobby}
          sessionId={gameRef.current?.onlineSessionId() ?? null}
          pingMs={hud.pingMs}
          roomName={onlineRoom?.roomName ?? "room"}
          onReady={(ready) => gameRef.current?.sendLobbyReady(ready)}
          onTeam={(team) => gameRef.current?.sendLobbyTeam(team)}
          onConfig={(patch) => gameRef.current?.sendLobbyConfig(patch)}
          onStart={() => gameRef.current?.sendLobbyStart()}
          onKick={(targetId) => gameRef.current?.sendLobbyKick(targetId)}
          onReport={(targetId, reason) => {
            const profile = loadGuestProfile();
            void submitPlayerReport({
              serverUrl: onlineRoom?.serverUrl ?? "",
              roomName: onlineRoom?.roomName ?? "",
              reporterGuestId: profile.guestId,
              targetSessionId: targetId,
              reason,
            });
          }}
        />
      ) : null}

      {matchEnded && (screen === "playing" || screen === "paused") && hud?.match && !showSettings ? (
        <MatchResults match={hud.match} onRestart={restart} onMenu={quit} />
      ) : null}

      {roundEnded && (screen === "playing" || screen === "paused") && hud?.round && !showSettings ? (
        <RoundResults round={hud.round} onRestart={restart} onMenu={quit} />
      ) : null}

      {showBuyMenu && hud?.round && (screen === "playing" || screen === "paused") ? (
        <BuyMenu
          round={hud.round}
          prices={shopPrices}
          tactical={hud.tactical}
          onBuy={(weaponId) => {
            gameRef.current?.playUiSound("confirm");
            gameRef.current?.purchaseRoundWeapon(weaponId);
          }}
          onBuyEquipment={(item) => {
            gameRef.current?.purchaseRoundEquipment(item);
          }}
          onBuyGrenade={(id) => {
            gameRef.current?.purchaseTacticalGrenade(id);
          }}
          onSwitchTeam={() => {
            gameRef.current?.switchRoundTeam();
          }}
          onClose={() => setShowBuyMenu(false)}
        />
      ) : null}

      {showSettings ? (
        <SettingsModal
          settings={settings}
          onChange={persistSettings}
          onClose={() => setShowSettings(false)}
        />
      ) : null}
    </div>
  );
}
