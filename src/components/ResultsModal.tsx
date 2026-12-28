import React from 'react';
import { Flag, Home, RotateCcw, Trophy } from 'lucide-react';
import { MissionResult } from '../game/types';

interface ResultsModalProps {
  result: MissionResult;
  onRetry: () => void;
  onMissions: () => void;
  onMenu: () => void;
}

export const ResultsModal: React.FC<ResultsModalProps> = ({
  result,
  onRetry,
  onMissions,
  onMenu,
}) => {
  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-[#04070e]/82 p-4">
      <div
        className={`flex w-full max-w-lg flex-col gap-4 rounded-2xl border bg-[#08101e] p-6 ${
          result.success ? 'border-cyan-400/60' : 'border-red-500/50'
        }`}
      >
        <div className="flex items-center justify-between">
          <div>
            <div
              className={`font-[var(--font-ui)] text-xs font-bold tracking-widest uppercase ${
                result.success ? 'text-cyan-400' : 'text-red-400'
              }`}
            >
              {result.success ? 'MISSION COMPLETE' : 'MISSION FAILED'}
            </div>
            <h2 className="mt-0.5 font-[var(--font-display)] text-2xl font-extrabold text-white">
              {result.title}
            </h2>
          </div>
          {result.success ? (
            <Trophy className="h-10 w-10 text-amber-400" />
          ) : (
            <Flag className="h-10 w-10 text-red-400" />
          )}
        </div>

        <p className="text-sm text-slate-300">{result.summary}</p>

        <div className="grid grid-cols-4 gap-2.5">
          <div className="rounded-xl border border-white/10 bg-[#0d1729] p-2.5 text-center">
            <div className="text-[10px] text-slate-400">REWARD</div>
            <div className="font-[var(--font-display)] text-sm font-bold text-amber-300 tabular-nums">
              +${result.reward.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1729] p-2.5 text-center">
            <div className="text-[10px] text-slate-400">TIME</div>
            <div className="font-[var(--font-display)] text-sm font-bold text-white tabular-nums">
              {result.timeSeconds.toFixed(1)}s
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1729] p-2.5 text-center">
            <div className="text-[10px] text-slate-400">TOP SPEED</div>
            <div className="font-[var(--font-display)] text-sm font-bold text-cyan-300 tabular-nums">
              {result.topSpeedKmh}
            </div>
          </div>
          <div className="rounded-xl border border-white/10 bg-[#0d1729] p-2.5 text-center">
            <div className="text-[10px] text-slate-400">DAMAGE</div>
            <div className="font-[var(--font-display)] text-sm font-bold text-white tabular-nums">
              {result.damagePercent}%
            </div>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5 pt-1">
          <button
            type="button"
            onClick={onRetry}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl bg-cyan-500 font-[var(--font-display)] text-xs font-extrabold text-slate-950 hover:bg-cyan-400"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            RETRY
          </button>
          <button
            type="button"
            onClick={onMissions}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <Flag className="h-3.5 w-3.5 text-cyan-400" />
            Missions
          </button>
          <button
            type="button"
            onClick={onMenu}
            className="flex h-10 items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-[#0f1a2e] font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/50"
          >
            <Home className="h-3.5 w-3.5 text-cyan-400" />
            Menu
          </button>
        </div>
      </div>
    </div>
  );
};
