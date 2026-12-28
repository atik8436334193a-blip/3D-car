import React, { useRef, useState } from 'react';
import { Camera, ChevronLeft, ChevronRight, Flame, OctagonAlert } from 'lucide-react';
import { ControlInput, SteeringMode } from '../game/types';

interface MobileControlsProps {
  steeringMode: SteeringMode;
  touchInput: ControlInput;
  onCameraCycle: () => void;
}

export const MobileControls: React.FC<MobileControlsProps> = ({
  steeringMode,
  touchInput,
  onCameraCycle,
}) => {
  const [wheelAngle, setWheelAngle] = useState(0);
  const [stickOffset, setStickOffset] = useState({ x: 0, y: 0 });
  const [activePedals, setActivePedals] = useState<Record<string, boolean>>({});
  const wheelRef = useRef<HTMLDivElement | null>(null);
  const stickRef = useRef<HTMLDivElement | null>(null);

  const setPedal = (key: keyof ControlInput, value: boolean | number, id: string) => {
    (touchInput[key] as boolean | number) = value;
    setActivePedals((prev) => ({ ...prev, [id]: Boolean(value) }));
  };

  const handleWheelMove = (clientX: number) => {
    if (!wheelRef.current) return;
    const rect = wheelRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const norm = Math.max(-1, Math.min(1, (clientX - cx) / (rect.width * 0.55)));
    touchInput.steer = norm;
    setWheelAngle(norm * 65);
  };

  const handleStickMove = (clientX: number, clientY: number) => {
    if (!stickRef.current) return;
    const rect = stickRef.current.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const maxR = rect.width * 0.36;
    const dx = Math.max(-maxR, Math.min(maxR, clientX - cx));
    const dy = Math.max(-maxR, Math.min(maxR, clientY - cy));
    touchInput.steer = dx / maxR;
    setStickOffset({ x: dx, y: dy });
  };

  return (
    <div className="pointer-events-none fixed inset-0 z-20 flex items-end justify-between px-4 pb-4 sm:px-6 sm:pb-5">
      {/* LEFT SIDE: Steering Controls */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        {steeringMode === 'buttons' && (
          <>
            <button
              type="button"
              aria-label="Steer Left"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedal('steer', -1, 'left');
              }}
              onPointerUp={() => setPedal('steer', 0, 'left')}
              onPointerCancel={() => setPedal('steer', 0, 'left')}
              className={`flex h-16 w-16 items-center justify-center rounded-xl border transition-transform active:scale-95 sm:h-20 sm:w-20 ${
                activePedals.left
                  ? 'border-cyan-400 bg-cyan-500/35 text-cyan-100'
                  : 'border-white/20 bg-[#070d18]/78 text-slate-100'
              }`}
            >
              <ChevronLeft className="h-9 w-9" />
            </button>
            <button
              type="button"
              aria-label="Steer Right"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedal('steer', 1, 'right');
              }}
              onPointerUp={() => setPedal('steer', 0, 'right')}
              onPointerCancel={() => setPedal('steer', 0, 'right')}
              className={`flex h-16 w-16 items-center justify-center rounded-xl border transition-transform active:scale-95 sm:h-20 sm:w-20 ${
                activePedals.right
                  ? 'border-cyan-400 bg-cyan-500/35 text-cyan-100'
                  : 'border-white/20 bg-[#070d18]/78 text-slate-100'
              }`}
            >
              <ChevronRight className="h-9 w-9" />
            </button>
          </>
        )}

        {steeringMode === 'wheel' && (
          <div
            ref={wheelRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleWheelMove(e.clientX);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pressure > 0) handleWheelMove(e.clientX);
            }}
            onPointerUp={() => {
              touchInput.steer = 0;
              setWheelAngle(0);
            }}
            onPointerCancel={() => {
              touchInput.steer = 0;
              setWheelAngle(0);
            }}
            className="flex h-28 w-28 items-center justify-center rounded-full border-2 border-cyan-400/50 bg-[#070d18]/75 sm:h-32 sm:w-32"
          >
            <div
              className="relative flex h-24 w-24 items-center justify-center rounded-full border-8 border-slate-300/80 transition-transform duration-75 sm:h-28 sm:w-28"
              style={{ transform: `rotate(${wheelAngle}deg)` }}
            >
              <div className="absolute top-0 h-3 w-2 bg-cyan-400" />
              <div className="h-2 w-full bg-slate-400/80" />
              <div className="absolute bottom-2 h-8 w-2 bg-slate-400/80" />
              <div className="absolute h-7 w-7 rounded-full border-2 border-cyan-400 bg-[#0b1322]" />
            </div>
          </div>
        )}

        {steeringMode === 'joystick' && (
          <div
            ref={stickRef}
            onPointerDown={(e) => {
              e.currentTarget.setPointerCapture(e.pointerId);
              handleStickMove(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (e.buttons > 0 || e.pressure > 0) handleStickMove(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              touchInput.steer = 0;
              setStickOffset({ x: 0, y: 0 });
            }}
            onPointerCancel={() => {
              touchInput.steer = 0;
              setStickOffset({ x: 0, y: 0 });
            }}
            className="relative flex h-28 w-28 items-center justify-center rounded-full border-2 border-cyan-400/45 bg-[#070d18]/75 sm:h-32 sm:w-32"
          >
            <div
              className="h-12 w-12 rounded-full border-2 border-cyan-300 bg-cyan-500/40"
              style={{ transform: `translate(${stickOffset.x}px, ${stickOffset.y}px)` }}
            />
          </div>
        )}
      </div>

      {/* RIGHT SIDE: Action Pedals & Camera */}
      <div className="pointer-events-auto flex items-end gap-2.5">
        <div className="flex flex-col items-end gap-2">
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Switch Camera"
              onClick={onCameraCycle}
              className="flex h-12 w-12 items-center justify-center rounded-lg border border-white/20 bg-[#070d18]/80 text-cyan-300 active:scale-95"
            >
              <Camera className="h-5 w-5" />
            </button>
            <button
              type="button"
              aria-label="Nitro"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedal('nitro', true, 'nitro');
              }}
              onPointerUp={() => setPedal('nitro', false, 'nitro')}
              onPointerCancel={() => setPedal('nitro', false, 'nitro')}
              className={`flex h-12 w-16 items-center justify-center gap-1 rounded-lg border font-[var(--font-ui)] text-xs font-bold tracking-wider active:scale-95 ${
                activePedals.nitro
                  ? 'border-amber-400 bg-amber-500/45 text-amber-100'
                  : 'border-amber-400/45 bg-[#070d18]/80 text-amber-300'
              }`}
            >
              <Flame className="h-4 w-4" />
              NOS
            </button>
          </div>
          <div className="flex gap-2">
            <button
              type="button"
              aria-label="Handbrake"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedal('handbrake', true, 'hb');
              }}
              onPointerUp={() => setPedal('handbrake', false, 'hb')}
              onPointerCancel={() => setPedal('handbrake', false, 'hb')}
              className={`flex h-14 w-16 flex-col items-center justify-center rounded-xl border font-[var(--font-ui)] text-[10px] font-bold tracking-wider active:scale-95 ${
                activePedals.hb
                  ? 'border-rose-400 bg-rose-500/45 text-white'
                  : 'border-white/20 bg-[#070d18]/80 text-rose-300'
              }`}
            >
              <OctagonAlert className="h-4 w-4" />
              DRIFT
            </button>
            <button
              type="button"
              aria-label="Brake or Reverse"
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                setPedal('brake', 1, 'brake');
              }}
              onPointerUp={() => setPedal('brake', 0, 'brake')}
              onPointerCancel={() => setPedal('brake', 0, 'brake')}
              className={`flex h-14 w-16 flex-col items-center justify-center rounded-xl border font-[var(--font-ui)] text-[10px] font-bold tracking-wider active:scale-95 ${
                activePedals.brake
                  ? 'border-red-400 bg-red-600/50 text-white'
                  : 'border-red-500/40 bg-[#070d18]/80 text-red-300'
              }`}
            >
              BRAKE
              <span className="text-[9px] text-red-200/70">REV</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          aria-label="Accelerate"
          onPointerDown={(e) => {
            e.currentTarget.setPointerCapture(e.pointerId);
            setPedal('throttle', 1, 'gas');
          }}
          onPointerUp={() => setPedal('throttle', 0, 'gas')}
          onPointerCancel={() => setPedal('throttle', 0, 'gas')}
          className={`flex h-28 w-18 flex-col items-center justify-center rounded-xl border-2 font-[var(--font-ui)] text-xs font-bold tracking-widest active:scale-95 sm:h-32 sm:w-20 ${
            activePedals.gas
              ? 'border-cyan-300 bg-cyan-500/45 text-white'
              : 'border-cyan-400/60 bg-[#070d18]/82 text-cyan-200'
          }`}
        >
          <span>GAS</span>
          <span className="mt-1 h-1.5 w-8 rounded bg-cyan-400" />
        </button>
      </div>
    </div>
  );
};
