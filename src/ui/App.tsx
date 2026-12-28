import { useCallback, useEffect, useRef, useState } from "react";
import { Game } from "../engine/Game";
import { loadSettings, saveSettings } from "../engine/settings/GameSettings";
import {
  BENCHMARK_SCENARIO_DEFS,
  isBenchmarkScenarioId,
  type BenchmarkSample,
} from "../shared/benchmark";
import { DEFAULT_MATCH_CONFIG, type MatchConfig } from "../shared/match";
import type { GameSettings, HudState, QualityLevel, RendererPreference } from "../shared/types";
import { isQualityLevel } from "../engine/render/GraphicsPresets";
import { Hud } from "./Hud";
import { MainMenu } from "./MainMenu";
import { MatchResults } from "./MatchResults";
import { MatchSetup } from "./MatchSetup";
import { PauseMenu } from "./PauseMenu";
import { SettingsPanel } from "./SettingsPanel";

type Screen = "menu" | "setup" | "playing" | "paused";

declare global {
  interface Window {
    __BREACHLINE_BENCH__?: {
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
  const [showSettings, setShowSettings] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hud, setHud] = useState<HudState | null>(null);
  const [locked, setLocked] = useState(false);
  const benchmark = readBenchmarkRequest();
  const benchmarkStarted = useRef(false);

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
        config,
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
        window.__BREACHLINE_BENCH__ = { ready: false, sample: null, error: null };
        const sample = await game.collectBenchmarkSample(bench.seconds);
        window.__BREACHLINE_BENCH__ = { ready: true, sample, error: null };
      }
    } catch (cause) {
      const message = cause instanceof Error ? cause.message : "Failed to start the renderer.";
      setError(message);
      if (bench) {
        window.__BREACHLINE_BENCH__ = { ready: true, sample: null, error: message };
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
      ...DEFAULT_MATCH_CONFIG,
      mapId: scenario.mapId ?? "movement-range",
      botCount: scenario.bots,
      durationSeconds: 120,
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
  };

  const matchEnded = hud?.match?.phase === "ended";

  return (
    <div className="relative h-full w-full bg-black">
      <canvas ref={canvasRef} className="game-canvas" />

      {screen !== "menu" && screen !== "setup" ? (
        <Hud hud={hud} settings={settings} locked={locked || Boolean(benchmark)} paused={screen === "paused"} />
      ) : null}

      {screen === "menu" && !benchmark ? (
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
