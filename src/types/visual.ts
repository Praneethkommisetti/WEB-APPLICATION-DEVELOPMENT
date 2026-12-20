export type VisualTemplateId =
  | 'human_heart'
  | 'plant_cell'
  | 'animal_cell'
  | 'electrical_circuit'
  | 'photosynthesis'
  | 'neural_network'
  | 'water_cycle'
  | 'human_eye'
  | 'bohr_atom'
  | 'dna_helix'
  | 'respiratory_alveoli'
  | 'neuron_synapse'
  | 'four_stroke_engine'
  | 'solar_system_2d'
  | 'tectonic_plates';

export type ChemistryMoleculeId =
  | 'benzene'
  | 'water'
  | 'methane'
  | 'ethanol'
  | 'carbon_dioxide'
  | 'ammonia'
  | 'glucose'
  | 'sulfuric_acid'
  | 'caffeine';

export type EducationalAnimationId =
  | 'heart_circulation'
  | 'planetary_motion'
  | 'wave_propagation'
  | 'sorting_algorithms'
  | 'neural_forward'
  | 'molecular_motion'
  | 'four_stroke_engine';

export type ThreeDModelId =
  | 'solar_system'
  | 'atom_bohr'
  | 'dna_helix'
  | 'molecule_ch4'
  | 'molecule_h2o'
  | 'molecule_benzene';

export interface VisualBase {
  id: string;
  title: string;
  subject: string;
  altText: string;
  caption?: string;
  explanation?: string;
  simplified?: boolean;
  conceptualNote?: string;
  keyLabels?: string[];
}

export interface MermaidVisualBlock extends VisualBase {
  kind: 'mermaid';
  diagramType: 'flowchart' | 'mindmap' | 'sequence' | 'class' | 'state' | 'er' | 'architecture';
  code: string;
  simplifiedCode?: string;
}

export interface SvgTemplateVisualBlock extends VisualBase {
  kind: 'svg_template';
  templateId: VisualTemplateId;
  highlightPart?: string;
}

export interface SvgCustomVisualBlock extends VisualBase {
  kind: 'svg_custom';
  svg: string;
}

export interface MathEquationSeries {
  expression: string;
  label: string;
  color?: string;
}

export interface MathGraphVisualBlock extends VisualBase {
  kind: 'math_graph';
  graphType: 'function' | 'derivative' | 'integral' | 'distribution' | 'bar' | 'scatter';
  equations: MathEquationSeries[];
  xMin: number;
  xMax: number;
  yMin?: number;
  yMax?: number;
  xLabel: string;
  yLabel: string;
  integralRange?: [number, number];
  tangentAt?: number;
  distribution?: {
    kind: 'normal' | 'binomial';
    mean?: number;
    stdDev?: number;
    n?: number;
    p?: number;
  };
  dataPoints?: {
    labels?: string[];
    values: number[];
    xs?: number[];
    datasetLabel?: string;
  };
}

export interface ChemAtom {
  id: string;
  symbol: string;
  x: number;
  y: number;
  charge?: string;
}

export interface ChemBond {
  from: string;
  to: string;
  order: 1 | 2 | 3 | 'aromatic';
}

export interface ChemistryVisualBlock extends VisualBase {
  kind: 'chemistry';
  moleculeId?: ChemistryMoleculeId;
  formula?: string;
  iupacName?: string;
  geometry?: string;
  bondAngle?: string;
  aromaticRing?: boolean;
  atoms?: ChemAtom[];
  bonds?: ChemBond[];
}

export interface AnimationVisualBlock extends VisualBase {
  kind: 'animation';
  animationId: EducationalAnimationId;
  params?: {
    amplitude?: number;
    frequency?: number;
    temperature?: number;
    algorithm?: 'bubble' | 'selection' | 'insertion';
  };
}

export interface ThreeDModelVisualBlock extends VisualBase {
  kind: 'model_3d';
  modelId: ThreeDModelId;
}

export interface VisualNoticeBlock extends VisualBase {
  kind: 'notice';
  message: string;
  fallbackSuggestion?: string;
}

export type VisualBlock =
  | MermaidVisualBlock
  | SvgTemplateVisualBlock
  | SvgCustomVisualBlock
  | MathGraphVisualBlock
  | ChemistryVisualBlock
  | AnimationVisualBlock
  | ThreeDModelVisualBlock
  | VisualNoticeBlock;

export interface SavedVisual {
  id: string;
  savedAt: string;
  sourceConversationId?: string;
  block: VisualBlock;
}
