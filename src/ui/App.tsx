import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "../engine/Game";
import { loadSettings, saveSettings } from "../engine/settings/GameSettings";
import type { GameSettings, HudState } from "../shared/types";
import { Hud } from "./Hud";
import { MainMenu } from "./MainMenu";
import { PauseMenu } from "./PauseMenu";
import { SettingsPanel } from "./SettingsPanel";

type Screen = "menu" | "playing" | "paused";

export function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const gameRef = useRef<Game | null>(null);
  const [settings, setSettings] = useState<GameSettings>(() => loadSettings());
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

  const startGame = useCallback(async (mapId: string) => {
    const canvas = canvasRef.current;
    if (!canvas || loading) {
      return;
    }

    setLoading(true);
    setError(null);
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
      }, mapId);
      gameRef.current = game;
      game.start();
      setScreen("playing");
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Failed to start the renderer.";
      setError(message);
      stopGame();
      setScreen("menu");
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

  const quit = (): void => {
    stopGame();
    setScreen("menu");
  };

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="game-canvas" />

      {screen !== "menu" ? (
        <Hud hud={hud} settings={settings} locked={locked} paused={screen === "paused"} />
      ) : null}

      {screen === "menu" ? (
        <MainMenu
          onPlaySirocco={() => {
            void startGame("sirocco");
          }}
          onPlayDevYard={() => {
            void startGame("dev-yard");
          }}
          onPlayRange={() => {
            void startGame("movement-range");
          }}
          onPlayRelay={() => {
            void startGame("relay");
          }}
          onSettings={() => setShowSettings(true)}
          loading={loading}
          error={error}
        />
      ) : null}

      {screen === "paused" && !showSettings ? (
        <PauseMenu
          onResume={resume}
          onSettings={() => setShowSettings(true)}
          onQuit={quit}
        />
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
