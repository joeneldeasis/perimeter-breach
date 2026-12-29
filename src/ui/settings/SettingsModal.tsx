import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  BINDING_LABELS,
  DEFAULT_KEY_BINDINGS,
  formatBindingCode,
  type BindingAction,
} from "../../shared/keybindings";
import type { BotDifficulty, GameSettings, QualityLevel, RendererPreference } from "../../shared/types";
import { TacticalPanel } from "../shell/TacticalPanel";

type SettingsTab = "graphics" | "audio" | "mouse" | "keys" | "gameplay";

interface SettingsModalProps {
  settings: GameSettings;
  onChange: (settings: GameSettings) => void;
  onClose: () => void;
}

export function SettingsModal({ settings, onChange, onClose }: SettingsModalProps) {
  const [tab, setTab] = useState<SettingsTab>("graphics");
  const [captureAction, setCaptureAction] = useState<BindingAction | null>(null);

  const setBinding = (action: BindingAction, code: string): void => {
    onChange({
      ...settings,
      keybindings: { ...settings.keybindings, [action]: code },
    });
    setCaptureAction(null);
  };

  return (
    <div
      className="absolute inset-0 z-40 flex items-center justify-center bg-black/75 p-4 sm:p-8"
      role="dialog"
    >
      <TacticalPanel wide className="max-h-[90vh] overflow-hidden">
        <div className="flex items-center justify-between border-b border-[#1e2736] px-5 py-3">
          <h2 className="text-sm font-semibold tracking-[0.22em] uppercase text-[#e8d5a8]">Settings</h2>
          <button
            className="border border-[#2a3344] px-3 py-1 text-[10px] uppercase tracking-wider text-slate-400 hover:text-slate-200"
            onClick={onClose}
            type="button"
          >
            Close
          </button>
        </div>
        <div
          className="flex flex-col md:flex-row"
        >
          <nav className="flex gap-1 border-b border-[#1e2736] p-2 md:w-44 md:flex-col md:border-b-0 md:border-r">
            {(
              [
                ["graphics", "Graphics"],
                ["audio", "Audio"],
                ["mouse", "Mouse"],
                ["keys", "Key bindings"],
                ["gameplay", "Gameplay"],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                className={`px-3 py-2 text-left text-[11px] uppercase tracking-[0.16em] ${
                  tab === id ? "bg-[#c9a227]/15 text-[#e8d5a8]" : "text-slate-500 hover:text-slate-300"
                }`}
                onClick={() => setTab(id)}
                type="button"
              >
                {label}
              </button>
            ))}
          </nav>
          <div className="flex-1 overflow-y-auto p-5 text-sm text-slate-300">
            {tab === "graphics" ? <GraphicsTab settings={settings} onChange={onChange} /> : null}
            {tab === "audio" ? <AudioTab settings={settings} onChange={onChange} /> : null}
            {tab === "mouse" ? <MouseTab settings={settings} onChange={onChange} /> : null}
            {tab === "keys" ? (
              <KeysTab
                settings={settings}
                captureAction={captureAction}
                onCapture={setCaptureAction}
                onBinding={setBinding}
              />
            ) : null}
            {tab === "gameplay" ? <GameplayTab settings={settings} onChange={onChange} /> : null}
          </div>
        </div>
      </TacticalPanel>
      {captureAction ? (
        <CaptureOverlay
          action={captureAction}
          onCancel={() => setCaptureAction(null)}
          onCode={(code) => setBinding(captureAction, code)}
        />
      ) : null}
    </div>
  );
}

function GraphicsTab({
  settings,
  onChange,
}: {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
}) {
  return (
    <div className="space-y-4">
      <Field label={`Quality · ${settings.quality}`}>
        <select
          className="field-input"
          value={settings.quality}
          onChange={(e) => onChange({ ...settings, quality: e.target.value as QualityLevel })}
        >
          <option value="low">Low</option>
          <option value="medium">Medium</option>
          <option value="high">High</option>
          <option value="ultra">Ultra</option>
        </select>
      </Field>
      <Field label={`Exposure · ${settings.exposure.toFixed(2)}`}>
        <input
          className="w-full"
          type="range"
          min={0.6}
          max={1.6}
          step={0.05}
          value={settings.exposure}
          onChange={(e) => onChange({ ...settings, exposure: Number(e.target.value) })}
        />
      </Field>
      <Field label="Renderer">
        <select
          className="field-input"
          value={settings.rendererBackend}
          onChange={(e) => onChange({ ...settings, rendererBackend: e.target.value as RendererPreference })}
        >
          <option value="auto">Auto</option>
          <option value="webgpu">WebGPU</option>
          <option value="webgl2">WebGL 2</option>
        </select>
      </Field>
      <Toggle
        label="Shadows"
        checked={settings.shadows}
        onChange={(checked) => onChange({ ...settings, shadows: checked })}
      />
      <Field label={`Render distance · ${Math.round(settings.renderDistanceScale * 100)}%`}>
        <input
          className="w-full"
          type="range"
          min={65}
          max={135}
          step={5}
          value={Math.round(settings.renderDistanceScale * 100)}
          onChange={(e) => onChange({ ...settings, renderDistanceScale: Number(e.target.value) / 100 })}
        />
      </Field>
      <Toggle
        label="Dynamic resolution (keeps frame time stable)"
        checked={settings.dynamicResolution}
        onChange={(checked) => onChange({ ...settings, dynamicResolution: checked })}
      />
      <Toggle
        label="Subtle bloom (Ultra preset only)"
        checked={settings.bloom}
        onChange={(checked) => onChange({ ...settings, bloom: checked })}
      />
      <Toggle
        label="Show detailed performance overlay"
        checked={settings.showPerf}
        onChange={(checked) => onChange({ ...settings, showPerf: checked })}
      />
      <p className="text-xs text-slate-500">Renderer and quality changes apply on the next session start.</p>
    </div>
  );
}

function VolumeSlider({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
}) {
  return (
    <Field label={`${label} · ${Math.round(value * 100)}%`}>
      <input
        className="w-full"
        type="range"
        min={0}
        max={1}
        step={0.05}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </Field>
  );
}

function AudioTab({
  settings,
  onChange,
}: {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
}) {
  return (
    <span
      className="block space-y-4"
    >
      <Field label={`Master volume · ${Math.round(settings.masterVolume * 100)}%`}>
        <input
          className="w-full"
          type="range"
          min={0}
          max={1}
          step={0.05}
          value={settings.masterVolume}
          onChange={(e) => onChange({ ...settings, masterVolume: Number(e.target.value) })}
        />
      </Field>
      <VolumeSlider
        label="Weapons & impacts"
        value={settings.volumeWeapons}
        onChange={(volumeWeapons) => onChange({ ...settings, volumeWeapons, effectsVolume: volumeWeapons })}
      />
      <VolumeSlider
        label="Footsteps"
        value={settings.volumeFootsteps}
        onChange={(volumeFootsteps) => onChange({ ...settings, volumeFootsteps })}
      />
      <VolumeSlider
        label="Environment"
        value={settings.volumeEnvironment}
        onChange={(volumeEnvironment) => onChange({ ...settings, volumeEnvironment })}
      />
      <VolumeSlider
        label="UI"
        value={settings.volumeUi}
        onChange={(volumeUi) => onChange({ ...settings, volumeUi })}
      />
      <VolumeSlider
        label="Round announcements"
        value={settings.volumeAnnouncements}
        onChange={(volumeAnnouncements) => onChange({ ...settings, volumeAnnouncements })}
      />
      <p className="text-xs text-slate-500">
        Spatial 3D audio unlocks after you click to play. All sounds are procedural (original) synthesis.
      </p>
    </span>
  );
}

function MouseTab({
  settings,
  onChange,
}: {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
}) {
  return (
    <div className="space-y-4">
      <Field label={`Sensitivity · ${settings.sensitivity.toFixed(2)}`}>
        <input
          className="w-full"
          type="range"
          min={0.1}
          max={4}
          step={0.05}
          value={settings.sensitivity}
          onChange={(e) => onChange({ ...settings, sensitivity: Number(e.target.value) })}
        />
      </Field>
      <Field label={`Field of view · ${Math.round(settings.fov)}`}>
        <input
          className="w-full"
          type="range"
          min={70}
          max={110}
          step={1}
          value={settings.fov}
          onChange={(e) => onChange({ ...settings, fov: Number(e.target.value) })}
        />
      </Field>
      <Toggle
        label="Invert vertical look"
        checked={settings.invertY}
        onChange={(checked) => onChange({ ...settings, invertY: checked })}
      />
      <Toggle
        label="Head bobbing"
        checked={settings.headBob}
        onChange={(checked) => onChange({ ...settings, headBob: checked })}
      />
    </div>
  );
}

function GameplayTab({
  settings,
  onChange,
}: {
  settings: GameSettings;
  onChange: (s: GameSettings) => void;
}) {
  return (
    <div className="space-y-4">
      <Field label="Bot difficulty">
        <select
          className="field-input"
          value={settings.botDifficulty}
          onChange={(e) => onChange({ ...settings, botDifficulty: e.target.value as BotDifficulty })}
        >
          <option value="easy">Easy</option>
          <option value="normal">Normal</option>
          <option value="hard">Hard</option>
          <option value="expert">Expert</option>
        </select>
      </Field>
      <Toggle
        label="Friendly fire"
        checked={settings.friendlyFire}
        onChange={(checked) => onChange({ ...settings, friendlyFire: checked })}
      />
      <Toggle
        label="HUD frame rate"
        checked={settings.hudShowFps}
        onChange={(checked) => onChange({ ...settings, hudShowFps: checked })}
      />
      <Toggle
        label="HUD latency (offline)"
        checked={settings.hudShowLatency}
        onChange={(checked) => onChange({ ...settings, hudShowLatency: checked })}
      />
      <Toggle
        label="Development mode (hitboxes)"
        checked={settings.developmentMode}
        onChange={(checked) => onChange({ ...settings, developmentMode: checked })}
      />
      <Field label="Flashbang intensity">
        <input
          className="field-input w-full"
          type="range"
          min={0}
          max={100}
          value={Math.round(settings.flashIntensity * 100)}
          onChange={(e) =>
            onChange({ ...settings, flashIntensity: Number(e.target.value) / 100, screenEffects: true })
          }
        />
        <p className="mt-1 text-[10px] text-slate-500">
          {Math.round(settings.flashIntensity * 100)}% — set to 0 to disable whiteout
        </p>
      </Field>
      <Toggle
        label="Screen effects (flash, smoke vignette)"
        checked={settings.screenEffects}
        onChange={(checked) => onChange({ ...settings, screenEffects: checked })}
      />
    </div>
  );
}

function KeysTab({
  settings,
  captureAction,
  onCapture,
}: {
  settings: GameSettings;
  captureAction: BindingAction | null;
  onCapture: (action: BindingAction | null) => void;
  onBinding: (action: BindingAction, code: string) => void;
}) {
  return (
    <ul className="space-y-2">
      {(Object.keys(DEFAULT_KEY_BINDINGS) as BindingAction[]).map((action) => (
        <li key={action} className="flex items-center justify-between border border-[#1e2736] px-3 py-2">
          <span className="text-slate-400">{BINDING_LABELS[action]}</span>
          <button
            className="min-w-[4.5rem] border border-[#2a3344] px-2 py-1 font-mono text-xs text-[#e8d5a8] hover:bg-[#121820]"
            onClick={() => onCapture(action)}
            type="button"
          >
            {captureAction === action ? "…" : formatBindingCode(settings.keybindings[action])}
          </button>
        </li>
      ))}
    </ul>
  );
}

function CaptureOverlay({
  action,
  onCancel,
  onCode,
}: {
  action: BindingAction;
  onCancel: () => void;
  onCode: (code: string) => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    ref.current?.focus();
  }, []);
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>): void => {
    event.preventDefault();
    event.stopPropagation();
    if (event.code === "Escape") {
      onCancel();
      return;
    }
    onCode(event.code);
  };
  return (
    <div
      className="absolute inset-0 z-50 flex items-center justify-center bg-black/80"
      onKeyDown={onKeyDown}
      ref={ref}
      role="presentation"
      tabIndex={0}
    >
      <div className="border border-[#c9a227]/40 bg-[#0d1118] px-8 py-6 text-center">
        <p className="text-[10px] uppercase tracking-[0.3em] text-slate-500">Assign key</p>
        <p className="mt-2 text-lg text-[#e8d5a8]">{BINDING_LABELS[action]}</p>
        <p className="mt-3 text-sm text-slate-400">Press a key or Esc to cancel</p>
      </div>
    </div>
  );
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="block">
      <span className="text-xs uppercase tracking-[0.14em] text-slate-500">{label}</span>
      <div className="mt-2">{children}</div>
    </label>
  );
}

function Toggle({
  label,
  checked,
  onChange,
}: {
  label: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-slate-300">
      <input checked={checked} onChange={(e) => onChange(e.target.checked)} type="checkbox" />
      {label}
    </label>
  );
}

