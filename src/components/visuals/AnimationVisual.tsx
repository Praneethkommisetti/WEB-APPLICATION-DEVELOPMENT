import React, { useEffect, useRef, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import type { AnimationVisualBlock } from '../../types/visual';

interface AnimationVisualProps {
  block: AnimationVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const SPEED_OPTIONS = [0.5, 1, 1.5, 2];

export const AnimationVisual: React.FC<AnimationVisualProps> = ({
  block,
  isDark,
  showLabels,
  onCanvasReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [playing, setPlaying] = useState(true);
  const [speed, setSpeed] = useState(1);
  const [amplitude, setAmplitude] = useState(block.params?.amplitude ?? 48);
  const [frequency, setFrequency] = useState(block.params?.frequency ?? 2.2);
  const [temperature, setTemperature] = useState(block.params?.temperature ?? 300);
  const [algorithm, setAlgorithm] = useState<'bubble' | 'selection' | 'insertion'>(
    block.params?.algorithm ?? 'bubble'
  );
  const [statusLabel, setStatusLabel] = useState('');
  const lastStatusRef = useRef('');

  const simRef = useRef({
    t: 0,
    restartFlag: true,
  });

  const handleRestart = () => {
    simRef.current.t = 0;
    simRef.current.restartFlag = true;
  };

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    onCanvasReady?.(canvas);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const updateStatus = (next: string) => {
      if (lastStatusRef.current !== next) {
        lastStatusRef.current = next;
        setStatusLabel(next);
      }
    };

    const W = canvas.width;
    const H = canvas.height;
    let frameId = 0;
    let lastTs = performance.now();

    // State for molecular motion
    const particles = Array.from({ length: 24 }, (_, i) => ({
      x: 50 + ((i * 73) % (W - 100)),
      y: 45 + ((i * 59) % (H - 90)),
      vx: ((i % 2 === 0 ? 1 : -1) * (40 + (i * 13) % 50)),
      vy: ((i % 3 === 0 ? 1 : -1) * (40 + (i * 17) % 50)),
      r: i % 5 === 0 ? 8 : 6,
      color: i % 5 === 0 ? '#F43F5E' : '#38BDF8',
    }));

    // State for sorting visualization
    const baseArr = [44, 18, 72, 29, 86, 12, 54, 65, 34, 80, 22, 49, 60, 15, 76, 38];
    let sortArr = [...baseArr];
    let sI = 0;
    let sJ = 0;
    let sMin = 0;
    let comparisons = 0;
    let swaps = 0;
    let sortDone = false;
    let sortAccum = 0;

    const resetSort = () => {
      sortArr = [...baseArr];
      sI = 0;
      sJ = algorithm === 'insertion' ? 1 : algorithm === 'selection' ? 1 : 0;
      sMin = 0;
      comparisons = 0;
      swaps = 0;
      sortDone = false;
      sortAccum = 0;
    };

    const bg = isDark ? '#0B1020' : '#FFFFFF';
    const text = isDark ? '#E2E8F0' : '#0F172A';
    const muted = isDark ? '#94A3B8' : '#475569';
    const grid = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.1)';

    const draw = (ts: number) => {
      const dt = Math.min(0.05, (ts - lastTs) / 1000);
      lastTs = ts;

      if (simRef.current.restartFlag) {
        simRef.current.restartFlag = false;
        resetSort();
      }
      if (playing) {
        simRef.current.t += dt * speed;
      }
      const t = simRef.current.t;

      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      if (block.animationId === 'wave_propagation') {
        ctx.strokeStyle = grid;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(20, H / 2);
        ctx.lineTo(W - 20, H / 2);
        ctx.stroke();

        ctx.strokeStyle = '#06B6D4';
        ctx.lineWidth = 3;
        ctx.beginPath();
        for (let x = 20; x <= W - 20; x += 2) {
          const norm = (x - 20) / (W - 40);
          const y = H / 2 - amplitude * Math.sin(norm * frequency * Math.PI * 2 - t * 3.2);
          if (x === 20) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();

        // Highlight oscillating particle
        for (let p = 0; p < 7; p += 1) {
          const norm = 0.1 + p * 0.13;
          const px = 20 + norm * (W - 40);
          const py = H / 2 - amplitude * Math.sin(norm * frequency * Math.PI * 2 - t * 3.2);
          ctx.fillStyle = p === 3 ? '#F59E0B' : '#8B5CF6';
          ctx.beginPath();
          ctx.arc(px, py, p === 3 ? 7 : 5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (showLabels) {
          ctx.fillStyle = text;
          ctx.font = '600 12px Inter, sans-serif';
          ctx.fillText(`y(x,t) = ${amplitude} sin(${frequency.toFixed(1)}·2πx − ωt)`, 26, 28);
          ctx.fillStyle = muted;
          ctx.fillText('→ Wave propagation direction →', W - 220, H - 18);
        }
        updateStatus(`A=${amplitude}px · f=${frequency.toFixed(1)} Hz`);
      } else if (block.animationId === 'planetary_motion') {
        const cx = W * 0.54;
        const cy = H * 0.52;
        const a = 195;
        const b = 122;
        const c = Math.sqrt(a * a - b * b);
        const sunX = cx - c * 0.65;

        ctx.strokeStyle = isDark ? '#334155' : '#CBD5E1';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(cx, cy, a, b, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Vary angular velocity based on distance (Kepler's 2nd law)
        const angle = t * 0.9 + 0.35 * Math.sin(t * 0.9);
        const px = cx + a * Math.cos(angle);
        const py = cy + b * Math.sin(angle);

        // Radius vector
        ctx.strokeStyle = 'rgba(56,189,248,0.6)';
        ctx.setLineDash([5, 4]);
        ctx.beginPath();
        ctx.moveTo(sunX, cy);
        ctx.lineTo(px, py);
        ctx.stroke();
        ctx.setLineDash([]);

        // Sun
        const grad = ctx.createRadialGradient(sunX, cy, 4, sunX, cy, 32);
        grad.addColorStop(0, '#FEF08A');
        grad.addColorStop(0.6, '#F59E0B');
        grad.addColorStop(1, 'rgba(245,158,11,0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(sunX, cy, 32, 0, Math.PI * 2);
        ctx.fill();

        // Planet
        ctx.fillStyle = '#3B82F6';
        ctx.beginPath();
        ctx.arc(px, py, 10, 0, Math.PI * 2);
        ctx.fill();

        if (showLabels) {
          ctx.fillStyle = text;
          ctx.font = '600 12px Inter, sans-serif';
          ctx.fillText('Sun (Focus)', sunX - 32, cy + 44);
          ctx.fillText('Planet', px + 14, py + 4);
          ctx.fillStyle = muted;
          ctx.fillText('Perihelion (faster)', cx - a - 12, cy - 10);
          ctx.fillText('Aphelion (slower)', cx + a - 95, cy - 10);
        }
        const dist = Math.hypot(px - sunX, py - cy).toFixed(0);
        updateStatus(`Orbital radius r ≈ ${dist} units`);
      } else if (block.animationId === 'heart_circulation') {
        const beat = Math.sin(t * 4.2);
        const isSystole = beat > 0.25;
        const scale = 1 + 0.055 * beat;
        const cx = W / 2;
        const cy = H / 2;

        // Schematic loops (Lungs top, Body bottom)
        ctx.strokeStyle = '#3B82F6';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx - 86, cy, 90, 96, 0, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = '#EF4444';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.ellipse(cx + 86, cy, 90, 96, 0, 0, Math.PI * 2);
        ctx.stroke();

        // Blood particles moving around right/left circuits
        for (let i = 0; i < 8; i += 1) {
          const a = (t * 1.15 + (i * Math.PI * 2) / 8) % (Math.PI * 2);
          ctx.fillStyle = '#93C5FD';
          ctx.beginPath();
          ctx.arc(cx - 86 + 90 * Math.cos(a), cy + 96 * Math.sin(a), 5.5, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#FCA5A5';
          ctx.beginPath();
          ctx.arc(cx + 86 + 90 * Math.cos(-a), cy + 96 * Math.sin(-a), 5.5, 0, Math.PI * 2);
          ctx.fill();
        }

        // Pulsing center heart chambers
        ctx.save();
        ctx.translate(cx, cy);
        ctx.scale(scale, scale);
        ctx.fillStyle = '#1D4ED8';
        ctx.beginPath();
        ctx.roundRect(-50, -48, 46, 96, 16);
        ctx.fill();
        ctx.fillStyle = '#DC2626';
        ctx.beginPath();
        ctx.roundRect(4, -48, 46, 96, 16);
        ctx.fill();
        if (showLabels) {
          ctx.fillStyle = '#FFFFFF';
          ctx.font = '700 11px Inter, sans-serif';
          ctx.fillText('RA/RV', -44, 4);
          ctx.fillText('LA/LV', 10, 4);
        }
        ctx.restore();

        if (showLabels) {
          ctx.fillStyle = text;
          ctx.font = '600 12px Inter, sans-serif';
          ctx.fillText('Pulmonary (Lungs)', cx - 140, 28);
          ctx.fillText('Systemic (Body)', cx + 38, 28);
        }
        updateStatus(isSystole ? 'Phase: Systole (Pumping)' : 'Phase: Diastole (Filling)');
      } else if (block.animationId === 'sorting_algorithms') {
        if (playing && !sortDone) {
          sortAccum += dt * speed;
          if (sortAccum > 0.22) {
            sortAccum = 0;
            if (algorithm === 'bubble') {
              if (sI < sortArr.length - 1) {
                comparisons += 1;
                if (sortArr[sJ] > sortArr[sJ + 1]) {
                  [sortArr[sJ], sortArr[sJ + 1]] = [sortArr[sJ + 1], sortArr[sJ]];
                  swaps += 1;
                }
                sJ += 1;
                if (sJ >= sortArr.length - sI - 1) {
                  sJ = 0;
                  sI += 1;
                }
              } else {
                sortDone = true;
              }
            } else if (algorithm === 'selection') {
              if (sI < sortArr.length - 1) {
                if (sJ < sortArr.length) {
                  comparisons += 1;
                  if (sortArr[sJ] < sortArr[sMin]) sMin = sJ;
                  sJ += 1;
                } else {
                  if (sMin !== sI) {
                    [sortArr[sI], sortArr[sMin]] = [sortArr[sMin], sortArr[sI]];
                    swaps += 1;
                  }
                  sI += 1;
                  sMin = sI;
                  sJ = sI + 1;
                }
              } else {
                sortDone = true;
              }
            } else {
              // insertion sort
              if (sI < sortArr.length) {
                if (sJ > 0 && sortArr[sJ - 1] > sortArr[sJ]) {
                  comparisons += 1;
                  [sortArr[sJ - 1], sortArr[sJ]] = [sortArr[sJ], sortArr[sJ - 1]];
                  swaps += 1;
                  sJ -= 1;
                } else {
                  comparisons += 1;
                  sI += 1;
                  sJ = sI;
                }
              } else {
                sortDone = true;
              }
            }
          }
        }

        const bw = (W - 60) / sortArr.length;
        sortArr.forEach((v, idx) => {
          const bh = (v / 95) * (H - 80);
          let col = '#8B5CF6';
          if (sortDone) col = '#10B981';
          else if (algorithm === 'bubble' && idx >= sortArr.length - sI) col = '#10B981';
          else if ((algorithm === 'selection' || algorithm === 'insertion') && idx < sI) col = '#10B981';
          else if (idx === sJ || idx === sJ + 1) col = '#F59E0B';

          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.roundRect(30 + idx * bw + 3, H - 30 - bh, bw - 6, bh, 4);
          ctx.fill();
          if (showLabels) {
            ctx.fillStyle = muted;
            ctx.font = '600 10px Inter, sans-serif';
            ctx.fillText(String(v), 30 + idx * bw + bw / 2 - 7, H - 12);
          }
        });
        updateStatus(
          `${algorithm[0].toUpperCase() + algorithm.slice(1)} · Comparisons: ${comparisons} · Swaps: ${swaps}${sortDone ? ' (Sorted!)' : ''}`
        );
      } else if (block.animationId === 'neural_forward') {
        const layers = [
          { x: 110, ys: [90, 165, 240] },
          { x: 255, ys: [65, 132, 198, 265] },
          { x: 400, ys: [65, 132, 198, 265] },
          { x: 525, ys: [128, 202] },
        ];
        const progress = (t * 0.65) % 3;
        layers.slice(0, -1).forEach((l, li) => {
          const next = layers[li + 1];
          l.ys.forEach((y1, i) => {
            next.ys.forEach((y2, j) => {
              ctx.strokeStyle = grid;
              ctx.lineWidth = 1.4;
              ctx.beginPath();
              ctx.moveTo(l.x, y1);
              ctx.lineTo(next.x, y2);
              ctx.stroke();

              if (progress >= li && progress < li + 1 && (i + j) % 2 === 0) {
                const frac = progress - li;
                const px = l.x + (next.x - l.x) * frac;
                const py = y1 + (y2 - y1) * frac;
                ctx.fillStyle = '#22D3EE';
                ctx.beginPath();
                ctx.arc(px, py, 4, 0, Math.PI * 2);
                ctx.fill();
              }
            });
          });
        });
        layers.forEach((l, li) => {
          const lit = Math.abs(progress - li) < 0.45 || (li === 3 && progress > 2.4);
          l.ys.forEach((y) => {
            ctx.fillStyle = lit ? '#8B5CF6' : isDark ? '#1E293B' : '#E2E8F0';
            ctx.strokeStyle = li === 3 ? '#10B981' : '#8B5CF6';
            ctx.lineWidth = 2.6;
            ctx.beginPath();
            ctx.arc(l.x, y, 16, 0, Math.PI * 2);
            ctx.fill();
            ctx.stroke();
          });
          if (showLabels) {
            ctx.fillStyle = muted;
            ctx.font = '600 11px Inter, sans-serif';
            const names = ['Input', 'Hidden 1', 'Hidden 2', 'Output'];
            ctx.fillText(names[li], l.x - 22, H - 14);
          }
        });
        updateStatus(`Active Layer Pass: ${Math.min(4, Math.floor(progress) + 1)} / 4`);
      } else if (block.animationId === 'molecular_motion') {
        const scale = temperature / 300;
        ctx.strokeStyle = isDark ? '#475569' : '#94A3B8';
        ctx.lineWidth = 3;
        ctx.strokeRect(24, 24, W - 48, H - 48);

        particles.forEach((p) => {
          if (playing) {
            p.x += p.vx * dt * speed * scale;
            p.y += p.vy * dt * speed * scale;
            if (p.x - p.r < 26 || p.x + p.r > W - 26) p.vx *= -1;
            if (p.y - p.r < 26 || p.y + p.r > H - 26) p.vy *= -1;
            p.x = Math.max(26 + p.r, Math.min(W - 26 - p.r, p.x));
            p.y = Math.max(26 + p.r, Math.min(H - 26 - p.r, p.y));
          }
          ctx.fillStyle = p.color;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fill();
        });
        updateStatus(`Temperature: ${temperature} K · Relative Speed: ${scale.toFixed(2)}×`);
      } else if (block.animationId === 'four_stroke_engine') {
        const theta = (t * 2.4) % (Math.PI * 4);
        const phaseIdx = Math.floor(theta / Math.PI);
        const phaseNames = ['1. Intake', '2. Compression', '3. Power (Ignition)', '4. Exhaust'];
        const phaseColors = ['#38BDF8', '#F59E0B', '#EF4444', '#64748B'];
        const pistonOffset = Math.cos(theta) * 44;
        const pistonY = 148 - pistonOffset;
        const crankCx = W / 2;
        const crankCy = 264;
        const pinX = crankCx + Math.sin(theta) * 32;
        const pinY = crankCy - Math.cos(theta) * 32;

        // Cylinder block
        ctx.strokeStyle = isDark ? '#94A3B8' : '#334155';
        ctx.lineWidth = 4;
        ctx.strokeRect(W / 2 - 66, 56, 132, 180);

        // Chamber gas fill
        ctx.fillStyle = phaseColors[phaseIdx];
        ctx.globalAlpha = phaseIdx === 2 && theta % Math.PI < 0.45 ? 0.8 : 0.35;
        ctx.fillRect(W / 2 - 63, 59, 126, Math.max(8, pistonY - 59));
        ctx.globalAlpha = 1;

        // Spark flash
        if (phaseIdx === 2 && theta % Math.PI < 0.45) {
          ctx.fillStyle = '#FEF08A';
          ctx.beginPath();
          ctx.arc(W / 2, 68, 18, 0, Math.PI * 2);
          ctx.fill();
        }

        // Piston & Connecting rod
        ctx.fillStyle = isDark ? '#475569' : '#94A3B8';
        ctx.fillRect(W / 2 - 60, pistonY, 120, 34);
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = 6;
        ctx.beginPath();
        ctx.moveTo(W / 2, pistonY + 28);
        ctx.lineTo(pinX, pinY);
        ctx.stroke();

        // Crankshaft
        ctx.strokeStyle = isDark ? '#CBD5E1' : '#334155';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(crankCx, crankCy, 34, 0, Math.PI * 2);
        ctx.stroke();
        ctx.fillStyle = '#8B5CF6';
        ctx.beginPath();
        ctx.arc(pinX, pinY, 7, 0, Math.PI * 2);
        ctx.fill();

        if (showLabels) {
          ctx.fillStyle = text;
          ctx.font = '700 13px Inter, sans-serif';
          ctx.fillText(phaseNames[phaseIdx], 28, 38);
          ctx.fillStyle = muted;
          ctx.font = '600 11px Inter, sans-serif';
          ctx.fillText(`Crank angle: ${Math.round((theta * 180) / Math.PI)}° / 720°`, 28, 58);
        }
        updateStatus(`Stroke: ${phaseNames[phaseIdx]}`);
      }

      frameId = requestAnimationFrame(draw);
    };

    frameId = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frameId);
  }, [block.animationId, playing, speed, amplitude, frequency, temperature, algorithm, isDark, showLabels, onCanvasReady]);

  return (
    <div className="space-y-3 w-full">
      <div className="flex justify-center">
        <canvas
          ref={canvasRef}
          width={620}
          height={330}
          className="w-full max-w-[660px] h-auto rounded-xl border border-slate-200 dark:border-slate-800"
          role="img"
          aria-label={block.altText}
        />
      </div>

      {/* Interactive playback + parameter controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-[#0B1020] px-3 py-2 text-xs">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setPlaying((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-violet-600 px-2.5 py-1.5 font-medium text-white hover:bg-violet-500"
          >
            {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {playing ? 'Pause' : 'Play'}
          </button>
          <button
            type="button"
            onClick={handleRestart}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2 py-1.5 text-slate-700 dark:text-slate-200 hover:bg-slate-200/60 dark:hover:bg-slate-800"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restart
          </button>
          <select
            aria-label="Animation playback speed"
            value={speed}
            onChange={(e) => setSpeed(Number(e.target.value))}
            className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-2 py-1 text-slate-700 dark:text-slate-200"
          >
            {SPEED_OPTIONS.map((s) => (
              <option key={s} value={s}>{s}× speed</option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-[11px] text-slate-600 dark:text-slate-300">
          {block.animationId === 'wave_propagation' && (
            <>
              <label className="flex items-center gap-1.5">
                <span>Amp</span>
                <input type="range" min={15} max={90} value={amplitude} onChange={(e) => setAmplitude(Number(e.target.value))} className="w-20" />
              </label>
              <label className="flex items-center gap-1.5">
                <span>Freq</span>
                <input type="range" min={1} max={5} step={0.2} value={frequency} onChange={(e) => setFrequency(Number(e.target.value))} className="w-20" />
              </label>
            </>
          )}
          {block.animationId === 'molecular_motion' && (
            <label className="flex items-center gap-1.5">
              <span>Temp</span>
              <input type="range" min={100} max={700} step={25} value={temperature} onChange={(e) => setTemperature(Number(e.target.value))} className="w-24" />
            </label>
          )}
          {block.animationId === 'sorting_algorithms' && (
            <select
              aria-label="Sorting algorithm"
              value={algorithm}
              onChange={(e) => {
                setAlgorithm(e.target.value as 'bubble' | 'selection' | 'insertion');
                handleRestart();
              }}
              className="rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-[#0E1424] px-2 py-1"
            >
              <option value="bubble">Bubble Sort</option>
              <option value="selection">Selection Sort</option>
              <option value="insertion">Insertion Sort</option>
            </select>
          )}
          {statusLabel && <span className="font-medium text-cyan-600 dark:text-cyan-400">{statusLabel}</span>}
        </div>
      </div>
    </div>
  );
};
