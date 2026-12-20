import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  ScatterController,
  Tooltip,
  type ChartDataset,
} from 'chart.js';
import { compile } from 'mathjs';
import type { MathGraphVisualBlock } from '../../types/visual';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  BarController,
  BarElement,
  ScatterController,
  LinearScale,
  CategoryScale,
  Filler,
  Tooltip,
  Legend
);

interface MathGraphVisualProps {
  block: MathGraphVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onCanvasReady?: (canvas: HTMLCanvasElement | null) => void;
}

const PALETTE = ['#8B5CF6', '#06B6D4', '#10B981', '#F59E0B', '#F43F5E'];

function safeEval(expr: string, x: number): number | null {
  try {
    const clean = expr
      .replace(/^y\s*=\s*/i, '')
      .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/π/g, 'pi')
      .replace(/−/g, '-')
      .trim();
    const compiled = compile(clean);
    const val = compiled.evaluate({ x, e: Math.E, pi: Math.PI });
    if (typeof val !== 'number' || !Number.isFinite(val)) return null;
    if (Math.abs(val) > 1e5) return null;
    return val;
  } catch {
    return null;
  }
}

function normalPdf(x: number, mean: number, stdDev: number): number {
  const s = Math.max(0.05, stdDev);
  const coeff = 1 / (s * Math.sqrt(2 * Math.PI));
  return coeff * Math.exp(-0.5 * Math.pow((x - mean) / s, 2));
}

function factorial(n: number): number {
  let acc = 1;
  for (let i = 2; i <= n; i += 1) acc *= i;
  return acc;
}

function binomialPmf(k: number, n: number, p: number): number {
  const comb = factorial(n) / (factorial(k) * factorial(n - k));
  return comb * Math.pow(p, k) * Math.pow(1 - p, n - k);
}

export const MathGraphVisual: React.FC<MathGraphVisualProps> = ({
  block,
  isDark,
  showLabels,
  onCanvasReady,
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const chartRef = useRef<Chart | null>(null);
  const [integralArea, setIntegralArea] = useState<number | null>(null);
  const [tangentSlope, setTangentSlope] = useState<number | null>(null);

  const computed = useMemo(() => {
    const textColor = isDark ? '#CBD5E1' : '#334155';
    const gridColor = isDark ? 'rgba(148,163,184,0.16)' : 'rgba(15,23,42,0.1)';

    // Probability distribution mode
    if (block.graphType === 'distribution' && block.distribution) {
      const d = block.distribution;
      if (d.kind === 'binomial') {
        const n = Math.max(1, Math.min(25, Math.round(d.n ?? 10)));
        const p = Math.max(0.01, Math.min(0.99, d.p ?? 0.5));
        const labels = Array.from({ length: n + 1 }, (_, k) => String(k));
        const values = Array.from({ length: n + 1 }, (_, k) => Number(binomialPmf(k, n, p).toFixed(5)));
        return {
          type: 'bar' as const,
          data: {
            labels,
            datasets: [
              {
                label: `Binomial(n=${n}, p=${p})`,
                data: values,
                backgroundColor: 'rgba(139, 92, 246, 0.72)',
                borderColor: '#8B5CF6',
                borderWidth: 1,
                borderRadius: 4,
              },
            ],
          },
          area: null,
          slope: null,
          textColor,
          gridColor,
        };
      }
      const mean = d.mean ?? 0;
      const sd = Math.max(0.1, d.stdDev ?? 1);
      const start = mean - 4 * sd;
      const end = mean + 4 * sd;
      const pts: Array<{ x: number; y: number }> = [];
      for (let i = 0; i <= 160; i += 1) {
        const x = start + ((end - start) * i) / 160;
        pts.push({ x: Number(x.toFixed(3)), y: Number(normalPdf(x, mean, sd).toFixed(5)) });
      }
      return {
        type: 'line' as const,
        data: {
          datasets: [
            {
              label: `Normal(μ=${mean}, σ=${sd})`,
              data: pts,
              borderColor: '#06B6D4',
              backgroundColor: 'rgba(6, 182, 212, 0.22)',
              fill: true,
              pointRadius: 0,
              borderWidth: 2.5,
              tension: 0.25,
            },
          ],
        },
        area: 1,
        slope: null,
        textColor,
        gridColor,
      };
    }

    // Statistical bar chart
    if (block.graphType === 'bar' && block.dataPoints?.labels) {
      return {
        type: 'bar' as const,
        data: {
          labels: block.dataPoints.labels,
          datasets: [
            {
              label: block.dataPoints.datasetLabel || block.title,
              data: block.dataPoints.values,
              backgroundColor: 'rgba(139, 92, 246, 0.75)',
              borderColor: '#8B5CF6',
              borderWidth: 1,
              borderRadius: 6,
            },
          ],
        },
        area: null,
        slope: null,
        textColor,
        gridColor,
      };
    }

    // Programmatic mathematical curves (linear, quadratic, trig, exp, derivative, integral)
    const xMin = block.xMin ?? -6;
    const xMax = block.xMax ?? 6;
    const steps = 220;
    const datasets: ChartDataset<'line', Array<{ x: number; y: number | null }>>[] = [];
    let areaVal: number | null = null;
    let slopeVal: number | null = null;

    block.equations.forEach((eq, idx) => {
      const color = eq.color || PALETTE[idx % PALETTE.length];
      const pts: Array<{ x: number; y: number | null }> = [];
      for (let i = 0; i <= steps; i += 1) {
        const x = xMin + ((xMax - xMin) * i) / steps;
        const y = safeEval(eq.expression, x);
        // Break asymptotes (e.g. tan(x)) cleanly
        const prevY = pts.length > 0 ? pts[pts.length - 1].y : null;
        if (y !== null && prevY !== null && Math.abs(y - prevY) > 40) {
          pts.push({ x: Number(x.toFixed(4)), y: null });
        } else {
          pts.push({ x: Number(x.toFixed(4)), y: y === null ? null : Number(y.toFixed(5)) });
        }
      }

      datasets.push({
        label: eq.label || `y = ${eq.expression}`,
        data: pts,
        borderColor: color,
        backgroundColor: `${color}22`,
        fill: false,
        pointRadius: 0,
        borderWidth: 2.5,
        spanGaps: false,
      });

      // Shaded definite integral via Simpson / trapezoidal numerical integration
      if (idx === 0 && block.integralRange) {
        const [aRaw, bRaw] = block.integralRange;
        const a = Math.min(aRaw, bRaw);
        const b = Math.max(aRaw, bRaw);
        const shadePts: Array<{ x: number; y: number }> = [];
        let sum = 0;
        const nTrap = 120;
        let prevX = a;
        let prevVal = safeEval(eq.expression, a) ?? 0;
        for (let i = 0; i <= nTrap; i += 1) {
          const x = a + ((b - a) * i) / nTrap;
          const y = safeEval(eq.expression, x) ?? 0;
          if (i > 0) sum += 0.5 * (prevVal + y) * (x - prevX);
          prevX = x;
          prevVal = y;
          shadePts.push({ x: Number(x.toFixed(4)), y: Number(y.toFixed(5)) });
        }
        areaVal = Number(sum.toFixed(4));
        datasets.push({
          label: `∫ [${a}, ${b}] ≈ ${areaVal}`,
          data: shadePts,
          borderColor: 'rgba(6, 182, 212, 0.8)',
          backgroundColor: 'rgba(6, 182, 212, 0.25)',
          fill: 'origin',
          pointRadius: 0,
          borderWidth: 1,
        });
      }

      // Numerical derivative tangent line
      if (idx === 0 && typeof block.tangentAt === 'number') {
        const x0 = block.tangentAt;
        const h = 0.0005;
        const y0 = safeEval(eq.expression, x0);
        const yp = safeEval(eq.expression, x0 + h);
        const ym = safeEval(eq.expression, x0 - h);
        if (y0 !== null && yp !== null && ym !== null) {
          const m = (yp - ym) / (2 * h);
          slopeVal = Number(m.toFixed(4));
          const span = Math.max(1.2, (xMax - xMin) * 0.22);
          datasets.push({
            label: `Tangent at x=${x0} (m ≈ ${slopeVal})`,
            data: [
              { x: x0 - span, y: y0 - m * span },
              { x: x0, y: y0 },
              { x: x0 + span, y: y0 + m * span },
            ],
            borderColor: '#F59E0B',
            borderDash: [6, 4],
            borderWidth: 2,
            pointRadius: [0, 4, 0],
            pointBackgroundColor: '#F59E0B',
            fill: false,
          });
        }
      }
    });

    return {
      type: 'line' as const,
      data: { datasets },
      area: areaVal,
      slope: slopeVal,
      textColor,
      gridColor,
    };
  }, [block, isDark]);

  useEffect(() => {
    setIntegralArea(computed.area);
    setTangentSlope(computed.slope);
  }, [computed.area, computed.slope]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    chartRef.current?.destroy();

    const isCategoricalBar = computed.type === 'bar';

    const chart = new Chart(canvas, {
      type: computed.type,
      data: computed.data as never,
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: { duration: 250 },
        interaction: { mode: 'nearest', intersect: false },
        plugins: {
          legend: {
            display: showLabels,
            labels: {
              color: computed.textColor,
              font: { size: 12, family: 'Inter, system-ui, sans-serif' },
            },
          },
          tooltip: {
            enabled: true,
            backgroundColor: isDark ? '#0F172A' : '#FFFFFF',
            titleColor: isDark ? '#F8FAFC' : '#0F172A',
            bodyColor: isDark ? '#CBD5E1' : '#334155',
            borderColor: isDark ? '#334155' : '#CBD5E1',
            borderWidth: 1,
          },
        },
        scales: {
          x: {
            type: isCategoricalBar ? 'category' : 'linear',
            ...(isCategoricalBar ? {} : { min: block.graphType === 'distribution' ? undefined : block.xMin, max: block.graphType === 'distribution' ? undefined : block.xMax }),
            title: {
              display: showLabels,
              text: block.xLabel || 'x',
              color: computed.textColor,
              font: { size: 12, weight: 'bold' },
            },
            ticks: { color: computed.textColor, display: showLabels },
            grid: { color: computed.gridColor },
          },
          y: {
            ...(typeof block.yMin === 'number' ? { min: block.yMin } : {}),
            ...(typeof block.yMax === 'number' ? { max: block.yMax } : {}),
            title: {
              display: showLabels,
              text: block.yLabel || 'y',
              color: computed.textColor,
              font: { size: 12, weight: 'bold' },
            },
            ticks: { color: computed.textColor, display: showLabels },
            grid: { color: computed.gridColor },
          },
        },
      },
    });

    chartRef.current = chart;
    onCanvasReady?.(canvas);

    return () => {
      chart.destroy();
      chartRef.current = null;
    };
  }, [block, computed, isDark, showLabels, onCanvasReady]);

  return (
    <div className="space-y-3 w-full">
      <div className="relative w-full h-[290px] sm:h-[340px]">
        <canvas ref={canvasRef} role="img" aria-label={block.altText} />
      </div>
      {(integralArea !== null || tangentSlope !== null) && (
        <div className="flex flex-wrap gap-3 text-[11px] text-slate-600 dark:text-slate-300 border-t border-slate-200 dark:border-slate-800 pt-2">
          {integralArea !== null && (
            <span>
              <strong>Computed Area / Integral:</strong> {integralArea}
            </span>
          )}
          {tangentSlope !== null && (
            <span>
              <strong>Computed Slope at x={block.tangentAt}:</strong> {tangentSlope}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
