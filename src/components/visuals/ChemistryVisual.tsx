import React, { useEffect, useMemo, useRef } from 'react';
import type { ChemAtom, ChemBond, ChemistryMoleculeId, ChemistryVisualBlock } from '../../types/visual';

interface ChemistryVisualProps {
  block: ChemistryVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onSvgReady?: (svgMarkup: string) => void;
}

const ATOM_COLORS: Record<string, { light: string; dark: string }> = {
  C: { light: '#334155', dark: '#E2E8F0' },
  H: { light: '#475569', dark: '#CBD5E1' },
  O: { light: '#DC2626', dark: '#F87171' },
  N: { light: '#2563EB', dark: '#60A5FA' },
  S: { light: '#CA8A04', dark: '#FACC15' },
  P: { light: '#EA580C', dark: '#FB923C' },
  Cl: { light: '#16A34A', dark: '#4ADE80' },
  F: { light: '#059669', dark: '#34D399' },
};

function atomColor(symbol: string, isDark: boolean): string {
  const key = symbol.replace(/[^A-Za-z]/g, '');
  const entry = ATOM_COLORS[key];
  if (entry) return isDark ? entry.dark : entry.light;
  return isDark ? '#A78BFA' : '#6D28D9';
}

interface BuiltMolecule {
  atoms: ChemAtom[];
  bonds: ChemBond[];
  aromaticCircle?: { cx: number; cy: number; r: number };
  annotation?: string;
}

function buildHexRing(cx: number, cy: number, r: number, withHydrogens: boolean, aromatic: boolean): BuiltMolecule {
  const atoms: ChemAtom[] = [];
  const bonds: ChemBond[] = [];
  for (let i = 0; i < 6; i += 1) {
    const angle = (Math.PI / 3) * i - Math.PI / 2;
    const x = cx + r * Math.cos(angle);
    const y = cy + r * Math.sin(angle);
    atoms.push({ id: `C${i}`, symbol: 'C', x, y });
    if (withHydrogens) {
      const hr = r + 48;
      atoms.push({
        id: `H${i}`,
        symbol: 'H',
        x: cx + hr * Math.cos(angle),
        y: cy + hr * Math.sin(angle),
      });
      bonds.push({ from: `C${i}`, to: `H${i}`, order: 1 });
    }
  }
  for (let i = 0; i < 6; i += 1) {
    const next = (i + 1) % 6;
    bonds.push({
      from: `C${i}`,
      to: `C${next}`,
      order: aromatic ? 1 : i % 2 === 0 ? 2 : 1,
    });
  }
  return {
    atoms,
    bonds,
    aromaticCircle: aromatic ? { cx, cy, r: r * 0.56 } : undefined,
    annotation: '120° · sp² Planar Aromatic Ring',
  };
}

function getTemplateMolecule(id: ChemistryMoleculeId, simplified: boolean): BuiltMolecule {
  switch (id) {
    case 'benzene':
      return buildHexRing(240, 160, 74, !simplified, true);
    case 'water':
      return {
        atoms: [
          { id: 'O', symbol: 'O', x: 240, y: 120, charge: 'δ−' },
          { id: 'H1', symbol: 'H', x: 158, y: 205, charge: 'δ+' },
          { id: 'H2', symbol: 'H', x: 322, y: 205, charge: 'δ+' },
        ],
        bonds: [
          { from: 'O', to: 'H1', order: 1 },
          { from: 'O', to: 'H2', order: 1 },
        ],
        annotation: '104.5° Bent Geometry (2 lone pairs on O)',
      };
    case 'methane':
      return {
        atoms: [
          { id: 'C', symbol: 'C', x: 240, y: 160 },
          { id: 'H1', symbol: 'H', x: 240, y: 66 },
          { id: 'H2', symbol: 'H', x: 240, y: 254 },
          { id: 'H3', symbol: 'H', x: 146, y: 160 },
          { id: 'H4', symbol: 'H', x: 334, y: 160 },
        ],
        bonds: [
          { from: 'C', to: 'H1', order: 1 },
          { from: 'C', to: 'H2', order: 1 },
          { from: 'C', to: 'H3', order: 1 },
          { from: 'C', to: 'H4', order: 1 },
        ],
        annotation: '109.5° Tetrahedral (2D projection)',
      };
    case 'carbon_dioxide':
      return {
        atoms: [
          { id: 'O1', symbol: 'O', x: 125, y: 160 },
          { id: 'C', symbol: 'C', x: 240, y: 160 },
          { id: 'O2', symbol: 'O', x: 355, y: 160 },
        ],
        bonds: [
          { from: 'O1', to: 'C', order: 2 },
          { from: 'C', to: 'O2', order: 2 },
        ],
        annotation: '180° Linear (O=C=O)',
      };
    case 'ammonia':
      return {
        atoms: [
          { id: 'N', symbol: 'N', x: 240, y: 112, charge: 'δ−' },
          { id: 'H1', symbol: 'H', x: 150, y: 215, charge: 'δ+' },
          { id: 'H2', symbol: 'H', x: 240, y: 236, charge: 'δ+' },
          { id: 'H3', symbol: 'H', x: 330, y: 215, charge: 'δ+' },
        ],
        bonds: [
          { from: 'N', to: 'H1', order: 1 },
          { from: 'N', to: 'H2', order: 1 },
          { from: 'N', to: 'H3', order: 1 },
        ],
        annotation: '107° Trigonal Pyramidal (1 lone pair)',
      };
    case 'ethanol':
      return {
        atoms: [
          { id: 'C1', symbol: 'CH₃', x: 128, y: 185 },
          { id: 'C2', symbol: 'CH₂', x: 230, y: 132 },
          { id: 'O', symbol: 'O', x: 326, y: 185 },
          { id: 'H', symbol: 'H', x: 392, y: 145 },
        ],
        bonds: [
          { from: 'C1', to: 'C2', order: 1 },
          { from: 'C2', to: 'O', order: 1 },
          { from: 'O', to: 'H', order: 1 },
        ],
        annotation: 'Polar −OH hydroxyl group attached to ethyl chain',
      };
    case 'sulfuric_acid':
      return {
        atoms: [
          { id: 'S', symbol: 'S', x: 240, y: 160 },
          { id: 'O1', symbol: 'O', x: 240, y: 66 },
          { id: 'O2', symbol: 'O', x: 240, y: 254 },
          { id: 'O3', symbol: 'OH', x: 126, y: 160 },
          { id: 'O4', symbol: 'OH', x: 354, y: 160 },
        ],
        bonds: [
          { from: 'S', to: 'O1', order: 2 },
          { from: 'S', to: 'O2', order: 2 },
          { from: 'S', to: 'O3', order: 1 },
          { from: 'S', to: 'O4', order: 1 },
        ],
        annotation: 'Strong diprotic acid · 2 S=O double bonds, 2 −OH groups',
      };
    case 'glucose':
      return {
        atoms: [
          { id: 'O', symbol: 'O', x: 295, y: 105 },
          { id: 'C1', symbol: 'C', x: 345, y: 168 },
          { id: 'C2', symbol: 'C', x: 295, y: 232 },
          { id: 'C3', symbol: 'C', x: 195, y: 232 },
          { id: 'C4', symbol: 'C', x: 145, y: 168 },
          { id: 'C5', symbol: 'C', x: 195, y: 105 },
          ...(simplified
            ? []
            : [
                { id: 'OH1', symbol: 'OH', x: 408, y: 170 },
                { id: 'OH2', symbol: 'OH', x: 325, y: 286 },
                { id: 'OH3', symbol: 'OH', x: 165, y: 286 },
                { id: 'OH4', symbol: 'OH', x: 82, y: 170 },
                { id: 'C6', symbol: 'CH₂OH', x: 158, y: 48 },
              ]),
        ],
        bonds: [
          { from: 'O', to: 'C1', order: 1 },
          { from: 'C1', to: 'C2', order: 1 },
          { from: 'C2', to: 'C3', order: 1 },
          { from: 'C3', to: 'C4', order: 1 },
          { from: 'C4', to: 'C5', order: 1 },
          { from: 'C5', to: 'O', order: 1 },
          ...(simplified
            ? []
            : [
                { from: 'C1', to: 'OH1', order: 1 as const },
                { from: 'C2', to: 'OH2', order: 1 as const },
                { from: 'C3', to: 'OH3', order: 1 as const },
                { from: 'C4', to: 'OH4', order: 1 as const },
                { from: 'C5', to: 'C6', order: 1 as const },
              ]),
        ],
        annotation: 'Haworth Projection · 6-Membered Pyranose Ring',
      };
    case 'caffeine':
      return {
        atoms: [
          { id: 'N1', symbol: 'N', x: 138, y: 118 },
          { id: 'C2', symbol: 'C', x: 138, y: 192 },
          { id: 'N3', symbol: 'N', x: 202, y: 228 },
          { id: 'C4', symbol: 'C', x: 266, y: 192 },
          { id: 'C5', symbol: 'C', x: 266, y: 118 },
          { id: 'C6', symbol: 'C', x: 202, y: 82 },
          { id: 'N7', symbol: 'N', x: 334, y: 98 },
          { id: 'C8', symbol: 'C', x: 374, y: 155 },
          { id: 'N9', symbol: 'N', x: 334, y: 212 },
          { id: 'O2', symbol: 'O', x: 82, y: 224 },
          { id: 'O6', symbol: 'O', x: 202, y: 34 },
          ...(simplified
            ? []
            : [
                { id: 'M1', symbol: 'CH₃', x: 82, y: 86 },
                { id: 'M3', symbol: 'CH₃', x: 202, y: 282 },
                { id: 'M7', symbol: 'CH₃', x: 368, y: 48 },
              ]),
        ],
        bonds: [
          { from: 'N1', to: 'C2', order: 1 },
          { from: 'C2', to: 'N3', order: 1 },
          { from: 'N3', to: 'C4', order: 1 },
          { from: 'C4', to: 'C5', order: 2 },
          { from: 'C5', to: 'C6', order: 1 },
          { from: 'C6', to: 'N1', order: 1 },
          { from: 'C5', to: 'N7', order: 1 },
          { from: 'N7', to: 'C8', order: 1 },
          { from: 'C8', to: 'N9', order: 2 },
          { from: 'N9', to: 'C4', order: 1 },
          { from: 'C2', to: 'O2', order: 2 },
          { from: 'C6', to: 'O6', order: 2 },
          ...(simplified
            ? []
            : [
                { from: 'N1', to: 'M1', order: 1 as const },
                { from: 'N3', to: 'M3', order: 1 as const },
                { from: 'N7', to: 'M7', order: 1 as const },
              ]),
        ],
        annotation: '1,3,7-Trimethylxanthine (fused purine core)',
      };
  }
}

export const ChemistryVisual: React.FC<ChemistryVisualProps> = ({
  block,
  isDark,
  showLabels,
  onSvgReady,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);

  const molecule = useMemo<BuiltMolecule>(() => {
    if (block.moleculeId) {
      return getTemplateMolecule(block.moleculeId, Boolean(block.simplified));
    }
    return {
      atoms: block.atoms || [],
      bonds: block.bonds || [],
      annotation: block.bondAngle || block.geometry,
    };
  }, [block]);

  const atomMap = useMemo(
    () => new Map(molecule.atoms.map((a) => [a.id, a])),
    [molecule.atoms]
  );

  useEffect(() => {
    if (svgRef.current) {
      onSvgReady?.(svgRef.current.outerHTML);
    }
  }, [molecule, isDark, showLabels, onSvgReady]);

  const bg = isDark ? '#0B1020' : '#FFFFFF';
  const bondStroke = isDark ? '#94A3B8' : '#334155';
  const accent = isDark ? '#38BDF8' : '#0284C7';
  const textSub = isDark ? '#94A3B8' : '#475569';

  return (
    <div className="w-full flex flex-col items-center gap-2">
      <svg
        ref={svgRef}
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 -10 480 344"
        className="w-full max-w-[540px] h-auto rounded-xl border border-slate-200 dark:border-slate-800"
        style={{ background: bg }}
        role="img"
        aria-label={block.altText}
      >
        {/* Soft background tint */}
        <rect x="0" y="-10" width="480" height="344" fill={bg} />

        {/* Bonds */}
        {molecule.bonds.map((bond, i) => {
          const a = atomMap.get(bond.from);
          const b = atomMap.get(bond.to);
          if (!a || !b) return null;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const len = Math.hypot(dx, dy) || 1;
          const nx = (-dy / len) * 4.5;
          const ny = (dx / len) * 4.5;

          if (bond.order === 2) {
            return (
              <g key={`${bond.from}-${bond.to}-${i}`}>
                <line x1={a.x + nx} y1={a.y + ny} x2={b.x + nx} y2={b.y + ny} stroke={bondStroke} strokeWidth={2.4} strokeLinecap="round" />
                <line x1={a.x - nx} y1={a.y - ny} x2={b.x - nx} y2={b.y - ny} stroke={bondStroke} strokeWidth={2.4} strokeLinecap="round" />
              </g>
            );
          }
          if (bond.order === 3) {
            return (
              <g key={`${bond.from}-${bond.to}-${i}`}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={bondStroke} strokeWidth={2} />
                <line x1={a.x + nx * 1.4} y1={a.y + ny * 1.4} x2={b.x + nx * 1.4} y2={b.y + ny * 1.4} stroke={bondStroke} strokeWidth={2} />
                <line x1={a.x - nx * 1.4} y1={a.y - ny * 1.4} x2={b.x - nx * 1.4} y2={b.y - ny * 1.4} stroke={bondStroke} strokeWidth={2} />
              </g>
            );
          }
          return (
            <line
              key={`${bond.from}-${bond.to}-${i}`}
              x1={a.x}
              y1={a.y}
              x2={b.x}
              y2={b.y}
              stroke={bondStroke}
              strokeWidth={2.6}
              strokeLinecap="round"
            />
          );
        })}

        {/* Aromatic resonance ring (e.g. Benzene) */}
        {molecule.aromaticCircle && (
          <circle
            cx={molecule.aromaticCircle.cx}
            cy={molecule.aromaticCircle.cy}
            r={molecule.aromaticCircle.r}
            fill="none"
            stroke={accent}
            strokeWidth={2.6}
            strokeDasharray="8 4"
          />
        )}

        {/* Atoms */}
        {molecule.atoms.map((atom) => {
          const wide = atom.symbol.length > 2;
          const color = atomColor(atom.symbol, isDark);
          return (
            <g key={atom.id}>
              <circle
                cx={atom.x}
                cy={atom.y}
                r={wide ? 20 : 15}
                fill={bg}
                stroke={color}
                strokeWidth={1.6}
                strokeOpacity={0.35}
              />
              {showLabels && (
                <text
                  x={atom.x}
                  y={atom.y + 5}
                  textAnchor="middle"
                  fill={color}
                  fontFamily="Space Grotesk, Inter, sans-serif"
                  fontSize={wide ? 11 : 15}
                  fontWeight={700}
                >
                  {atom.symbol}
                </text>
              )}
              {showLabels && atom.charge && (
                <text
                  x={atom.x + 17}
                  y={atom.y - 11}
                  textAnchor="start"
                  fill="#F59E0B"
                  fontFamily="Inter, sans-serif"
                  fontSize={10}
                  fontWeight={600}
                >
                  {atom.charge}
                </text>
              )}
            </g>
          );
        })}

        {/* Annotation footer */}
        {showLabels && (molecule.annotation || block.formula) && (
          <text
            x="240"
            y="318"
            textAnchor="middle"
            fill={textSub}
            fontFamily="Inter, sans-serif"
            fontSize="11"
          >
            {[block.formula, molecule.annotation].filter(Boolean).join(' · ')}
          </text>
        )}
      </svg>

      {(block.formula || block.geometry || block.bondAngle) && (
        <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[11px] text-slate-600 dark:text-slate-300">
          {block.formula && (
            <span>
              <strong>Formula:</strong> {block.formula}
            </span>
          )}
          {block.geometry && (
            <span>
              <strong>Geometry:</strong> {block.geometry}
            </span>
          )}
          {block.bondAngle && (
            <span>
              <strong>Angle:</strong> {block.bondAngle}
            </span>
          )}
        </div>
      )}
    </div>
  );
};
