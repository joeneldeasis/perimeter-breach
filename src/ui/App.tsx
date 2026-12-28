import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "../engine/Game";
import { loadSettings, saveSettings } from "../engine/settings/GameSettings";
import { DEFAULT_MATCH_CONFIG, type MatchConfig } from "../shared/match";
import type { GameSettings, HudState } from "../shared/types";
import { Hud } from "./Hud";
import { MainMenu } from "./MainMenu";
import { MatchResults } from "./MatchResults";
import { MatchSetup } from "./MatchSetup";
import { PauseMenu } from "./PauseMenu";
import { SettingsPanel } from "./SettingsPanel";

type Screen = "menu" | "setup" | "playing" | "paused";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(DEFAULT_MATCH_CONFIG);
  const [screen, setScreen] = useState<Screen>("menu");
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [locked, setLocked] = useState(false);

  const persistSettings = useCallback((next: GameSettings) => {
    setSettings(next);
    saveSettings(next);
    gameRef.current?.applySettings(next);
  }, []);

  const stopGame = useCallback(() => {
    gameRef.current?.dispose();
    gameRef.current = null;
    setHud(null);
    setLocked(false);
  }, []);

  const startGame = useCallback(async (config: MatchConfig) => {
    const canvas = canvasRef.current;
    if (!canvas || loading) {
      return;
    }

    setLoading(true);
    setError(null);
    setMatchConfig(config);
    stopGame();

    try {
      const game = await Game.create(canvas, settings, {
        onHud: setHud,
        onPointerLock: setLocked,
        onPauseRequest: () => {
          setScreen((current) => (current === "playing" ? "paused" : current));
          gameRef.current?.pause();
        },
        onError: (message) => {
          setError(message);
        },
      }, config);
      gameRef.current = game;
      game.start();
      setScreen("playing");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Failed to start the renderer.";
      setError(message);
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
  };

  const matchEnded = hud?.match?.phase === "ended";

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="game-canvas" />

      {screen !== "menu" && screen !== "setup" ? (
        <Hud hud={hud} settings={settings} locked={locked} paused={screen === "paused"} />
      ) : null}

      {screen === "menu" ? (
        <MainMenu
          onPlay={() => setScreen("setup")}
          onSettings={() => setShowSettings(true)}
          loading={loading}
          error={error}
        />
      ) : null}

      {screen === "setup" ? (
        <MatchSetup
          initial={matchConfig}
          loading={loading}
          error={error}
          onStart={(config) => {
            void startGame(config);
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

      {matchEnded && (screen === "playing" || screen === "paused") && hud?.match && !showSettings ? (
        <MatchResults match={hud.match} onRestart={restart} onMenu={quit} />
      ) : null}

      {showSettings ? (
        <SettingsPanel
          settings={settings}
          onChange={persistSettings}
          onClose={() => setShowSettings(false)}
        />
      ) : null}
    </div>
  );
}
