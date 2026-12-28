import React, { useState } from 'react';
import { ArrowLeft, Navigation } from 'lucide-react';
import { DISTRICTS, RECHARGE_STATIONS } from '../game/catalog';
import { DistrictDef } from '../game/types';

interface WorldMapScreenProps {
  playerX: number;
  playerZ: number;
  onFastTravel: (d: DistrictDef) => void;
  onBack: () => void;
}

export const WorldMapScreen: React.FC<WorldMapScreenProps> = ({
  playerX,
  playerZ,
  onFastTravel,
  onBack,
}) => {
  const [selected, setSelected] = useState<DistrictDef>(DISTRICTS[0]);

  // Convert world coordinates (-600..600) to SVG 0..600
  const toSvg = (wx: number, wz: number) => ({
    sx: ((wx + 600) / 1200) * 600,
    sy: ((wz + 600) / 1200) * 600,
  });

  const pPos = toSvg(playerX, playerZ);

  return (
    <div className="fixed inset-0 z-20 flex flex-col bg-[#050911]/96 p-4 sm:p-6">
      {/* Header */}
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
          <div>
            <h2 className="font-[var(--font-display)] text-lg font-extrabold tracking-wider text-white">
              WORLD MAP
            </h2>
            <p className="text-[11px] text-slate-400">
              Select any district to inspect and fast travel
            </p>
          </div>
        </div>
        <div className="flex items-center gap-3 text-[11px] text-slate-300">
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-sm bg-emerald-400" />
            Recharge Hub
          </span>
          <span className="flex items-center gap-1.5">
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-white" />
            Your Location
          </span>
        </div>
      </div>

      {/* Horizontal 2-column landscape layout */}
      <div className="grid min-h-0 flex-1 grid-cols-[1.45fr_1fr] gap-4">
        {/* Map SVG Canvas */}
        <div className="relative flex items-center justify-center overflow-hidden rounded-2xl border border-cyan-500/25 bg-[#08101e] p-2">
          <svg viewBox="0 0 600 600" className="h-full w-full max-h-[520px]">
            {/* Ocean bay East & South */}
            <rect x="495" y="0" width="105" height="600" fill="#0c3b55" />
            <rect x="0" y="510" width="600" height="90" fill="#0c3b55" />
            {/* Beach sand */}
            <rect x="470" y="0" width="32" height="515" fill="#7c6848" opacity="0.7" />
            <rect x="0" y="485" width="495" height="28" fill="#7c6848" opacity="0.7" />

            {/* Subtle grid */}
            {[100, 200, 300, 400, 500].map((v) => (
              <React.Fragment key={v}>
                <line x1={v} y1={0} x2={v} y2={600} stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
                <line x1={0} y1={v} x2={600} y2={v} stroke="rgba(56,189,248,0.08)" strokeWidth="1" />
              </React.Fragment>
            ))}

            {/* Major Road Network */}
            <g stroke="#334155" strokeWidth="10" fill="none">
              <line x1={300} y1={35} x2={300} y2={465} stroke="#475569" strokeWidth="12" />
              <line x1={210} y1={90} x2={210} y2={465} />
              <line x1={390} y1={90} x2={390} y2={465} />
              <line x1={120} y1={300} x2={480} y2={300} />
              <line x1={120} y1={230} x2={480} y2={230} />
              <line x1={120} y1={370} x2={480} y2={370} />
              <line x1={115} y1={450} x2={485} y2={450} stroke="#3b82f6" strokeWidth="13" />
              <line x1={470} y1={85} x2={470} y2={460} stroke="#3b82f6" strokeWidth="11" />
              <line x1={95} y1={90} x2={505} y2={90} />
              <line x1={130} y1={140} x2={130} y2={460} />
            </g>

            {/* Airport Runway */}
            <rect x="498" y="85" width="22" height="190" fill="#f59e0b" opacity="0.65" />

            {/* Racing Circuit */}
            <rect x="48" y="180" width="95" height="100" fill="none" stroke="#ef4444" strokeWidth="10" rx="8" />

            {/* Tunnel Indicator */}
            <rect x="292" y="120" width="16" height="48" fill="#a855f7" opacity="0.7" />

            {/* Recharge Stations */}
            {RECHARGE_STATIONS.map((st) => {
              const p = toSvg(st.x, st.z);
              return (
                <rect
                  key={st.name}
                  x={p.sx - 5}
                  y={p.sy - 5}
                  width={10}
                  height={10}
                  rx="2"
                  fill="#10b981"
                  stroke="#052e16"
                  strokeWidth="1.5"
                />
              );
            })}

            {/* Clickable District Nodes */}
            {DISTRICTS.map((d) => {
              const p = toSvg(d.x, d.z);
              const isSel = d.id === selected.id;
              return (
                <g
                  key={d.id}
                  onClick={() => setSelected(d)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={p.sx}
                    cy={p.sy}
                    r={isSel ? 22 : 16}
                    fill={d.color}
                    opacity={isSel ? 0.32 : 0.16}
                    stroke={d.color}
                    strokeWidth={isSel ? 2.5 : 1.5}
                  />
                  <circle cx={p.sx} cy={p.sy} r={5} fill={d.color} />
                  <text
                    x={p.sx}
                    y={p.sy + 26}
                    textAnchor="middle"
                    fill={isSel ? '#ffffff' : '#cbd5e1'}
                    fontSize="11"
                    fontWeight={isSel ? '700' : '600'}
                    fontFamily="Chakra Petch, sans-serif"
                  >
                    {d.name.split(' ')[0]}
                  </text>
                </g>
              );
            })}

            {/* Player marker */}
            <circle cx={pPos.sx} cy={pPos.sy} r={6.5} fill="#ffffff" stroke="#06b6d4" strokeWidth="2.5" />
          </svg>
        </div>

        {/* Right Info & Fast Travel Panel */}
        <div className="flex flex-col justify-between gap-3 overflow-hidden">
          <div className="flex flex-1 flex-col gap-2 overflow-y-auto pr-1">
            {DISTRICTS.map((d) => {
              const active = d.id === selected.id;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setSelected(d)}
                  className={`flex items-center justify-between rounded-xl border px-3 py-2 text-left transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/18'
                      : 'border-white/10 bg-[#0b1322] hover:border-white/30'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className="h-3 w-3 rounded-full shrink-0"
                      style={{ backgroundColor: d.color }}
                    />
                    <span className="font-[var(--font-ui)] text-xs font-bold text-white">
                      {d.name}
                    </span>
                  </div>
                  <span className="text-[10px] text-slate-400">
                    {Math.round(Math.hypot(d.x - playerX, d.z - playerZ))}m
                  </span>
                </button>
              );
            })}
          </div>

          <div className="rounded-xl border border-cyan-400/35 bg-[#0b1322] p-3.5">
            <div className="font-[var(--font-display)] text-sm font-bold text-white">
              {selected.name}
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-300">
              {selected.description}
            </p>
            <button
              type="button"
              onClick={() => onFastTravel(selected)}
              className="mt-3 flex h-10 w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 font-[var(--font-display)] text-xs font-extrabold tracking-widest text-slate-950 hover:bg-cyan-400"
            >
              <Navigation className="h-4 w-4" />
              FAST TRAVEL
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
