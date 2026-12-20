import React, { useEffect, useRef } from 'react';
import type { SvgTemplateVisualBlock } from '../../types/visual';

interface SvgTemplateLibraryProps {
  block: SvgTemplateVisualBlock;
  isDark: boolean;
  showLabels: boolean;
  onSvgReady?: (svgMarkup: string) => void;
}

interface LabelProps {
  x: number;
  y: number;
  tx: number;
  ty: number;
  text: string;
  anchor?: 'start' | 'end' | 'middle';
  textColor: string;
  lineColor: string;
  bg: string;
  show: boolean;
}

const Callout: React.FC<LabelProps> = ({
  x,
  y,
  tx,
  ty,
  text,
  anchor = 'start',
  textColor,
  lineColor,
  bg,
  show,
}) => {
  if (!show) return null;
  return (
    <g>
      <line x1={x} y1={y} x2={tx} y2={ty} stroke={lineColor} strokeWidth={1.3} strokeDasharray="3 2" />
      <circle cx={x} cy={y} r={3} fill={lineColor} />
      <text
        x={tx + (anchor === 'start' ? 5 : anchor === 'end' ? -5 : 0)}
        y={ty + 4}
        textAnchor={anchor}
        fill={textColor}
        fontSize="11.5"
        fontWeight="600"
        fontFamily="Inter, system-ui, sans-serif"
        stroke={bg}
        strokeWidth={3.5}
        paintOrder="stroke"
      >
        {text}
      </text>
    </g>
  );
};

export const SvgTemplateLibrary: React.FC<SvgTemplateLibraryProps> = ({
  block,
  isDark,
  showLabels,
  onSvgReady,
}) => {
  const svgRef = useRef<SVGSVGElement>(null);
  const simple = Boolean(block.simplified);

  const bg = isDark ? '#0B1020' : '#FFFFFF';
  const text = isDark ? '#E2E8F0' : '#0F172A';
  const muted = isDark ? '#94A3B8' : '#475569';
  const stroke = isDark ? '#64748B' : '#334155';
  const panel = isDark ? '#111827' : '#F1F5F9';

  useEffect(() => {
    if (svgRef.current) {
      onSvgReady?.(svgRef.current.outerHTML);
    }
  }, [block.templateId, isDark, showLabels, simple, onSvgReady]);

  const renderTemplate = () => {
    switch (block.templateId) {
      case 'human_heart':
        return (
          <g>
            {/* Superior & Inferior Vena Cava (Deoxygenated Blue) */}
            <path d="M225 46 L225 140 L262 140 L262 46 Z" fill="#2563EB" opacity={0.85} />
            <path d="M235 280 L235 346 L265 346 L265 280 Z" fill="#2563EB" opacity={0.85} />
            {/* Aorta Arch (Oxygenated Red) */}
            <path d="M312 135 C312 58 386 58 390 120 L390 155 L356 155 L356 122 C356 95 344 95 344 135 Z" fill="#DC2626" opacity={0.92} />
            <path d="M326 82 L326 52 M348 72 L348 44 M370 76 L370 48" stroke="#DC2626" strokeWidth={8} strokeLinecap="round" />
            {/* Pulmonary Artery (Deoxygenated Blue-Purple) */}
            <path d="M294 148 L294 108 L405 108 L405 130 L322 130 L322 148 Z" fill="#3B82F6" opacity={0.9} />
            <path d="M294 124 L205 124 L205 144 L294 144 Z" fill="#3B82F6" opacity={0.9} />
            {/* Pulmonary Veins (Oxygenated Red) */}
            <path d="M385 162 L442 152 L442 170 L385 178 Z" fill="#EF4444" opacity={0.85} />
            <path d="M385 186 L442 184 L442 200 L385 202 Z" fill="#EF4444" opacity={0.85} />
            {/* Outer Heart Silhouette */}
            <path
              d="M230 140 C190 145 185 215 218 265 C250 315 305 335 335 322 C390 296 420 220 398 162 C384 128 338 124 316 142 C294 124 252 128 230 140 Z"
              fill={isDark ? '#1E293B' : '#FEE2E2'}
              stroke={isDark ? '#F87171' : '#991B1B'}
              strokeWidth={3.2}
            />
            {/* Right Atrium (Blue) */}
            <ellipse cx="254" cy="176" rx="34" ry="30" fill="#1D4ED8" opacity={0.8} stroke="#93C5FD" strokeWidth={1.6} />
            {/* Right Ventricle (Blue) */}
            <path d="M225 214 L295 214 L295 294 C260 286 232 258 225 214 Z" fill="#2563EB" opacity={0.82} stroke="#93C5FD" strokeWidth={1.6} />
            {/* Left Atrium (Red) */}
            <ellipse cx="352" cy="176" rx="34" ry="28" fill="#B91C1C" opacity={0.85} stroke="#FCA5A5" strokeWidth={1.6} />
            {/* Left Ventricle (Red, thicker wall) */}
            <path d="M312 214 L384 214 C378 268 352 300 312 306 Z" fill="#DC2626" opacity={0.88} stroke="#FCA5A5" strokeWidth={2} />
            {/* Muscular Septum */}
            <path d="M298 192 L310 192 L310 314 L298 314 Z" fill={isDark ? '#7F1D1D' : '#F87171'} stroke={isDark ? '#FCA5A5' : '#7F1D1D'} strokeWidth={1.4} />
            {/* Valves */}
            <path d="M242 210 L266 218 M274 210 L266 218" stroke="#F8FAFC" strokeWidth={2.8} strokeLinecap="round" />
            <path d="M332 210 L352 218 M368 210 L352 218" stroke="#F8FAFC" strokeWidth={2.8} strokeLinecap="round" />
            {/* Flow Arrows */}
            <path d="M244 74 L244 128" stroke="#BFDBFE" strokeWidth={2.2} />
            <path d="M238 118 L244 130 L250 118" fill="none" stroke="#BFDBFE" strokeWidth={2.2} />
            <path d="M352 268 L352 224" stroke="#FECACA" strokeWidth={2.2} />
            <path d="M346 234 L352 222 L358 234" fill="none" stroke="#FECACA" strokeWidth={2.2} />
            {/* Core Labels */}
            <Callout x={242} y={76} tx={168} ty={76} anchor="end" text="Superior Vena Cava" textColor={text} lineColor="#60A5FA" bg={bg} show={showLabels} />
            <Callout x={252} y={176} tx={168} ty={176} anchor="end" text="Right Atrium" textColor={text} lineColor="#60A5FA" bg={bg} show={showLabels} />
            <Callout x={258} y={258} tx={168} ty={258} anchor="end" text="Right Ventricle" textColor={text} lineColor="#60A5FA" bg={bg} show={showLabels} />
            <Callout x={370} y={82} tx={458} ty={66} anchor="start" text="Aorta" textColor={text} lineColor="#F87171" bg={bg} show={showLabels} />
            <Callout x={356} y={176} tx={458} ty={184} anchor="start" text="Left Atrium" textColor={text} lineColor="#F87171" bg={bg} show={showLabels} />
            <Callout x={356} y={266} tx={458} ty={266} anchor="start" text="Left Ventricle" textColor={text} lineColor="#F87171" bg={bg} show={showLabels} />
            {!simple && (
              <>
                <Callout x={222} y={134} tx={168} ty={126} anchor="end" text="Pulmonary Artery" textColor={text} lineColor="#93C5FD" bg={bg} show={showLabels} />
                <Callout x={260} y={214} tx={168} ty={218} anchor="end" text="Tricuspid Valve" textColor={text} lineColor={muted} bg={bg} show={showLabels} />
                <Callout x={250} y={322} tx={168} ty={322} anchor="end" text="Inferior Vena Cava" textColor={text} lineColor="#60A5FA" bg={bg} show={showLabels} />
                <Callout x={432} y={160} tx={458} ty={126} anchor="start" text="Pulmonary Veins" textColor={text} lineColor="#FCA5A5" bg={bg} show={showLabels} />
                <Callout x={352} y={214} tx={458} ty={226} anchor="start" text="Mitral (Bicuspid) Valve" textColor={text} lineColor={muted} bg={bg} show={showLabels} />
                <Callout x={304} y={306} tx={458} ty={316} anchor="start" text="Septum" textColor={text} lineColor="#F87171" bg={bg} show={showLabels} />
              </>
            )}
            {/* Legend */}
            {showLabels && (
              <g transform="translate(20, 344)">
                <rect x="0" y="0" width="12" height="12" rx="3" fill="#2563EB" />
                <text x="18" y="10" fill={muted} fontSize="11">Deoxygenated Blood</text>
                <rect x="148" y="0" width="12" height="12" rx="3" fill="#DC2626" />
                <text x="166" y="10" fill={muted} fontSize="11">Oxygenated Blood</text>
              </g>
            )}
          </g>
        );

      case 'plant_cell':
        return (
          <g>
            {/* Outer Cell Wall */}
            <rect x="148" y="42" width="344" height="278" rx="36" fill={isDark ? '#14532D' : '#DCFCE7'} stroke="#16A34A" strokeWidth={8} />
            {/* Inner Plasma Membrane */}
            <rect x="164" y="58" width="312" height="246" rx="26" fill={isDark ? '#0F2E1E' : '#F0FDF4'} stroke="#4ADE80" strokeWidth={2.5} />
            {/* Large Central Vacuole */}
            <path d="M295 112 C372 104 432 135 426 196 C422 258 360 280 296 266 C262 256 260 120 295 112 Z" fill={isDark ? '#0C4A6E' : '#BAE6FD'} stroke="#38BDF8" strokeWidth={2.2} opacity={0.88} />
            {/* Nucleus & Nucleolus */}
            <circle cx="228" cy="148" r="40" fill={isDark ? '#4C1D95' : '#DDD6FE'} stroke="#8B5CF6" strokeWidth={2.6} />
            <circle cx="228" cy="148" r="14" fill="#6D28D9" />
            {/* Chloroplasts (green ovals with grana) */}
            {[[212, 246], [398, 92], [430, 260]].map(([cx, cy], idx) => (
              <g key={idx} transform={`translate(${cx},${cy}) rotate(${idx * 18 - 10})`}>
                <ellipse rx="30" ry="15" fill="#15803D" stroke="#4ADE80" strokeWidth={1.8} />
                <line x1="-16" y1="-4" x2="-6" y2="-4" stroke="#BBF7D0" strokeWidth={2.2} />
                <line x1="-2" y1="3" x2="8" y2="3" stroke="#BBF7D0" strokeWidth={2.2} />
                <line x1="12" y1="-3" x2="20" y2="-3" stroke="#BBF7D0" strokeWidth={2.2} />
              </g>
            ))}
            {/* Mitochondria */}
            <g transform="translate(260, 274) rotate(-8)">
              <ellipse rx="24" ry="12" fill="#B45309" stroke="#FBBF24" strokeWidth={1.8} />
              <path d="M-15 0 L-8 -5 L-1 5 L6 -5 L13 3" fill="none" stroke="#FEF3C7" strokeWidth={1.8} />
            </g>
            {/* ER + Golgi */}
            {!simple && (
              <>
                <path d="M188 182 C198 200 242 204 260 190 M186 196 C202 214 246 218 264 202" fill="none" stroke="#A78BFA" strokeWidth={3} strokeLinecap="round" />
                <path d="M312 82 C332 76 352 78 364 86 M316 92 C334 86 350 88 360 95" fill="none" stroke="#F472B6" strokeWidth={3} strokeLinecap="round" />
                {[[188, 96], [282, 82], [446, 178], [190, 282]].map(([rx, ry], i) => (
                  <circle key={i} cx={rx} cy={ry} r={2.8} fill="#F59E0B" />
                ))}
              </>
            )}
            {/* Labels */}
            <Callout x={152} y={84} tx={116} ty={70} anchor="end" text="Cell Wall" textColor={text} lineColor="#22C55E" bg={bg} show={showLabels} />
            <Callout x={228} y={142} tx={116} ty={138} anchor="end" text="Nucleus" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={210} y={246} tx={116} ty={246} anchor="end" text="Chloroplast" textColor={text} lineColor="#4ADE80" bg={bg} show={showLabels} />
            <Callout x={356} y={182} tx={516} ty={182} anchor="start" text="Central Vacuole" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
            <Callout x={266} y={276} tx={516} ty={296} anchor="start" text="Mitochondrion" textColor={text} lineColor="#FBBF24" bg={bg} show={showLabels} />
            {!simple && (
              <>
                <Callout x={165} y={114} tx={116} ty={104} anchor="end" text="Cell Membrane" textColor={text} lineColor="#4ADE80" bg={bg} show={showLabels} />
                <Callout x={228} y={148} tx={116} ty={174} anchor="end" text="Nucleolus" textColor={text} lineColor="#A78BFA" bg={bg} show={showLabels} />
                <Callout x={224} y={204} tx={116} ty={208} anchor="end" text="Endoplasmic Reticulum" textColor={text} lineColor="#A78BFA" bg={bg} show={showLabels} />
                <Callout x={352} y={84} tx={516} ty={84} anchor="start" text="Golgi Apparatus" textColor={text} lineColor="#F472B6" bg={bg} show={showLabels} />
                <Callout x={446} y={178} tx={516} ty={134} anchor="start" text="Ribosomes" textColor={text} lineColor="#F59E0B" bg={bg} show={showLabels} />
                <Callout x={422} y={240} tx={516} ty={240} anchor="start" text="Cytoplasm" textColor={text} lineColor={muted} bg={bg} show={showLabels} />
              </>
            )}
          </g>
        );

      case 'animal_cell':
        return (
          <g>
            <ellipse cx="320" cy="186" rx="168" ry="132" fill={isDark ? '#1E1B4B' : '#EEF2FF'} stroke="#8B5CF6" strokeWidth={4} />
            <circle cx="290" cy="176" r="46" fill={isDark ? '#4C1D95' : '#DDD6FE'} stroke="#A78BFA" strokeWidth={2.5} />
            <circle cx="290" cy="176" r="16" fill="#7C3AED" />
            <g transform="translate(404, 150) rotate(22)"><ellipse rx="28" ry="13" fill="#B45309" stroke="#FBBF24" strokeWidth={2} /><path d="M-16 0 L-8 -5 L0 5 L8 -5 L15 3" fill="none" stroke="#FEF3C7" strokeWidth={1.8} /></g>
            <g transform="translate(242, 260) rotate(-14)"><ellipse rx="24" ry="11" fill="#B45309" stroke="#FBBF24" strokeWidth={2} /><path d="M-14 0 L-6 -4 L2 4 L10 -4" fill="none" stroke="#FEF3C7" strokeWidth={1.8} /></g>
            <circle cx="388" cy="242" r="14" fill="#0D9488" stroke="#2DD4BF" strokeWidth={2} />
            {!simple && (
              <>
                <path d="M235 162 C215 180 220 225 256 232 M224 176 C206 196 212 238 248 242" fill="none" stroke="#38BDF8" strokeWidth={3} strokeLinecap="round" />
                <path d="M352 104 C372 96 392 98 408 108 M356 116 C374 110 390 112 402 120" fill="none" stroke="#F472B6" strokeWidth={3} strokeLinecap="round" />
                <rect x="338" y="216" width="12" height="22" rx="3" fill="#F59E0B" />
                <rect x="352" y="224" width="22" height="12" rx="3" fill="#F59E0B" />
              </>
            )}
            <Callout x={156} y={142} tx={112} ty={110} anchor="end" text="Cell Membrane" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={290} y={156} tx={112} ty={168} anchor="end" text="Nucleus" textColor={text} lineColor="#A78BFA" bg={bg} show={showLabels} />
            <Callout x={408} y={150} tx={520} ty={150} anchor="start" text="Mitochondrion" textColor={text} lineColor="#FBBF24" bg={bg} show={showLabels} />
            <Callout x={388} y={242} tx={520} ty={242} anchor="start" text="Lysosome" textColor={text} lineColor="#2DD4BF" bg={bg} show={showLabels} />
            {!simple && (
              <>
                <Callout x={232} y={222} tx={112} ty={222} anchor="end" text="Rough ER" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
                <Callout x={392} y={108} tx={520} ty={98} anchor="start" text="Golgi Apparatus" textColor={text} lineColor="#F472B6" bg={bg} show={showLabels} />
                <Callout x={360} y={230} tx={520} ty={286} anchor="start" text="Centrosome" textColor={text} lineColor="#F59E0B" bg={bg} show={showLabels} />
              </>
            )}
          </g>
        );

      case 'electrical_circuit':
        return (
          <g>
            {/* Closed rectangular loop */}
            <rect x="130" y="96" width="380" height="190" rx="14" fill="none" stroke={isDark ? '#38BDF8' : '#0284C7'} strokeWidth={3.5} />
            {/* Battery on left wire */}
            <rect x="116" y="158" width="28" height="66" fill={bg} />
            <line x1="108" y1="176" x2="152" y2="176" stroke="#F59E0B" strokeWidth={4} />
            <line x1="118" y1="194" x2="142" y2="194" stroke="#F59E0B" strokeWidth={2.5} />
            <line x1="108" y1="208" x2="152" y2="208" stroke="#F59E0B" strokeWidth={4} />
            <line x1="118" y1="224" x2="142" y2="224" stroke="#F59E0B" strokeWidth={2.5} />
            <text x="98" y="170" fill="#F59E0B" fontSize="14" fontWeight="700">+</text>
            <text x="98" y="232" fill={muted} fontSize="14" fontWeight="700">−</text>
            {/* Switch on top left */}
            <rect x="198" y="84" width="66" height="24" fill={bg} />
            <circle cx="204" cy="96" r="4.5" fill={text} />
            <circle cx="258" cy="96" r="4.5" fill={text} />
            <line x1="204" y1="96" x2="252" y2="74" stroke="#10B981" strokeWidth={3} strokeLinecap="round" />
            {/* Ammeter in series (top right) */}
            <circle cx="388" cy="96" r="22" fill={panel} stroke="#8B5CF6" strokeWidth={3} />
            <text x="388" y="102" textAnchor="middle" fill="#8B5CF6" fontSize="15" fontWeight="700">A</text>
            {/* Resistor (bottom wire) */}
            <rect x="268" y="270" width="110" height="32" fill={bg} />
            <polyline points="270,286 282,272 296,300 310,272 324,300 338,272 352,300 366,272 376,286" fill="none" stroke="#F43F5E" strokeWidth={3.2} strokeLinejoin="round" />
            {/* Lamp on right wire */}
            <circle cx="510" cy="191" r="24" fill={isDark ? '#422006' : '#FEF9C3'} stroke="#EAB308" strokeWidth={3} />
            <path d="M496 177 L524 205 M524 177 L496 205" stroke="#EAB308" strokeWidth={2.5} />
            {/* Voltmeter in parallel across resistor */}
            {!simple && (
              <g>
                <polyline points="248,286 248,334 398,334 398,286" fill="none" stroke="#22D3EE" strokeWidth={2.2} strokeDasharray="5 3" />
                <circle cx="323" cy="334" r="18" fill={panel} stroke="#22D3EE" strokeWidth={2.6} />
                <text x="323" y="339" textAnchor="middle" fill="#06B6D4" fontSize="14" fontWeight="700">V</text>
              </g>
            )}
            {/* Current arrows */}
            <polygon points="325,90 338,96 325,102" fill="#38BDF8" />
            <polygon points="205,280 192,286 205,292" fill="#38BDF8" />
            {/* Labels */}
            {showLabels && (
              <>
                <text x="86" y="200" textAnchor="end" fill={text} fontSize="12" fontWeight="600">Battery</text>
                <text x="86" y="216" textAnchor="end" fill={muted} fontSize="11">(V = 12 V)</text>
                <text x="230" y="64" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Switch</text>
                <text x="388" y="62" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Ammeter (Series)</text>
                <text x="546" y="188" fill={text} fontSize="12" fontWeight="600">Lamp</text>
                <text x="546" y="204" fill={muted} fontSize="11">(Load)</text>
                <text x="323" y="260" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Resistor (R)</text>
                {!simple && (
                  <>
                    <text x="323" y="366" textAnchor="middle" fill="#06B6D4" fontSize="11.5" fontWeight="600">Voltmeter (Parallel)</text>
                    <text x="323" y="142" textAnchor="middle" fill={muted} fontSize="12.5" fontWeight="600">Ohm’s Law: V = I · R</text>
                    <text x="323" y="160" textAnchor="middle" fill="#38BDF8" fontSize="11">→ Conventional Current (I) →</text>
                  </>
                )}
              </>
            )}
          </g>
        );

      case 'photosynthesis':
        return (
          <g>
            {/* Chloroplast outline */}
            <rect x="130" y="76" width="380" height="232" rx="48" fill={isDark ? '#052E16' : '#ECFDF5'} stroke="#16A34A" strokeWidth={4} />
            {/* Light Reactions box */}
            <rect x="164" y="114" width="136" height="156" rx="18" fill={isDark ? '#14532D' : '#BBF7D0'} stroke="#22C55E" strokeWidth={2.2} />
            {[146, 172, 198, 224].map((y) => (
              <rect key={y} x="190" y={y} width="84" height="16" rx="8" fill="#15803D" stroke="#4ADE80" strokeWidth={1.2} />
            ))}
            {/* Calvin Cycle */}
            <circle cx="420" cy="192" r="66" fill={isDark ? '#1E3A8A' : '#DBEAFE'} stroke="#38BDF8" strokeWidth={2.6} strokeDasharray="10 4" />
            <path d="M402 152 A42 42 0 1 1 384 216" fill="none" stroke="#38BDF8" strokeWidth={3} />
            <polygon points="380,210 382,224 394,216" fill="#38BDF8" />
            {/* Sunlight */}
            <path d="M180 34 L208 104" stroke="#F59E0B" strokeWidth={3.5} strokeDasharray="6 3" />
            <polygon points="200,98 212,112 214,94" fill="#F59E0B" />
            {/* H2O in / O2 out */}
            <path d="M62 192 L156 192" stroke="#38BDF8" strokeWidth={3} />
            <polygon points="150,186 164,192 150,198" fill="#38BDF8" />
            <path d="M232 272 L232 332" stroke="#F43F5E" strokeWidth={3} />
            <polygon points="226,324 232,338 238,324" fill="#F43F5E" />
            {/* ATP & NADPH bridge */}
            <path d="M300 172 L352 172" stroke="#A78BFA" strokeWidth={3} />
            <polygon points="344,166 356,172 344,178" fill="#A78BFA" />
            {/* CO2 in / Glucose out */}
            <path d="M420 34 L420 120" stroke={muted} strokeWidth={3} />
            <polygon points="414,114 420,126 426,114" fill={muted} />
            <path d="M420 260 L420 332" stroke="#10B981" strokeWidth={3} />
            <polygon points="414,324 420,338 426,324" fill="#10B981" />
            {showLabels && (
              <>
                <text x="176" y="26" textAnchor="middle" fill="#F59E0B" fontSize="12" fontWeight="700">Sunlight</text>
                <text x="56" y="186" textAnchor="end" fill="#38BDF8" fontSize="12" fontWeight="700">H₂O</text>
                <text x="232" y="138" textAnchor="middle" fill={isDark ? '#DCFCE7' : '#14532D'} fontSize="11.5" fontWeight="700">Light Reactions</text>
                <text x="232" y="256" textAnchor="middle" fill={isDark ? '#DCFCE7' : '#14532D'} fontSize="10.5">(Thylakoids)</text>
                <text x="232" y="356" textAnchor="middle" fill="#F43F5E" fontSize="12" fontWeight="700">O₂ Released</text>
                <text x="326" y="160" textAnchor="middle" fill="#A78BFA" fontSize="11" fontWeight="700">ATP</text>
                <text x="326" y="190" textAnchor="middle" fill="#A78BFA" fontSize="10.5" fontWeight="600">NADPH</text>
                <text x="420" y="26" textAnchor="middle" fill={text} fontSize="12" fontWeight="700">CO₂ In</text>
                <text x="420" y="188" textAnchor="middle" fill={text} fontSize="12" fontWeight="700">Calvin Cycle</text>
                <text x="420" y="206" textAnchor="middle" fill={muted} fontSize="10.5">(Stroma)</text>
                <text x="420" y="356" textAnchor="middle" fill="#10B981" fontSize="12" fontWeight="700">Glucose (C₆H₁₂O₆)</text>
                {!simple && (
                  <text x="320" y="64" textAnchor="middle" fill={muted} fontSize="11.5">
                    6CO₂ + 6H₂O + Light → C₆H₁₂O₆ + 6O₂
                  </text>
                )}
              </>
            )}
          </g>
        );

      case 'neural_network': {
        const layers = simple
          ? [
              { x: 140, ys: [125, 190, 255], color: '#38BDF8', label: 'Input' },
              { x: 320, ys: [110, 190, 270], color: '#8B5CF6', label: 'Hidden' },
              { x: 500, ys: [152, 228], color: '#10B981', label: 'Output' },
            ]
          : [
              { x: 120, ys: [110, 190, 270], color: '#38BDF8', label: 'Input Layer' },
              { x: 260, ys: [84, 154, 224, 294], color: '#8B5CF6', label: 'Hidden 1' },
              { x: 400, ys: [84, 154, 224, 294], color: '#A855F7', label: 'Hidden 2' },
              { x: 530, ys: [148, 232], color: '#10B981', label: 'Output Layer' },
            ];
        return (
          <g>
            {/* Weighted edges */}
            {layers.slice(0, -1).map((layer, li) => {
              const next = layers[li + 1];
              return layer.ys.flatMap((y1, i) =>
                next.ys.map((y2, j) => (
                  <line
                    key={`${li}-${i}-${j}`}
                    x1={layer.x}
                    y1={y1}
                    x2={next.x}
                    y2={y2}
                    stroke={isDark ? '#475569' : '#CBD5E1'}
                    strokeWidth={(i + j) % 3 === 0 ? 2 : 1.1}
                    opacity={0.75}
                  />
                ))
              );
            })}
            {/* Nodes */}
            {layers.map((layer, li) => (
              <g key={li}>
                {layer.ys.map((y, ni) => (
                  <g key={ni}>
                    <circle cx={layer.x} cy={y} r={19} fill={bg} stroke={layer.color} strokeWidth={3} />
                    <circle cx={layer.x} cy={y} r={11} fill={layer.color} opacity={0.28} />
                    {showLabels && (
                      <text x={layer.x} y={y + 4} textAnchor="middle" fill={text} fontSize="10.5" fontWeight="700">
                        {li === 0 ? `x${ni + 1}` : li === layers.length - 1 ? `ŷ${ni + 1}` : `h${ni + 1}`}
                      </text>
                    )}
                  </g>
                ))}
                {showLabels && (
                  <text x={layer.x} y="340" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">
                    {layer.label}
                  </text>
                )}
              </g>
            ))}
            {showLabels && (
              <>
                <text x="325" y="34" textAnchor="middle" fill="#38BDF8" fontSize="12" fontWeight="600">
                  → Forward Pass: z = σ(W · x + b) →
                </text>
                {!simple && (
                  <text x="325" y="364" textAnchor="middle" fill="#F59E0B" fontSize="11.5" fontWeight="600">
                    ← Backpropagation updates weights (W) from Loss gradient ←
                  </text>
                )}
              </>
            )}
          </g>
        );
      }

      case 'water_cycle':
        return (
          <g>
            <circle cx="96" cy="72" r="30" fill="#F59E0B" />
            <ellipse cx="260" cy="86" rx="54" ry="24" fill={isDark ? '#475569' : '#E2E8F0'} />
            <ellipse cx="470" cy="84" rx="64" ry="26" fill={isDark ? '#334155' : '#CBD5E1'} />
            <path d="M20 264 L340 264 L390 198 L465 130 L560 222 L620 264 L620 350 L20 350 Z" fill={isDark ? '#1E293B' : '#E5E7EB'} />
            <rect x="20" y="274" width="320" height="76" fill="#0284C7" opacity={0.85} />
            <path d="M120 268 L120 156 M160 268 L160 150 M200 268 L200 156" stroke="#38BDF8" strokeWidth={2.5} strokeDasharray="6 4" />
            <path d="M446 116 L446 184 M474 116 L474 198 M502 116 L502 184" stroke="#60A5FA" strokeWidth={2.5} strokeDasharray="5 4" />
            <path d="M430 228 L345 270" stroke="#38BDF8" strokeWidth={3.5} />
            {showLabels && (
              <>
                <text x="96" y="122" textAnchor="middle" fill="#F59E0B" fontSize="12" fontWeight="600">Solar Heat</text>
                <text x="160" y="220" textAnchor="middle" fill="#BAE6FD" fontSize="12" fontWeight="600">Evaporation</text>
                <text x="260" y="52" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Condensation</text>
                <text x="472" y="48" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Precipitation</text>
                <text x="380" y="256" fill="#38BDF8" fontSize="12" fontWeight="600">Runoff</text>
                <text x="500" y="314" textAnchor="middle" fill={muted} fontSize="12" fontWeight="600">Groundwater / Infiltration</text>
              </>
            )}
          </g>
        );

      case 'human_eye':
        return (
          <g>
            <circle cx="320" cy="186" r="110" fill={isDark ? '#1E293B' : '#F8FAFC'} stroke={stroke} strokeWidth={3.5} />
            <path d="M214 146 C188 168 188 204 214 226" fill="none" stroke="#38BDF8" strokeWidth={4.5} />
            <ellipse cx="238" cy="186" rx="14" ry="42" fill={isDark ? '#0C4A6E' : '#BAE6FD'} stroke="#38BDF8" strokeWidth={2.5} />
            <rect x="218" y="132" width="8" height="32" rx="4" fill="#8B5CF6" />
            <rect x="218" y="208" width="8" height="32" rx="4" fill="#8B5CF6" />
            <path d="M358 84 C432 114 432 258 358 288" fill="none" stroke="#F43F5E" strokeWidth={5} />
            <path d="M428 176 L510 176 L510 196 L428 196 Z" fill="#F59E0B" opacity={0.85} />
            <line x1="110" y1="158" x2="416" y2="186" stroke="#FBBF24" strokeWidth={1.8} strokeDasharray="5 3" />
            <line x1="110" y1="214" x2="416" y2="186" stroke="#FBBF24" strokeWidth={1.8} strokeDasharray="5 3" />
            <Callout x={198} y={168} tx={118} ty={114} anchor="end" text="Cornea" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
            <Callout x={222} y={142} tx={118} ty={146} anchor="end" text="Iris & Pupil" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={238} y={208} tx={118} ty={254} anchor="end" text="Lens" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
            <Callout x={414} y={142} tx={516} ty={124} anchor="start" text="Retina" textColor={text} lineColor="#F43F5E" bg={bg} show={showLabels} />
            <Callout x={472} y={186} tx={516} ty={200} anchor="start" text="Optic Nerve" textColor={text} lineColor="#F59E0B" bg={bg} show={showLabels} />
          </g>
        );

      case 'bohr_atom':
        return (
          <g>
            <circle cx="320" cy="184" r="126" fill="none" stroke="#38BDF8" strokeWidth={1.8} strokeDasharray="6 4" />
            <circle cx="320" cy="184" r="76" fill="none" stroke="#8B5CF6" strokeWidth={1.8} strokeDasharray="6 4" />
            <circle cx="320" cy="184" r="24" fill="#DC2626" opacity={0.9} />
            {[[320, 108], [320, 260]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="7" fill="#A78BFA" />
            ))}
            {[[320, 58], [446, 184], [320, 310], [194, 184]].map(([cx, cy], i) => (
              <circle key={i} cx={cx} cy={cy} r="7" fill="#38BDF8" />
            ))}
            {showLabels && (
              <>
                <text x="320" y="188" textAnchor="middle" fill="#FFFFFF" fontSize="11" fontWeight="700">6p⁺ 6n⁰</text>
                <Callout x={320} y={184} tx={472} ty={268} anchor="start" text="Nucleus" textColor={text} lineColor="#F87171" bg={bg} show={showLabels} />
                <Callout x={320} y={108} tx={472} ty={110} anchor="start" text="K-Shell (n=1, 2e⁻)" textColor={text} lineColor="#A78BFA" bg={bg} show={showLabels} />
                <Callout x={446} y={184} tx={472} ty={184} anchor="start" text="L-Shell (n=2, 4e⁻)" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
              </>
            )}
          </g>
        );

      case 'dna_helix':
        return (
          <g>
            {Array.from({ length: 12 }, (_, i) => {
              const y = 52 + i * 24;
              const phase = i * 0.65;
              const x1 = 320 + Math.sin(phase) * 95;
              const x2 = 320 - Math.sin(phase) * 95;
              const pairColor = i % 2 === 0 ? '#10B981' : '#F59E0B';
              return (
                <g key={i}>
                  <line x1={x1} y1={y} x2={x2} y2={y} stroke={pairColor} strokeWidth={4} opacity={0.85} />
                  <circle cx={x1} cy={y} r={6} fill="#8B5CF6" />
                  <circle cx={x2} cy={y} r={6} fill="#38BDF8" />
                </g>
              );
            })}
            <Callout x={228} y={100} tx={146} ty={100} anchor="end" text="Sugar-Phosphate (5′→3′)" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={412} y={196} tx={482} ty={196} anchor="start" text="Antiparallel Strand (3′→5′)" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
            <Callout x={320} y={124} tx={482} ty={124} anchor="start" text="A–T / G–C Base Pairs" textColor={text} lineColor="#10B981" bg={bg} show={showLabels} />
          </g>
        );

      case 'respiratory_alveoli':
        return (
          <g>
            <path d="M296 42 L344 42 L344 120 C424 136 458 214 420 278 C382 340 258 340 220 278 C182 214 216 136 296 120 Z" fill={isDark ? '#312E81' : '#EDE9FE'} stroke="#8B5CF6" strokeWidth={4} />
            <path d="M168 258 C230 356 410 356 472 258" fill="none" stroke="#DC2626" strokeWidth={18} opacity={0.78} />
            <path d="M295 250 L295 304" stroke="#38BDF8" strokeWidth={3} />
            <polygon points="289,298 295,310 301,298" fill="#38BDF8" />
            <path d="M350 306 L350 254" stroke="#F43F5E" strokeWidth={3} />
            <polygon points="344,260 350,248 356,260" fill="#F43F5E" />
            {showLabels && (
              <>
                <text x="320" y="196" textAnchor="middle" fill={text} fontSize="14" fontWeight="700">Alveolus</text>
                <text x="274" y="276" textAnchor="end" fill="#38BDF8" fontSize="12" fontWeight="700">O₂ → Blood</text>
                <text x="366" y="276" textAnchor="start" fill="#F43F5E" fontSize="12" fontWeight="700">CO₂ → Exhaled</text>
                <Callout x={344} y={76} tx={472} ty={76} anchor="start" text="Bronchiole" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
                <Callout x={436} y={294} tx={482} ty={316} anchor="start" text="Capillary" textColor={text} lineColor="#DC2626" bg={bg} show={showLabels} />
              </>
            )}
          </g>
        );

      case 'neuron_synapse':
        return (
          <g>
            {/* Soma */}
            <circle cx="152" cy="186" r="44" fill={isDark ? '#312E81' : '#EDE9FE'} stroke="#8B5CF6" strokeWidth={3} />
            <circle cx="152" cy="186" r="16" fill="#6D28D9" />
            {/* Dendrites */}
            <path d="M114 164 L68 122 M108 186 L56 186 M116 212 L68 252" stroke="#8B5CF6" strokeWidth={3.5} strokeLinecap="round" />
            {/* Axon */}
            <line x1="196" y1="186" x2="500" y2="186" stroke="#38BDF8" strokeWidth={6} />
            {/* Myelin Sheaths */}
            {[232, 316, 400].map((x) => (
              <rect key={x} x={x} y="166" width="66" height="40" rx="16" fill="#0284C7" opacity={0.85} stroke="#BAE6FD" strokeWidth={2} />
            ))}
            {/* Terminals */}
            <path d="M500 186 L556 146 M500 186 L566 186 M500 186 L556 226" stroke="#10B981" strokeWidth={3.5} strokeLinecap="round" />
            <Callout x={78} y={132} tx={116} ty={90} anchor="start" text="Dendrites" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={152} y={230} tx={152} ty={274} anchor="middle" text="Cell Body (Soma)" textColor={text} lineColor="#8B5CF6" bg={bg} show={showLabels} />
            <Callout x={265} y={166} tx={265} ty={114} anchor="middle" text="Myelin Sheath" textColor={text} lineColor="#38BDF8" bg={bg} show={showLabels} />
            <Callout x={392} y={196} tx={392} ty={274} anchor="middle" text="Node of Ranvier" textColor={text} lineColor={muted} bg={bg} show={showLabels} />
            <Callout x={556} y={146} tx={548} ty={104} anchor="end" text="Axon Terminals" textColor={text} lineColor="#10B981" bg={bg} show={showLabels} />
          </g>
        );

      case 'four_stroke_engine': {
        const phases = [
          { name: '1. Intake', pistonY: 224, fill: '#38BDF8', inOpen: true, exOpen: false, spark: false },
          { name: '2. Compression', pistonY: 146, fill: '#F59E0B', inOpen: false, exOpen: false, spark: false },
          { name: '3. Power', pistonY: 210, fill: '#EF4444', inOpen: false, exOpen: false, spark: true },
          { name: '4. Exhaust', pistonY: 146, fill: '#64748B', inOpen: false, exOpen: true, spark: false },
        ];
        return (
          <g>
            {phases.map((ph, idx) => {
              const ox = 36 + idx * 146;
              return (
                <g key={ph.name} transform={`translate(${ox}, 0)`}>
                  <rect x="0" y="96" width="120" height="176" rx="8" fill={panel} stroke={stroke} strokeWidth={2.5} />
                  <rect x="6" y="102" width="108" height={ph.pistonY - 102} fill={ph.fill} opacity={0.35} />
                  <rect x="8" y={ph.pistonY} width="104" height="36" rx="4" fill={isDark ? '#475569' : '#94A3B8'} stroke={stroke} strokeWidth={1.8} />
                  <line x1="60" y1={ph.pistonY + 36} x2="60" y2="306" stroke={stroke} strokeWidth={6} strokeLinecap="round" />
                  <circle cx="60" cy="306" r="14" fill="none" stroke={stroke} strokeWidth={3} />
                  <rect x="52" y="72" width="16" height="26" fill={ph.spark ? '#FACC15' : muted} />
                  {ph.spark && <polygon points="60,98 52,118 68,118" fill="#FACC15" />}
                  {showLabels && (
                    <text x="60" y="346" textAnchor="middle" fill={text} fontSize="11.5" fontWeight="700">
                      {ph.name}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      }

      case 'solar_system_2d': {
        const planets = [
          { r: 58, col: '#94A3B8', size: 5, name: 'Mercury', a: -0.6 },
          { r: 84, col: '#F59E0B', size: 8, name: 'Venus', a: 0.4 },
          { r: 112, col: '#3B82F6', size: 9, name: 'Earth', a: 1.5 },
          { r: 140, col: '#EF4444', size: 7, name: 'Mars', a: 2.3 },
          { r: 186, col: '#D97706', size: 17, name: 'Jupiter', a: -2.2 },
          { r: 230, col: '#EAB308', size: 14, name: 'Saturn', a: -0.2 },
          { r: 266, col: '#06B6D4', size: 10, name: 'Uranus', a: 2.9 },
          { r: 296, col: '#2563EB', size: 10, name: 'Neptune', a: 0.9 },
        ];
        return (
          <g>
            <circle cx="320" cy="186" r="24" fill="#F59E0B" />
            {planets.map((p) => {
              const cx = 320 + p.r * Math.cos(p.a);
              const cy = 186 + p.r * 0.52 * Math.sin(p.a);
              return (
                <g key={p.name}>
                  <ellipse cx="320" cy="186" rx={p.r} ry={p.r * 0.52} fill="none" stroke={isDark ? '#334155' : '#CBD5E1'} strokeWidth={1.2} />
                  <circle cx={cx} cy={cy} r={p.size} fill={p.col} />
                  {showLabels && (
                    <text x={cx} y={cy - p.size - 5} textAnchor="middle" fill={text} fontSize="10" fontWeight="600">
                      {p.name}
                    </text>
                  )}
                </g>
              );
            })}
          </g>
        );
      }

      case 'tectonic_plates':
        return (
          <g>
            <rect x="20" y="210" width="600" height="140" fill={isDark ? '#7C2D12' : '#FDBA74'} opacity={0.55} />
            <path d="M20 170 L280 170 L390 310 L350 326 L260 202 L20 202 Z" fill={isDark ? '#334155' : '#64748B'} />
            <path d="M280 154 L420 120 L620 152 L620 208 L296 208 Z" fill={isDark ? '#0F766E' : '#86EFAC'} stroke={stroke} strokeWidth={2} />
            <path d="M20 150 L280 150 L280 170 L20 170 Z" fill="#0284C7" opacity={0.75} />
            <polygon points="418,122 448,74 478,122" fill="#78716C" />
            <polygon points="442,74 448,54 454,74" fill="#EF4444" />
            {showLabels && (
              <>
                <text x="148" y="138" textAnchor="middle" fill="#38BDF8" fontSize="12" fontWeight="600">Oceanic Plate</text>
                <text x="530" y="140" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Continental Plate</text>
                <text x="448" y="44" textAnchor="middle" fill="#EF4444" fontSize="12" fontWeight="600">Volcanic Arc</text>
                <text x="242" y="276" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Subduction Zone</text>
                <text x="506" y="302" textAnchor="middle" fill={text} fontSize="12" fontWeight="600">Mantle Convection</text>
              </>
            )}
          </g>
        );
    }
  };

  return (
    <svg
      ref={svgRef}
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 640 374"
      className="w-full h-auto max-w-[740px] mx-auto rounded-xl border border-slate-200 dark:border-slate-800"
      style={{ background: bg }}
      role="img"
      aria-label={block.altText}
    >
      <rect x="0" y="0" width="640" height="374" fill={bg} />
      {renderTemplate()}
    </svg>
  );
};
