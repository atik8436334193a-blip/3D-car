import React, { useRef, useState } from 'react';
import { ArrowLeft, Check, Lock, Play, RotateCw } from 'lucide-react';
import {
  NEON_COLORS,
  PAINT_SWATCHES,
  VEHICLES,
  WHEEL_COLORS,
} from '../game/catalog';
import {
  BodyKitStyle,
  SpoilerStyle,
  VehicleCustomization,
  WheelStyle,
} from '../game/types';

interface GarageScreenProps {
  credits: number;
  unlockedVehicles: string[];
  selectedVehicleId: string;
  customization: VehicleCustomization;
  onSelectVehicle: (id: string) => void;
  onBuyVehicle: (id: string, price: number) => void;
  onUpdateCustomization: (next: VehicleCustomization) => void;
  onBuyUpgrade: (stat: 'engine' | 'brakes' | 'handling' | 'nitro', cost: number) => void;
  onOrbit: (dx: number, dzoom?: number) => void;
  onBack: () => void;
  onDriveNow: () => void;
}

type GarageTab = 'cars' | 'paint' | 'wheels' | 'aero' | 'neon' | 'tuning';

export const GarageScreen: React.FC<GarageScreenProps> = ({
  credits,
  unlockedVehicles,
  selectedVehicleId,
  customization,
  onSelectVehicle,
  onBuyVehicle,
  onUpdateCustomization,
  onBuyUpgrade,
  onOrbit,
  onBack,
  onDriveNow,
}) => {
  const [tab, setTab] = useState<GarageTab>('cars');
  const draggingRef = useRef(false);
  const lastXRef = useRef(0);

  const activeVehicle = VEHICLES.find((v) => v.id === selectedVehicleId) ?? VEHICLES[0];
  const isUnlocked = unlockedVehicles.includes(activeVehicle.id);

  const statRow = (label: string, valuePct: number, color = 'bg-cyan-400') => (
    <div className="flex flex-col gap-0.5">
      <div className="flex justify-between text-[10px] font-medium text-slate-300">
        <span>{label}</span>
        <span className="tabular-nums">{Math.round(valuePct)}%</span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
        <div className={`h-full ${color}`} style={{ width: `${Math.min(100, valuePct)}%` }} />
      </div>
    </div>
  );

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex flex-col justify-between">
      {/* Interactive 360° drag zone covering the open showroom */}
      <div
        className="pointer-events-auto fixed inset-0 z-0 cursor-grab active:cursor-grabbing"
        onPointerDown={(e) => {
          draggingRef.current = true;
          lastXRef.current = e.clientX;
        }}
        onPointerMove={(e) => {
          if (!draggingRef.current) return;
          const dx = e.clientX - lastXRef.current;
          lastXRef.current = e.clientX;
          onOrbit(dx, 0);
        }}
        onPointerUp={() => {
          draggingRef.current = false;
        }}
        onWheel={(e) => {
          onOrbit(0, e.deltaY);
        }}
      />

      {/* TOP BAR */}
      <div className="relative z-10 flex items-center justify-between px-4 pt-3 sm:px-6 sm:pt-4">
        <div className="pointer-events-auto flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-white/15 bg-[#060c16]/90 px-3 font-[var(--font-ui)] text-xs font-semibold text-slate-100 hover:border-cyan-400/60"
          >
            <ArrowLeft className="h-4 w-4 text-cyan-400" />
            BACK
          </button>
          <div>
            <div className="font-[var(--font-display)] text-lg font-extrabold tracking-wide text-white leading-tight">
              {activeVehicle.name}
            </div>
            <div className="text-[11px] text-slate-300">
              {activeVehicle.brand} · {activeVehicle.category}
            </div>
          </div>
        </div>

        <div className="pointer-events-auto flex items-center gap-2.5">
          <div className="hidden items-center gap-1.5 rounded-lg border border-white/10 bg-[#060c16]/85 px-2.5 py-1.5 text-[10px] text-slate-300 sm:flex">
            <RotateCw className="h-3.5 w-3.5 text-cyan-400" />
            Drag to rotate 360°
          </div>
          <div className="rounded-lg border border-amber-400/40 bg-[#060c16]/90 px-3 py-1.5 font-[var(--font-display)] text-sm font-bold text-amber-300 tabular-nums">
            ${credits.toLocaleString()}
          </div>
          {isUnlocked ? (
            <button
              type="button"
              onClick={onDriveNow}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-cyan-500 px-4 font-[var(--font-display)] text-xs font-extrabold tracking-wider text-slate-950 hover:bg-cyan-400"
            >
              <Play className="h-3.5 w-3.5 fill-slate-950" />
              DRIVE
            </button>
          ) : (
            <button
              type="button"
              disabled={credits < activeVehicle.price}
              onClick={() => onBuyVehicle(activeVehicle.id, activeVehicle.price)}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-amber-500 px-4 font-[var(--font-display)] text-xs font-extrabold tracking-wider text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-45"
            >
              BUY ${activeVehicle.price.toLocaleString()}
            </button>
          )}
        </div>
      </div>

      {/* Compact Spec Pod on Top-Left under title */}
      <div className="pointer-events-none relative z-10 ml-4 mt-1 flex w-48 flex-col gap-1.5 rounded-xl border border-white/10 bg-[#060c16]/85 p-3 sm:ml-6">
        {statRow('Top Speed', ((activeVehicle.stats.maxSpeedKmh * (1 + customization.upgrades.engine * 0.1)) / 460) * 100)}
        {statRow('Acceleration', ((activeVehicle.stats.acceleration * (1 + customization.upgrades.engine * 0.1)) / 36) * 100)}
        {statRow('Handling', (activeVehicle.stats.handling * (1 + customization.upgrades.handling * 0.08)) * 100)}
        {statRow('Nitro Boost', ((activeVehicle.stats.nitroPower - 1) * 165) + customization.upgrades.nitro * 12, 'bg-amber-400')}
      </div>

      <div className="flex-1" />

      {/* BOTTOM CUSTOMIZATION DOCK (Landscape 16:9, leaves 3D car fully unobstructed) */}
      <div className="pointer-events-auto relative z-10 mx-auto mb-3 w-[96%] max-w-5xl rounded-2xl border border-cyan-400/30 bg-[#060c16]/94 p-3 sm:mb-4">
        {/* Tabs */}
        <div className="mb-2.5 flex items-center gap-1.5 overflow-x-auto pb-1">
          {(
            [
              ['cars', 'Vehicles'],
              ['paint', 'Paint'],
              ['wheels', 'Wheels'],
              ['aero', 'Body & Wing'],
              ['neon', 'Neon & Tint'],
              ['tuning', 'Upgrades'],
            ] as Array<[GarageTab, string]>
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setTab(id)}
              className={`whitespace-nowrap rounded-lg px-3 py-1 font-[var(--font-ui)] text-xs font-semibold tracking-wide transition-colors ${
                tab === id
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-white/10 bg-[#0c1628] text-slate-200 hover:border-cyan-400/50'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {/* Active Tab Content */}
        {tab === 'cars' && (
          <div className="flex gap-2 overflow-x-auto pb-1">
            {VEHICLES.map((v) => {
              const owned = unlockedVehicles.includes(v.id);
              const active = v.id === selectedVehicleId;
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => onSelectVehicle(v.id)}
                  className={`flex min-w-[140px] shrink-0 flex-col items-start gap-0.5 rounded-xl border p-2.5 text-left transition-colors ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/18'
                      : 'border-white/10 bg-[#0c1628] hover:border-white/30'
                  }`}
                >
                  <div className="flex w-full items-center justify-between">
                    <span className="font-[var(--font-ui)] text-xs font-bold text-white truncate">
                      {v.name}
                    </span>
                    {owned ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Lock className="h-3 w-3 text-amber-400 shrink-0" />
                    )}
                  </div>
                  <span className="text-[10px] text-slate-400">{v.category}</span>
                  <span className="mt-0.5 font-[var(--font-display)] text-[10px] font-bold text-amber-300 tabular-nums">
                    {owned ? `${v.stats.maxSpeedKmh} km/h` : `$${v.price.toLocaleString()}`}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {tab === 'paint' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {PAINT_SWATCHES.map((sw) => (
                <button
                  key={sw.hex}
                  type="button"
                  title={sw.name}
                  onClick={() => onUpdateCustomization({ ...customization, paintColor: sw.hex })}
                  className={`h-8 w-8 rounded-full border-2 transition-transform hover:scale-110 ${
                    customization.paintColor.toLowerCase() === sw.hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: sw.hex }}
                />
              ))}
            </div>
            <div className="flex items-center gap-1.5">
              {(['metallic', 'gloss', 'matte'] as const).map((finish) => (
                <button
                  key={finish}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...customization, paintFinish: finish })}
                  className={`rounded-lg px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold uppercase ${
                    customization.paintFinish === finish
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0c1628] text-slate-200'
                  }`}
                >
                  {finish}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'wheels' && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {(
                [
                  ['turbine', 'Turbine'],
                  ['fiveSpoke', '5-Spoke'],
                  ['mesh', 'Mesh'],
                  ['aeroDisc', 'Aero Disc'],
                ] as Array<[WheelStyle, string]>
              ).map(([style, label]) => (
                <button
                  key={style}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...customization, wheelStyle: style })}
                  className={`rounded-lg px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold ${
                    customization.wheelStyle === style
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0c1628] text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Rim Finish:</span>
              {WHEEL_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  onClick={() => onUpdateCustomization({ ...customization, wheelColor: c.hex })}
                  className={`h-7 w-7 rounded-full border-2 ${
                    customization.wheelColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'border-cyan-400 scale-110'
                      : 'border-white/20'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>
          </div>
        )}

        {tab === 'aero' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Spoiler:</span>
              {(
                [
                  ['none', 'None'],
                  ['lip', 'Lip'],
                  ['gt', 'GT Wing'],
                  ['aero', 'Carbon Aero'],
                ] as Array<[SpoilerStyle, string]>
              ).map(([st, label]) => (
                <button
                  key={st}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...customization, spoiler: st })}
                  className={`rounded-lg px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold ${
                    customization.spoiler === st
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0c1628] text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <span className="text-[11px] text-slate-400">Body Kit:</span>
              {(
                [
                  ['stock', 'Stock'],
                  ['street', 'Street'],
                  ['track', 'Track'],
                  ['widebody', 'Widebody'],
                ] as Array<[BodyKitStyle, string]>
              ).map(([kit, label]) => (
                <button
                  key={kit}
                  type="button"
                  onClick={() => onUpdateCustomization({ ...customization, bodyKit: kit })}
                  className={`rounded-lg px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold ${
                    customization.bodyKit === kit
                      ? 'bg-cyan-500 text-slate-950'
                      : 'border border-white/15 bg-[#0c1628] text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}

        {tab === 'neon' && (
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  onUpdateCustomization({ ...customization, neonEnabled: !customization.neonEnabled })
                }
                className={`rounded-lg px-3 py-1.5 font-[var(--font-ui)] text-xs font-semibold ${
                  customization.neonEnabled
                    ? 'bg-cyan-500 text-slate-950'
                    : 'border border-white/15 bg-[#0c1628] text-slate-300'
                }`}
              >
                Underglow: {customization.neonEnabled ? 'ON' : 'OFF'}
              </button>
              {NEON_COLORS.map((c) => (
                <button
                  key={c.hex}
                  type="button"
                  title={c.name}
                  onClick={() =>
                    onUpdateCustomization({ ...customization, neonColor: c.hex, neonEnabled: true })
                  }
                  className={`h-7 w-7 rounded-full border-2 ${
                    customization.neonColor.toLowerCase() === c.hex.toLowerCase()
                      ? 'border-white scale-110'
                      : 'border-white/25'
                  }`}
                  style={{ backgroundColor: c.hex }}
                />
              ))}
            </div>

            <div className="flex items-center gap-2.5">
              <span className="text-[11px] text-slate-300">Window Tint</span>
              <input
                type="range"
                min={0.3}
                max={0.95}
                step={0.05}
                value={customization.windowTint}
                onChange={(e) =>
                  onUpdateCustomization({ ...customization, windowTint: parseFloat(e.target.value) })
                }
                className="w-28 accent-cyan-400"
              />
              <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-cyan-300">
                {Math.round(customization.windowTint * 100)}%
              </span>
            </div>
          </div>
        )}

        {tab === 'tuning' && (
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {(
              [
                ['engine', 'Engine Power', 2200],
                ['brakes', 'Carbon Brakes', 1600],
                ['handling', 'Suspension & Grip', 1900],
                ['nitro', 'Nitro Capacity', 2000],
              ] as Array<['engine' | 'brakes' | 'handling' | 'nitro', string, number]>
            ).map(([stat, label, baseCost]) => {
              const lvl = customization.upgrades[stat];
              const cost = baseCost * (lvl + 1);
              const maxed = lvl >= 3;
              return (
                <div
                  key={stat}
                  className="flex flex-col justify-between gap-2 rounded-xl border border-white/10 bg-[#0c1628] p-2.5"
                >
                  <div>
                    <div className="flex items-center justify-between text-xs font-semibold text-white">
                      <span>{label}</span>
                      <span className="font-[var(--font-display)] text-[10px] text-cyan-300">
                        LVL {lvl}/3
                      </span>
                    </div>
                    <div className="mt-1.5 flex gap-1">
                      {[0, 1, 2].map((i) => (
                        <div
                          key={i}
                          className={`h-1.5 flex-1 rounded ${i < lvl ? 'bg-cyan-400' : 'bg-slate-700'}`}
                        />
                      ))}
                    </div>
                  </div>
                  <button
                    type="button"
                    disabled={maxed || credits < cost || !isUnlocked}
                    onClick={() => onBuyUpgrade(stat, cost)}
                    className="rounded-lg bg-amber-500/90 py-1 font-[var(--font-display)] text-[10px] font-bold text-slate-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
                  >
                    {maxed ? 'MAXED' : `UPGRADE $${cost.toLocaleString()}`}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
