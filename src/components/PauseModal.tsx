import React from 'react';
import { Home, Play, RotateCcw, Settings, Wrench } from 'lucide-react';

interface PauseModalProps {
  onResume: () => void;
  onRestart: () => void;
  onGarage: () => void;
  onSettings: () => void;
  onMenu: () => void;
}

export const PauseModal: React.FC<PauseModalProps> = ({
  onResume,
  onRestart,
  onGarage,
  onSettings,
  onMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04070e]/78 p-4">
      <div className="flex w-full max-w-md flex-col gap-3 rounded-2xl border border-cyan-400/35 bg-[#08101e] p-6">
        <div className="text-center">
          <h2 className="font-[var(--font-display)] text-2xl font-extrabold tracking-widest text-white">
            PAUSED
          </h2>
          <p className="mt-1 text-xs text-slate-400">Press Esc or P to resume driving</p>
        </div>

        <div className="mt-2 grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onResume}
            className="col-span-2 flex h-11 items-center justify-center gap-2 rounded-xl bg-cyan-500 font-[var(--font-display)] text-sm font-extrabold tracking-widest text-slate-950 hover:bg-cyan-400"
          >
            <Play className="h-4 w-4 fill-slate-950" />
            RESUME
          </button>
          <button
            type="button"
            onClick={onRestart}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <RotateCcw className="h-4 w-4 text-cyan-400" />
            Restart
          </button>
          <button
            type="button"
            onClick={onGarage}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <Wrench className="h-4 w-4 text-cyan-400" />
            Garage
          </button>
          <button
            type="button"
            onClick={onSettings}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <Settings className="h-4 w-4 text-cyan-400" />
            Settings
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <Home className="h-4 w-4 text-cyan-400" />
            Main Menu
          </button>
        </div>
      </div>
    </div>
  );
};
