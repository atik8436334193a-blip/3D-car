import React from 'react';
import {
  Compass,
  Flag,
  Maximize2,
  Play,
  Settings,
  Volume2,
  VolumeX,
  Wrench,
} from 'lucide-react';
import { VehicleSpec } from '../game/types';

interface MainMenuProps {
  credits: number;
  selectedVehicle: VehicleSpec;
  audioEnabled: boolean;
  onPlay: () => void;
  onGarage: () => void;
  onMap: () => void;
  onMissions: () => void;
  onSettings: () => void;
  onToggleAudio: () => void;
  onFullscreen: () => void;
}

export const MainMenu: React.FC<MainMenuProps> = ({
  credits,
  selectedVehicle,
  audioEnabled,
  onPlay,
  onGarage,
  onMap,
  onMissions,
  onSettings,
  onToggleAudio,
  onFullscreen,
}) => {
  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between p-5 sm:p-7">
      {/* Subtle dark gradient scrim on left side so title reads clearly over live 3D city */}
      <div
        className="pointer-events-none fixed inset-0 -z-10"
        style={{
          background:
            'linear-gradient(95deg, rgba(4,8,16,0.9) 0%, rgba(4,8,16,0.55) 36%, rgba(4,8,16,0.08) 70%, rgba(4,8,16,0.22) 100%)',
        }}
      />

      {/* Top Row: Quiet vehicle info + Credits & Utility */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-xs text-slate-300">
          <span className="font-[var(--font-ui)] font-semibold tracking-wider text-cyan-300 uppercase">
            {selectedVehicle.name}
          </span>
          <span className="text-slate-500">·</span>
          <span>{selectedVehicle.category}</span>
          <span className="text-slate-500">·</span>
          <span className="tabular-nums">{selectedVehicle.stats.maxSpeedKmh} km/h</span>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="rounded-lg border border-amber-400/35 bg-[#060c16]/88 px-3 py-1.5 font-[var(--font-display)] text-sm font-bold text-amber-300 tabular-nums">
            ${credits.toLocaleString()}
          </div>
          <button
            type="button"
            onClick={onToggleAudio}
            aria-label="Toggle Sound"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#060c16]/88 text-slate-200 hover:border-cyan-400/60"
          >
            {audioEnabled ? <Volume2 className="h-4 w-4 text-cyan-400" /> : <VolumeX className="h-4 w-4 text-slate-500" />}
          </button>
          <button
            type="button"
            onClick={onFullscreen}
            aria-label="Fullscreen Landscape"
            title="Fullscreen Landscape"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-white/15 bg-[#060c16]/88 text-slate-200 hover:border-cyan-400/60"
          >
            <Maximize2 className="h-4 w-4 text-cyan-400" />
          </button>
        </div>
      </div>

      {/* Center-Left: Bespoke SVG Logo Lockup + Horizontal-friendly Navigation */}
      <div className="flex max-w-sm flex-col items-start gap-5">
        <div className="flex flex-col gap-1.5">
          <svg
            viewBox="0 0 380 86"
            className="w-[270px] sm:w-[340px]"
            aria-label="NEON DRIVE"
          >
            <defs>
              <linearGradient id="ndGrad" x1="0" y1="0" x2="1" y2="1">
                <stop offset="0%" stopColor="#ffffff" />
                <stop offset="65%" stopColor="#bae6fd" />
                <stop offset="100%" stopColor="#06b6d4" />
              </linearGradient>
            </defs>
            <path d="M2 14 L56 14 L48 22 L2 22 Z" fill="#06b6d4" />
            <path d="M64 14 L82 14 L74 22 L56 22 Z" fill="#3b82f6" />
            <text
              x="0"
              y="62"
              fill="url(#ndGrad)"
              fontFamily="Orbitron, sans-serif"
              fontWeight="800"
              fontSize="48"
              letterSpacing="3"
            >
              NEON DRIVE
            </text>
            <text
              x="3"
              y="81"
              fill="#7dd3fc"
              fontFamily="Chakra Petch, sans-serif"
              fontWeight="600"
              fontSize="13"
              letterSpacing="5.5"
            >
              OPEN WORLD SIMULATOR
            </text>
          </svg>
        </div>

        <nav className="pointer-events-auto flex w-full max-w-[260px] flex-col gap-2">
          <button
            type="button"
            onClick={onPlay}
            className="flex h-12 items-center justify-between rounded-xl border border-cyan-300/80 bg-cyan-500 px-5 font-[var(--font-display)] text-sm font-extrabold tracking-widest text-slate-950 transition-transform hover:bg-cyan-400 active:scale-[0.98]"
          >
            <span>PLAY</span>
            <Play className="h-4 w-4 fill-slate-950" />
          </button>

          <button
            type="button"
            onClick={onGarage}
            className="flex h-10 items-center justify-between rounded-xl border border-white/15 bg-[#070f1d]/88 px-5 font-[var(--font-ui)] text-sm font-semibold tracking-wider text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200"
          >
            <span>GARAGE</span>
            <Wrench className="h-4 w-4 text-cyan-400" />
          </button>

          <button
            type="button"
            onClick={onMap}
            className="flex h-10 items-center justify-between rounded-xl border border-white/15 bg-[#070f1d]/88 px-5 font-[var(--font-ui)] text-sm font-semibold tracking-wider text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200"
          >
            <span>WORLD MAP</span>
            <Compass className="h-4 w-4 text-cyan-400" />
          </button>

          <button
            type="button"
            onClick={onMissions}
            className="flex h-10 items-center justify-between rounded-xl border border-white/15 bg-[#070f1d]/88 px-5 font-[var(--font-ui)] text-sm font-semibold tracking-wider text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200"
          >
            <span>MISSIONS</span>
            <Flag className="h-4 w-4 text-cyan-400" />
          </button>

          <button
            type="button"
            onClick={onSettings}
            className="flex h-10 items-center justify-between rounded-xl border border-white/15 bg-[#070f1d]/88 px-5 font-[var(--font-ui)] text-sm font-semibold tracking-wider text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200"
          >
            <span>SETTINGS</span>
            <Settings className="h-4 w-4 text-cyan-400" />
          </button>
        </nav>
      </div>

      {/* Bottom Row: Single flat control hint line */}
      <div className="flex items-center justify-between text-[11px] text-slate-300/90">
        <span>WASD Drive · Space Drift · Shift Nitro · C Camera · L Lights · Esc Pause</span>
        <span className="font-[var(--font-ui)] tracking-wider text-cyan-400/90">
          LANDSCAPE 16:9
        </span>
      </div>
    </div>
  );
};
