import React from 'react';
import { ArrowLeft, CheckCircle2, CloudRain, Flag, Play, Timer } from 'lucide-react';
import { MISSIONS } from '../game/catalog';
import { MissionDef } from '../game/types';

interface MissionsScreenProps {
  completedMissions: string[];
  onStartMission: (m: MissionDef) => void;
  onBack: () => void;
}

export const MissionsScreen: React.FC<MissionsScreenProps> = ({
  completedMissions,
  onStartMission,
  onBack,
}) => {
  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#050911]/95 p-4 sm:p-6">
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#0c1628] px-3 font-[var(--font-ui)] text-xs font-semibold text-white hover:border-cyan-400/60"
          >
            <ArrowLeft className="h-4 w-4 text-cyan-400" />
            BACK
          </button>
          <div>
            <h2 className="font-[var(--font-display)] text-lg font-extrabold tracking-wider text-white">
              MISSIONS &amp; GAME MODES
            </h2>
            <p className="text-[11px] text-slate-400">
              7 distinct modes across Neon City — earn credits to unlock hypercars and upgrades
            </p>
          </div>
        </div>
        <div className="font-[var(--font-ui)] text-xs font-semibold text-cyan-300 tabular-nums">
          {completedMissions.length} / {MISSIONS.length - 1} Completed
        </div>
      </div>

      {/* Responsive 16:9 Grid */}
      <div className="grid min-h-0 flex-1 grid-cols-2 gap-3 overflow-y-auto pr-1 lg:grid-cols-3">
        {MISSIONS.map((m) => {
          const done = completedMissions.includes(m.id);
          return (
            <div
              key={m.id}
              className="flex flex-col justify-between gap-2.5 rounded-xl border border-white/12 bg-[#0a1324] p-3.5 hover:border-cyan-400/50"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-[10px] font-semibold tracking-wider text-cyan-400 uppercase">
                      {m.mode.replace('_', ' ')} · {m.difficulty}
                    </div>
                    <h3 className="mt-0.5 font-[var(--font-ui)] text-sm font-bold text-white">
                      {m.title}
                    </h3>
                  </div>
                  {done && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />}
                </div>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-300">
                  {m.description}
                </p>
              </div>

              <div className="flex flex-col gap-2 border-t border-white/10 pt-2">
                <div className="flex items-center justify-between text-[11px] text-slate-300">
                  <span className="flex items-center gap-1">
                    <Flag className="h-3 w-3 text-slate-400" />
                    {m.district}
                  </span>
                  <span className="flex items-center gap-1 capitalize">
                    <CloudRain className="h-3 w-3 text-cyan-400" />
                    {m.weather}
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs">
                    {m.reward > 0 ? (
                      <span className="font-[var(--font-display)] font-bold text-amber-300 tabular-nums">
                        +${m.reward.toLocaleString()}
                      </span>
                    ) : (
                      <span className="font-[var(--font-ui)] font-semibold text-emerald-300">
                        Open Exploration
                      </span>
                    )}
                    {m.timeLimit > 0 && (
                      <span className="flex items-center gap-0.5 text-[11px] text-slate-400 tabular-nums">
                        <Timer className="h-3 w-3" /> {m.timeLimit}s
                      </span>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => onStartMission(m)}
                    className="flex h-8 items-center gap-1.5 rounded-lg bg-cyan-500 px-3 font-[var(--font-display)] text-[11px] font-extrabold text-slate-950 hover:bg-cyan-400"
                  >
                    <Play className="h-3 w-3 fill-slate-950" />
                    START
                  </button>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
