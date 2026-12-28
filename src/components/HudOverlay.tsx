import React from 'react';
import {
  Camera,
  Flame,
  Gamepad2,
  Lightbulb,
  Map as MapIcon,
  Pause,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { GameSettings, TelemetrySnapshot } from '../game/types';
import { MiniMapCanvas } from './MiniMapCanvas';

interface HudOverlayProps {
  telemetry: TelemetrySnapshot;
  settings: GameSettings;
  showTouch: boolean;
  onCycleCamera: () => void;
  onToggleLights: () => void;
  onToggleAudio: () => void;
  onToggleTouch: () => void;
  onOpenMap: () => void;
  onPause: () => void;
  onRepair: () => void;
}

export const HudOverlay: React.FC<HudOverlayProps> = ({
  telemetry,
  settings,
  showTouch,
  onCycleCamera,
  onToggleLights,
  onToggleAudio,
  onToggleTouch,
  onOpenMap,
  onPause,
  onRepair,
}) => {
  const displaySpeed =
    settings.units === 'mph'
      ? Math.round(telemetry.speedKmh * 0.621371)
      : telemetry.speedKmh;
  const unitLabel = settings.units === 'mph' ? 'MPH' : 'KM/H';
  const rpmPct = Math.round(telemetry.rpm * 100);
  const dmgColor =
    telemetry.condition > 65
      ? 'bg-emerald-400'
      : telemetry.condition > 35
        ? 'bg-amber-400'
        : 'bg-red-500';

  return (
    <div className="pointer-events-none fixed inset-0 z-10 overflow-hidden">
      {/* Subtle Nitro Speed Vignette */}
      {telemetry.nitroActive && settings.motionBlurEnabled && (
        <div
          className="fixed inset-0"
          style={{
            boxShadow: 'inset 0 0 90px 24px rgba(6, 182, 212, 0.34)',
          }}
        />
      )}

      {/* TOP BAR: Mini-Map (Left) · Mission / Banner (Center) · Utility Controls (Right) */}
      <div className="flex items-start justify-between px-3 pt-3 sm:px-5 sm:pt-4">
        {/* Top-Left: Mini-Map + District */}
        <div className="flex flex-col items-start gap-1">
          <div className="pointer-events-auto cursor-pointer" onClick={onOpenMap} title="Open World Map">
            <MiniMapCanvas
              playerX={telemetry.playerX}
              playerZ={telemetry.playerZ}
              playerYaw={telemetry.playerYaw}
              trafficDots={telemetry.trafficDots}
              rivalDots={telemetry.rivalDots}
              target={telemetry.mission?.nextTarget ?? null}
            />
          </div>
          <div className="flex items-center gap-2 rounded-md border border-white/10 bg-[#060c16]/88 px-2 py-0.5 text-[11px] font-medium text-slate-200">
            <span className="font-[var(--font-ui)] tracking-wide text-cyan-300">
              {telemetry.districtName}
            </span>
            <span className="text-slate-500">·</span>
            <span className="uppercase text-slate-400">{telemetry.surface}</span>
          </div>
        </div>

        {/* Top-Center: Active Mission Objective + Directional Chevron */}
        <div className="flex flex-col items-center gap-2">
          {telemetry.mission && (
            <div className="flex items-center gap-4 rounded-xl border border-cyan-400/35 bg-[#060c16]/88 px-4 py-2">
              <div className="flex flex-col">
                <span className="font-[var(--font-ui)] text-[10px] tracking-wider text-cyan-300 uppercase">
                  {telemetry.mission.title}
                </span>
                <span className="font-[var(--font-display)] text-sm font-bold tabular-nums text-white">
                  {telemetry.mission.mode === 'drift'
                    ? `${telemetry.mission.progress.toLocaleString()} / ${telemetry.mission.total.toLocaleString()} PTS`
                    : `${telemetry.mission.progress} / ${telemetry.mission.total} GATES`}
                </span>
              </div>
              {telemetry.mission.mode === 'street_race' && telemetry.mission.position && (
                <div className="border-l border-white/15 pl-3 text-center">
                  <div className="text-[10px] text-slate-400">POS</div>
                  <div className="font-[var(--font-display)] text-sm font-bold text-amber-300 tabular-nums">
                    {telemetry.mission.position}/{telemetry.mission.totalRacers}
                  </div>
                </div>
              )}
              {telemetry.mission.timeLimit > 0 && (
                <div className="border-l border-white/15 pl-3 text-center">
                  <div className="text-[10px] text-slate-400">TIME</div>
                  <div
                    className={`font-[var(--font-display)] text-sm font-bold tabular-nums ${
                      telemetry.mission.timeLimit - telemetry.mission.timer < 12
                        ? 'text-red-400'
                        : 'text-white'
                    }`}
                  >
                    {Math.max(0, telemetry.mission.timeLimit - telemetry.mission.timer).toFixed(1)}s
                  </div>
                </div>
              )}
              {telemetry.mission.nextTarget && (
                <div className="flex items-center gap-1.5 border-l border-white/15 pl-3">
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    style={{ transform: `rotate(${(-telemetry.mission.bearingAngle * 180) / Math.PI}deg)` }}
                    className="text-cyan-400"
                  >
                    <path d="M12 2L20 20L12 15.5L4 20L12 2Z" fill="currentColor" />
                  </svg>
                  <span className="font-[var(--font-display)] text-xs font-bold tabular-nums text-cyan-200">
                    {telemetry.mission.distanceToTarget}m
                  </span>
                </div>
              )}
            </div>
          )}

          {telemetry.activeDrift > 40 && (
            <div className="rounded-lg border border-amber-400/50 bg-[#0b0f1a]/88 px-3 py-1 font-[var(--font-display)] text-xs font-bold tracking-wider text-amber-300 tabular-nums">
              DRIFT +{telemetry.activeDrift.toLocaleString()}
            </div>
          )}

          {telemetry.bannerText && (
            <div className="rounded-lg border border-cyan-400/40 bg-[#060c16]/90 px-4 py-1.5 font-[var(--font-ui)] text-xs font-semibold tracking-widest text-cyan-200 uppercase">
              {telemetry.bannerText}
            </div>
          )}

          {telemetry.repairNearby && (
            <button
              type="button"
              onClick={onRepair}
              className="pointer-events-auto flex items-center gap-1.5 rounded-lg border border-emerald-400/60 bg-emerald-600/85 px-3 py-1.5 font-[var(--font-ui)] text-xs font-bold text-white"
            >
              <Wrench className="h-3.5 w-3.5" />
              Repair &amp; Recharge
            </button>
          )}
        </div>

        {/* Top-Right: Quick Action Strip */}
        <div className="pointer-events-auto flex items-center gap-1.5">
          <button
            type="button"
            onClick={onCycleCamera}
            title="Switch Camera (C)"
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#060c16]/88 px-2.5 text-[11px] font-semibold uppercase tracking-wide text-slate-200 hover:border-cyan-400/60"
          >
            <Camera className="h-4 w-4 text-cyan-400" />
            <span className="hidden sm:inline">{telemetry.cameraMode}</span>
          </button>
          <button
            type="button"
            onClick={onToggleLights}
            title="Headlights (L)"
            className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
              telemetry.headlightsOn
                ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-200'
                : 'border-white/15 bg-[#060c16]/88 text-slate-400'
            }`}
          >
            <Lightbulb className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleTouch}
            title="Toggle Touch Controls"
            className={`flex h-9 w-9 items-center justify-center rounded-lg border ${
              showTouch
                ? 'border-cyan-400/60 bg-cyan-500/25 text-cyan-200'
                : 'border-white/15 bg-[#060c16]/88 text-slate-400'
            }`}
          >
            <Gamepad2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenMap}
            title="World Map"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#060c16]/88 text-slate-200 hover:border-cyan-400/60"
          >
            <MapIcon className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onToggleAudio}
            title="Toggle Audio"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#060c16]/88 text-slate-200 hover:border-cyan-400/60"
          >
            {settings.audioEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
          <button
            type="button"
            onClick={onPause}
            title="Pause (Esc)"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-400/40 bg-[#060c16]/90 text-white hover:bg-cyan-500/25"
          >
            <Pause className="h-4 w-4" />
          </button>
        </div>
      </div>

      {/* BOTTOM CLUSTER: Digital Instrument Pod (pushed to bottom-center when touch controls active) */}
      <div
        className={`fixed bottom-3 flex flex-col gap-1.5 sm:bottom-4 ${
          showTouch ? 'left-1/2 -translate-x-1/2' : 'right-4 sm:right-6'
        }`}
      >
        <div className="flex items-center gap-3.5 rounded-xl border border-cyan-400/35 bg-[#060c16]/90 px-4 py-2">
          {/* Gear Box */}
          <div className="flex h-12 w-12 flex-col items-center justify-center rounded-lg border border-white/15 bg-[#0c1628]">
            <span className="text-[9px] font-semibold text-slate-400">GEAR</span>
            <span
              className={`font-[var(--font-display)] text-xl font-extrabold leading-none ${
                telemetry.gear === 'R' ? 'text-amber-400' : 'text-cyan-300'
              }`}
            >
              {telemetry.gear}
            </span>
          </div>

          {/* Speed Readout */}
          <div className="flex flex-col items-end">
            <span className="font-[var(--font-display)] text-3xl font-extrabold leading-none tracking-tight tabular-nums text-white sm:text-4xl">
              {displaySpeed}
            </span>
            <span className="font-[var(--font-ui)] text-[10px] font-semibold tracking-widest text-cyan-300">
              {unitLabel}
            </span>
          </div>

          {/* RPM / Nitro / Condition Bars */}
          <div className="flex w-28 flex-col gap-1.5 sm:w-32">
            {/* RPM Bar */}
            <div>
              <div className="mb-0.5 flex justify-between text-[9px] font-semibold text-slate-400">
                <span>RPM</span>
                <span className="tabular-nums">{rpmPct}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-75 ${
                    rpmPct > 86 ? 'bg-red-500' : 'bg-cyan-400'
                  }`}
                  style={{ width: `${rpmPct}%` }}
                />
              </div>
            </div>

            {/* Nitro Meter */}
            <div>
              <div className="mb-0.5 flex items-center justify-between text-[9px] font-semibold text-amber-300">
                <span className="flex items-center gap-0.5">
                  <Flame className="h-2.5 w-2.5" /> NOS
                </span>
                <span className="tabular-nums">{telemetry.nitro}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className="h-full bg-amber-400 transition-[width] duration-75"
                  style={{ width: `${telemetry.nitro}%` }}
                />
              </div>
            </div>

            {/* Vehicle Condition */}
            <div>
              <div className="mb-0.5 flex justify-between text-[9px] font-semibold text-slate-400">
                <span>BODY</span>
                <span className="tabular-nums">{telemetry.condition}%</span>
              </div>
              <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full transition-[width] duration-150 ${dmgColor}`}
                  style={{ width: `${telemetry.condition}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Turn indicator & subtle control hint (desktop) */}
        {!showTouch && (
          <div className="flex items-center justify-end gap-2 px-1 text-[10px] text-slate-300/90">
            <span className={telemetry.leftIndicator ? 'font-bold text-amber-400' : 'text-slate-500'}>◀ Q</span>
            <span className={telemetry.rightIndicator ? 'font-bold text-amber-400' : 'text-slate-500'}>E ▶</span>
            <span className="text-slate-500">·</span>
            <span>WASD Drive</span>
            <span className="text-slate-500">·</span>
            <span>Space Drift</span>
            <span className="text-slate-500">·</span>
            <span>Shift Nitro</span>
            <span className="text-slate-500">·</span>
            <span>C Cam</span>
          </div>
        )}
      </div>
    </div>
  );
};
