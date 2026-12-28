import React, { useEffect, useRef } from 'react';
import { DISTRICTS, RECHARGE_STATIONS } from '../game/catalog';
import { TrafficDot } from '../game/types';

interface MiniMapCanvasProps {
  playerX: number;
  playerZ: number;
  playerYaw: number;
  trafficDots: TrafficDot[];
  rivalDots: TrafficDot[];
  target: { x: number; z: number } | null;
}

export const MiniMapCanvas: React.FC<MiniMapCanvasProps> = ({
  playerX,
  playerZ,
  playerYaw,
  trafficDots,
  rivalDots,
  target,
}) => {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    const scale = 0.24; // world meters -> pixels
    const cx = w / 2;
    const cy = h / 2;

    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#060c16';
    ctx.fillRect(0, 0, w, h);

    // Subtle radar grid
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.1)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, w * 0.28, 0, Math.PI * 2);
    ctx.arc(cx, cy, w * 0.44, 0, Math.PI * 2);
    ctx.stroke();

    const toMap = (wx: number, wz: number) => ({
      mx: cx + (wx - playerX) * scale,
      my: cy + (wz - playerZ) * scale,
    });

    // Draw road grid lines matching WorldManager
    ctx.strokeStyle = '#334155';
    ctx.lineCap = 'square';
    const drawRoad = (x: number, z: number, rw: number, rl: number, color = '#334155') => {
      const p = toMap(x, z);
      ctx.fillStyle = color;
      ctx.fillRect(p.mx - (rw * scale) / 2, p.my - (rl * scale) / 2, rw * scale, rl * scale);
    };

    drawRoad(0, -100, 26, 860, '#475569');
    drawRoad(-180, -40, 22, 680);
    drawRoad(180, -40, 22, 680);
    drawRoad(0, 0, 720, 22);
    drawRoad(0, -140, 720, 22);
    drawRoad(0, 140, 720, 22);
    drawRoad(0, 300, 740, 30, '#3b82f6');
    drawRoad(340, -60, 26, 740, '#3b82f6');
    drawRoad(0, -420, 820, 24);
    drawRoad(-340, 40, 24, 620);
    drawRoad(420, -240, 44, 380, '#f59e0b'); // runway
    // Circuit loop
    drawRoad(-410, -240, 210, 28, '#ef4444');
    drawRoad(-410, -40, 210, 28, '#ef4444');
    drawRoad(-505, -140, 28, 228, '#ef4444');
    drawRoad(-315, -140, 28, 228, '#ef4444');

    // Recharge stations
    RECHARGE_STATIONS.forEach((st) => {
      const p = toMap(st.x, st.z);
      ctx.fillStyle = '#10b981';
      ctx.fillRect(p.mx - 2.5, p.my - 2.5, 5, 5);
    });

    // District tint dots
    DISTRICTS.forEach((d) => {
      const p = toMap(d.x, d.z);
      ctx.fillStyle = d.color;
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 2.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });

    // Traffic dots
    ctx.fillStyle = '#94a3b8';
    for (let i = 0; i < trafficDots.length; i++) {
      const p = toMap(trafficDots[i].x, trafficDots[i].z);
      ctx.fillRect(p.mx - 1.5, p.my - 1.5, 3, 3);
    }

    // Rival dots
    ctx.fillStyle = '#f97316';
    for (let i = 0; i < rivalDots.length; i++) {
      const p = toMap(rivalDots[i].x, rivalDots[i].z);
      ctx.beginPath();
      ctx.arc(p.mx, p.my, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    // Mission waypoint beacon
    if (target) {
      const p = toMap(target.x, target.z);
      const clampedX = Math.max(8, Math.min(w - 8, p.mx));
      const clampedY = Math.max(8, Math.min(h - 8, p.my));
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 5.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#22d3ee';
      ctx.beginPath();
      ctx.arc(clampedX, clampedY, 2.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Player chevron
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(-playerYaw);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(0, -6.5);
    ctx.lineTo(4.5, 4.5);
    ctx.lineTo(0, 2);
    ctx.lineTo(-4.5, 4.5);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }, [playerX, playerZ, playerYaw, trafficDots, rivalDots, target]);

  return (
    <canvas
      ref={ref}
      width={126}
      height={126}
      className="h-[110px] w-[110px] rounded-xl border border-cyan-400/35 sm:h-[126px] sm:w-[126px]"
    />
  );
};
