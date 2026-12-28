import React from 'react';
import { ArrowLeft, Maximize2, RotateCcw } from 'lucide-react';
import {
  CameraMode,
  GameSettings,
  GraphicsQuality,
  SteeringMode,
  WeatherMode,
} from '../game/types';

interface SettingsScreenProps {
  settings: GameSettings;
  onChange: (next: GameSettings) => void;
  onBack: () => void;
  onFullscreen: () => void;
  onResetSave: () => void;
}

const WEATHER_OPTIONS: Array<{ id: WeatherMode; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'sunset', label: 'Sunset' },
  { id: 'night', label: 'Night' },
  { id: 'rain', label: 'Rain' },
  { id: 'fog', label: 'Fog' },
  { id: 'cloudy', label: 'Cloudy' },
];

export const SettingsScreen: React.FC<SettingsScreenProps> = ({
  settings,
  onChange,
  onBack,
  onFullscreen,
  onResetSave,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#050911]/95 p-4 sm:p-6">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0c1628] px-3 font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/60"
          >
            <ArrowLeft className="h-4 w-4 text-cyan-400" />
            BACK
          </button>
          <h2 className="font-[var(--font-display)] text-lg font-extrabold tracking-wider text-white">
            SETTINGS
          </h2>
        </div>

        <button
          type="button"
          onClick={onFullscreen}
          className="flex h-9 items-center gap-1.5 rounded-lg border border-cyan-400/50 bg-[#0c1628] px-3 font-[var(--font-ui)] text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
        >
          <Maximize2 className="h-4 w-4" />
          Fullscreen Landscape
        </button>
      </div>

      {/* 2-Column Landscape Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-1 gap-3 overflow-y-auto md:grid-cols-2">
        {/* Column 1: Graphics & Weather */}
        <div className="flex flex-col gap-3 rounded-2xl border border-white/12 bg-[#0a1324] p-4">
          <div>
            <div className="mb-2 font-[var(--font-ui)] text-xs font-bold tracking-wider text-cyan-300 uppercase">
              Graphics Quality
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['low', 'medium', 'high', 'ultra'] as GraphicsQuality[]).map((q) => (
                <button
                  key={q}
                  type="button"
                  onClick={() => onChange({ ...settings, graphics: q })}
                  className={`rounded-lg py-2 font-[var(--font-ui)] text-xs font-bold uppercase ${
                    settings.graphics === q
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0f1a2e] text-slate-200'
                  }`}
                >
                  {q}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-[var(--font-ui)] text-xs font-bold tracking-wider text-cyan-300 uppercase">
              Time &amp; Weather
            </div>
            <div className="grid grid-cols-4 gap-2">
              {WEATHER_OPTIONS.map((w) => (
                <button
                  key={w.id}
                  type="button"
                  onClick={() => onChange({ ...settings, weather: w.id })}
                  className={`rounded-lg py-1.5 font-[var(--font-ui)] text-xs font-semibold ${
                    settings.weather === w.id
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0f1a2e] text-slate-200'
                  }`}
                >
                  {w.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-2 font-[var(--font-ui)] text-xs font-bold tracking-wider text-cyan-300 uppercase">
              Camera Mode
            </div>
            <div className="grid grid-cols-4 gap-2">
              {(['chase', 'cockpit', 'hood', 'cinematic'] as CameraMode[]).map((cm) => (
                <button
                  key={cm}
                  type="button"
                  onClick={() => onChange({ ...settings, cameraMode: cm })}
                  className={`rounded-lg py-1.5 font-[var(--font-ui)] text-xs font-semibold capitalize ${
                    settings.cameraMode === cm
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0f1a2e] text-slate-200'
                  }`}
                >
                  {cm}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs font-medium text-slate-200">Nitro Speed Vignette</span>
            <button
              type="button"
              onClick={() => onChange({ ...settings, motionBlurEnabled: !settings.motionBlurEnabled })}
              className={`rounded-lg px-3 py-1 font-[var(--font-ui)] text-xs font-bold ${
                settings.motionBlurEnabled
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-white/15 bg-[#0f1a2e] text-slate-400'
              }`}
            >
              {settings.motionBlurEnabled ? 'ON' : 'OFF'}
            </button>
          </div>
        </div>

        {/* Column 2: Controls & Audio */}
        <div className="flex flex-col justify-between gap-3 rounded-2xl border border-white/12 bg-[#0a1324] p-4">
          <div className="flex flex-col gap-3">
            <div>
              <div className="mb-2 font-[var(--font-ui)] text-xs font-bold tracking-wider text-cyan-300 uppercase">
                Mobile Steering Style
              </div>
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    ['buttons', 'Arrows'],
                    ['wheel', 'Wheel'],
                    ['joystick', 'Joystick'],
                  ] as Array<[SteeringMode, string]>
                ).map(([sm, label]) => (
                  <button
                    key={sm}
                    type="button"
                    onClick={() => onChange({ ...settings, steeringMode: sm })}
                    className={`rounded-lg py-2 font-[var(--font-ui)] text-xs font-semibold ${
                      settings.steeringMode === sm
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-white/15 bg-[#0f1a2e] text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-200">Speed Units</span>
              <div className="flex gap-1.5">
                {(['kmh', 'mph'] as const).map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => onChange({ ...settings, units: u })}
                    className={`rounded-lg px-3 py-1 font-[var(--font-ui)] text-xs font-bold uppercase ${
                      settings.units === u
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-white/15 bg-[#0f1a2e] text-slate-300'
                    }`}
                  >
                    {u === 'kmh' ? 'KM/H' : 'MPH'}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-200">Master Audio</span>
              <button
                type="button"
                onClick={() => onChange({ ...settings, audioEnabled: !settings.audioEnabled })}
                className={`rounded-lg px-3 py-1 font-[var(--font-ui)] text-xs font-bold ${
                  settings.audioEnabled
                    ? 'bg-cyan-500 text-slate-950'
                    : 'border border-white/15 bg-[#0f1a2e] text-slate-400'
                }`}
              >
                {settings.audioEnabled ? 'ON' : 'MUTED'}
              </button>
            </div>

            <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
              <span>Engine Volume</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.engineVolume}
                onChange={(e) => onChange({ ...settings, engineVolume: parseFloat(e.target.value) })}
                className="w-36 accent-cyan-400"
              />
            </label>

            <label className="flex items-center justify-between gap-4 text-xs text-slate-300">
              <span>SFX &amp; Ambience</span>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={settings.sfxVolume}
                onChange={(e) => onChange({ ...settings, sfxVolume: parseFloat(e.target.value) })}
                className="w-36 accent-cyan-400"
              />
            </label>
          </div>

          <div className="flex items-center justify-between border-t border-white/10 pt-3">
            <span className="text-[11px] text-slate-400">Progress saved automatically in browser</span>
            <button
              type="button"
              onClick={onResetSave}
              className="flex items-center gap-1.5 rounded-lg border border-red-500/40 bg-red-950/50 px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold text-red-300 hover:bg-red-900/50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
