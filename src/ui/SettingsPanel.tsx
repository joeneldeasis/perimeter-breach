import type { BotDifficulty, GameSettings, QualityLevel, RendererPreference } from "../shared/types";

interface SettingsPanelProps {
  settings: GameSettings;
  onChange: (settings: GameSettings) => void;
  onClose: () => void;
}

export function SettingsPanel({ settings, onChange, onClose }: SettingsPanelProps) {
  return (
    <div className="absolute inset-0 z-30 flex items-center justify-center bg-black/70 p-6">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl border border-white/10 bg-[#141820] p-6 shadow-2xl">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-semibold tracking-wide text-amber-200">Settings</h2>
          <button
            className="rounded border border-white/15 px-3 py-1 text-sm text-slate-200 hover:bg-white/10"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>

        <label className="mb-4 block text-sm text-slate-300">
          Mouse sensitivity ({settings.sensitivity.toFixed(2)})
          <input
            className="mt-2 w-full"
            type="range"
            min={0.1}
            max={4}
            step={0.05}
            value={settings.sensitivity}
            onChange={(event) =>
              onChange({ ...settings, sensitivity: Number(event.target.value) })
            }
          />
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Field of view ({Math.round(settings.fov)})
          <input
            className="mt-2 w-full"
            type="range"
            min={70}
            max={110}
            step={1}
            value={settings.fov}
            onChange={(event) => onChange({ ...settings, fov: Number(event.target.value) })}
          />
        </label>

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.invertY}
            onChange={(event) => onChange({ ...settings, invertY: event.target.checked })}
          />
          Invert vertical look
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Quality
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={settings.quality}
            onChange={(event) =>
              onChange({ ...settings, quality: event.target.value as QualityLevel })
            }
          >
            <option value="low">Low — integrated graphics</option>
            <option value="medium">Medium</option>
            <option value="high">High</option>
            <option value="ultra">Ultra</option>
          </select>
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Exposure ({settings.exposure.toFixed(2)})
          <input
            className="mt-2 w-full"
            type="range"
            min={0.6}
            max={1.6}
            step={0.05}
            value={settings.exposure}
            onChange={(event) => onChange({ ...settings, exposure: Number(event.target.value) })}
          />
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Renderer
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={settings.rendererBackend}
            onChange={(event) =>
              onChange({ ...settings, rendererBackend: event.target.value as RendererPreference })
            }
          >
            <option value="auto">Auto — prefer stable hardware backend</option>
            <option value="webgpu">WebGPU</option>
            <option value="webgl2">WebGL 2</option>
          </select>
        </label>

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.shadows}
            onChange={(event) => onChange({ ...settings, shadows: event.target.checked })}
          />
          Shadows
        </label>

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.showPerf}
            onChange={(event) => onChange({ ...settings, showPerf: event.target.checked })}
          />
          Show performance overlay
        </label>

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.headBob}
            onChange={(event) => onChange({ ...settings, headBob: event.target.checked })}
          />
          Head bobbing
        </label>

        <label className="mb-4 block text-sm text-slate-300">
          Bot difficulty
          <select
            className="mt-2 w-full rounded border border-white/15 bg-[#0f1319] px-3 py-2"
            value={settings.botDifficulty}
            onChange={(event) =>
              onChange({ ...settings, botDifficulty: event.target.value as BotDifficulty })
            }
          >
            <option value="easy">Easy</option>
            <option value="normal">Normal</option>
            <option value="hard">Hard</option>
            <option value="expert">Expert</option>
          </select>
        </label>

        <label className="mb-4 flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.friendlyFire}
            onChange={(event) => onChange({ ...settings, friendlyFire: event.target.checked })}
          />
          Friendly fire
        </label>

        <label className="flex items-center gap-2 text-sm text-slate-300">
          <input
            type="checkbox"
            checked={settings.developmentMode}
            onChange={(event) => onChange({ ...settings, developmentMode: event.target.checked })}
          />
          Development mode (debug hitboxes)
        </label>

        <p className="mt-5 text-xs leading-5 text-slate-500">
          Renderer and quality changes apply the next time a session starts.
        </p>
      </div>
    </div>
  );
}
