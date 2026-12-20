import type {
  ChemistryMoleculeId,
  EducationalAnimationId,
  ThreeDModelId,
  VisualBlock,
  VisualTemplateId,
} from '../types/visual';

export type VisualEngineHint =
  | 'mermaid'
  | 'svg_template'
  | 'svg_custom'
  | 'math_graph'
  | 'chemistry'
  | 'animation'
  | 'model_3d'
  | 'auto';

export interface VisualIntentResult {
  wantsVisual: boolean;
  isSimplifyRequest: boolean;
  isExplainPreviousVisual: boolean;
  isImageGenerationRequest: boolean;
  engineHint: VisualEngineHint;
  templateId?: VisualTemplateId;
  moleculeId?: ChemistryMoleculeId;
  animationId?: EducationalAnimationId;
  modelId?: ThreeDModelId;
  mermaidType?: 'flowchart' | 'mindmap' | 'sequence' | 'class' | 'state' | 'er' | 'architecture';
  requestedTopic: string;
}

const EXPLICIT_VISUAL_PATTERNS: RegExp[] = [
  /\b(draw|sketch|illustrate|diagram|plot|graph|chart|visualiz\w*|flowchart|mind\s*map|sequence diagram|state diagram|er diagram|class diagram|architecture diagram|block diagram)\b/i,
  /\b(show|give|create|generate|make|build|display|render)\s+(?:me\s+)?(?:a|an|the)?\s*(?:simple|labelled|labeled|detailed|interactive|3d|animated)?\s*(diagram|graph|plot|chart|flowchart|mind\s*map|illustration|structure|model|animation|simulation|circuit|cross[- ]section|schematic)\b/i,
  /\bexplain\s+(?:this|that|it|the\s+previous\s+answer|the\s+above)?\s*(?:visually|with\s+a\s+diagram|using\s+a\s+diagram|with\s+a\s+graph|with\s+an?\s+animation|with\s+a\s+flowchart|with\s+a\s+mind\s*map)\b/i,
  /\bshow\s+(?:me\s+)?(?:the\s+)?(?:chemical\s+)?structure\s+of\b/i,
  /\bplot\s+(?:y\s*=|f\s*\(|sin|cos|tan|e\^|exp|log|ln|x\^|\d*x)/i,
  /\b(?:sine|cosine|tangent)\s+wave\b/i,
  /\bnormal\s+distribution\b|\bbell\s+curve\b|\bbinomial\s+distribution\b/i,
  /\b3d\s+(?:model|view|visualization|simulation)\b/i,
  /\bsimulat(?:e|ion)\b|\banimat(?:e|ion|ed)\b/i,
  /\bmake\s+(?:the\s+|this\s+|that\s+)?diagram\s+simpler\b/i,
  /\bsimplify\s+(?:the\s+|this\s+|that\s+)?(?:previous\s+)?(?:diagram|visual|chart|graph|illustration)\b/i,
];

const SIMPLIFY_PATTERNS: RegExp[] = [
  /\bmake\s+(?:the\s+|this\s+|that\s+|it\s+)?(?:diagram\s+|visual\s+|chart\s+|graph\s+)?simpler\b/i,
  /\bsimplify\s+(?:the\s+|this\s+|that\s+)?(?:previous\s+)?(?:diagram|visual|chart|graph|illustration)\b/i,
  /\bsimpler\s+(?:version\s+of\s+)?(?:the\s+|this\s+)?diagram\b/i,
  /\breduce\s+(?:the\s+)?labels\b/i,
];

const EXPLAIN_PREVIOUS_VISUAL_PATTERNS: RegExp[] = [
  /\bexplain\s+(?:the\s+|this\s+|that\s+)?(?:previous\s+)?(?:diagram|visual|graph|chart|flowchart|mind\s*map|animation|model|structure|illustration)\b/i,
  /\bwalk\s+(?:me\s+)?through\s+(?:the\s+|this\s+)?(?:diagram|flowchart|graph|chart|animation)\b/i,
];

const IMAGE_GEN_PATTERNS: RegExp[] = [
  /\b(photorealistic|oil painting|watercolor|portrait photo|generate an image|create a picture|render a photo)\b/i,
];

const TEMPLATE_MATCHERS: Array<{ id: VisualTemplateId; pattern: RegExp }> = [
  { id: 'human_heart', pattern: /\b(human\s+heart|heart\s+anatomy|heart\s+diagram|cardiac\s+chambers|ventricle.*atrium)\b/i },
  { id: 'plant_cell', pattern: /\bplant\s+cell\b/i },
  { id: 'animal_cell', pattern: /\banimal\s+cell\b/i },
  { id: 'electrical_circuit', pattern: /\b(electrical\s+circuit|simple\s+circuit|electric\s+circuit|dc\s+circuit|series\s+circuit|ohm'?s\s+law\s+circuit|circuit\s+diagram)\b/i },
  { id: 'photosynthesis', pattern: /\bphotosynthesis\b/i },
  { id: 'neural_network', pattern: /\b(neural\s+network|deep\s+learning\s+architecture|mlp\s+architecture|perceptron\s+layers?)\b/i },
  { id: 'water_cycle', pattern: /\b(water\s+cycle|hydrological?\s+cycle)\b/i },
  { id: 'human_eye', pattern: /\bhuman\s+eye\b|\beye\s+anatomy\b/i },
  { id: 'bohr_atom', pattern: /\b(bohr\s+(?:model|atom)|atomic\s+structure|atom\s+diagram)\b/i },
  { id: 'dna_helix', pattern: /\bdna\s+(?:double\s+)?helix\b|\bdna\s+structure\b/i },
  { id: 'respiratory_alveoli', pattern: /\b(alveoli|gas\s+exchange|respiratory\s+system)\b/i },
  { id: 'neuron_synapse', pattern: /\b(neuron\s+(?:diagram|structure)|synapse|action\s+potential\s+diagram)\b/i },
  { id: 'four_stroke_engine', pattern: /\b(four[- ]stroke|4[- ]stroke|internal\s+combustion\s+engine|piston\s+engine)\b/i },
  { id: 'solar_system_2d', pattern: /\bsolar\s+system\b/i },
  { id: 'tectonic_plates', pattern: /\b(plate\s+tectonics|tectonic\s+plates|subduction\s+zone)\b/i },
];

const MOLECULE_MATCHERS: Array<{ id: ChemistryMoleculeId; pattern: RegExp }> = [
  { id: 'benzene', pattern: /\bbenzene\b|\bc6h6\b/i },
  { id: 'water', pattern: /\b(water\s+molecule|h2o\s+structure|structure\s+of\s+water)\b/i },
  { id: 'methane', pattern: /\bmethane\b|\bch4\b/i },
  { id: 'ethanol', pattern: /\bethanol\b|\bc2h5oh\b/i },
  { id: 'carbon_dioxide', pattern: /\b(carbon\s+dioxide\s+structure|co2\s+structure|structure\s+of\s+co2)\b/i },
  { id: 'ammonia', pattern: /\bammonia\b|\bnh3\b/i },
  { id: 'glucose', pattern: /\bglucose\b|\bc6h12o6\b/i },
  { id: 'sulfuric_acid', pattern: /\bsulfuric\s+acid\b|\bh2so4\b/i },
  { id: 'caffeine', pattern: /\bcaffeine\b/i },
];

const ANIMATION_MATCHERS: Array<{ id: EducationalAnimationId; pattern: RegExp }> = [
  { id: 'heart_circulation', pattern: /\b(heart\s+circulation|cardiac\s+cycle|blood\s+flow.*heart|heartbeat)\b/i },
  { id: 'planetary_motion', pattern: /\b(planetary\s+motion|kepler|orbital\s+motion|planet\s+orbit)\b/i },
  { id: 'wave_propagation', pattern: /\b(wave\s+propagation|standing\s+wave|transverse\s+wave|animated\s+wave|sine\s+wave\s+animation)\b/i },
  { id: 'sorting_algorithms', pattern: /\b(sorting\s+algorithm|bubble\s+sort|selection\s+sort|insertion\s+sort)\b/i },
  { id: 'neural_forward', pattern: /\b(forward\s+propagation|neural\s+network\s+animation|neural\s+signal)\b/i },
  { id: 'molecular_motion', pattern: /\b(molecular\s+motion|kinetic\s+theory|brownian|gas\s+particles?)\b/i },
  { id: 'four_stroke_engine', pattern: /\b(four[- ]stroke|4[- ]stroke|engine\s+working|engine\s+animation|piston\s+animation)\b/i },
];

const THREE_D_MATCHERS: Array<{ id: ThreeDModelId; pattern: RegExp }> = [
  { id: 'solar_system', pattern: /\b3d\b.*\bsolar\s+system\b|\bsolar\s+system\b.*\b3d\b/i },
  { id: 'atom_bohr', pattern: /\b3d\b.*\batom\b|\batom\b.*\b3d\b/i },
  { id: 'dna_helix', pattern: /\b3d\b.*\bdna\b|\bdna\b.*\b3d\b/i },
  { id: 'molecule_ch4', pattern: /\b3d\b.*\bmethane|ch4\b|\btetrahedral\b.*\b3d\b/i },
  { id: 'molecule_h2o', pattern: /\b3d\b.*\bwater|h2o\b/i },
  { id: 'molecule_benzene', pattern: /\b3d\b.*\bbenzene\b/i },
];

export function matchTemplateId(text: string): VisualTemplateId | undefined {
  return TEMPLATE_MATCHERS.find((m) => m.pattern.test(text))?.id;
}

export function matchMoleculeId(text: string): ChemistryMoleculeId | undefined {
  return MOLECULE_MATCHERS.find((m) => m.pattern.test(text))?.id;
}

export function matchAnimationId(text: string): EducationalAnimationId | undefined {
  return ANIMATION_MATCHERS.find((m) => m.pattern.test(text))?.id;
}

export function matchThreeDModelId(text: string): ThreeDModelId | undefined {
  return THREE_D_MATCHERS.find((m) => m.pattern.test(text))?.id;
}

export function detectVisualIntent(
  prompt: string,
  previousUserTopic?: string,
  hasPreviousVisual = false
): VisualIntentResult {
  const clean = String(prompt || '').trim();
  const isSimplifyRequest = hasPreviousVisual && SIMPLIFY_PATTERNS.some((r) => r.test(clean));
  const isExplainPreviousVisual =
    hasPreviousVisual && EXPLAIN_PREVIOUS_VISUAL_PATTERNS.some((r) => r.test(clean));

  if (isExplainPreviousVisual && !isSimplifyRequest) {
    return {
      wantsVisual: false,
      isSimplifyRequest: false,
      isExplainPreviousVisual: true,
      isImageGenerationRequest: false,
      engineHint: 'auto',
      requestedTopic: previousUserTopic || clean,
    };
  }

  const wantsVisual =
    isSimplifyRequest || EXPLICIT_VISUAL_PATTERNS.some((r) => r.test(clean));

  const isImageGenerationRequest = IMAGE_GEN_PATTERNS.some((r) => r.test(clean));

  // Detect topic fallback if user said "explain the previous answer using a diagram"
  const referencesPrevious =
    /\b(previous\s+answer|that|it|this|above|previous\s+topic|previous\s+concept|previous\s+diagram)\b/i.test(
      clean
    );
  const topicSource =
    (referencesPrevious || isSimplifyRequest) && previousUserTopic
      ? `${previousUserTopic} — ${clean}`
      : clean;

  if (!wantsVisual) {
    return {
      wantsVisual: false,
      isSimplifyRequest: false,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'auto',
      requestedTopic: topicSource,
    };
  }

  const modelId = matchThreeDModelId(topicSource);
  if (modelId) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'model_3d',
      modelId,
      requestedTopic: topicSource,
    };
  }

  const wantsAnim = /\b(animat\w*|simulat\w*|moving|working\s+principle|in\s+motion)\b/i.test(clean);
  const animId = matchAnimationId(topicSource);
  if (wantsAnim && animId) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'animation',
      animationId: animId,
      requestedTopic: topicSource,
    };
  }

  // Flowchart / mindmap / sequence / state / ER / class / architecture -> Mermaid
  if (/\bmind\s*map\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'mindmap',
      requestedTopic: topicSource,
    };
  }
  if (/\bflow\s*chart\b|\balgorithm\s+diagram\b|\bdecision\s+tree\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'flowchart',
      requestedTopic: topicSource,
    };
  }
  if (/\bsequence\s+diagram\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'sequence',
      requestedTopic: topicSource,
    };
  }
  if (/\bstate\s+diagram\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'state',
      requestedTopic: topicSource,
    };
  }
  if (/\b(er\s+diagram|entity\s+relationship)\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'er',
      requestedTopic: topicSource,
    };
  }
  if (/\bclass\s+diagram\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'class',
      requestedTopic: topicSource,
    };
  }
  if (/\b(system\s+architecture|software\s+architecture|cloud\s+architecture)\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'mermaid',
      mermaidType: 'architecture',
      requestedTopic: topicSource,
    };
  }

  // Math graphs
  if (
    /\b(plot|graph|curve|parabola|distribution|histogram|scatter|sine\s+wave|cosine\s+wave|tangent\s+wave|exponential\s+graph|derivative\s+graph|integral\s+graph|y\s*=|f\s*\(\s*x\s*\))\b/i.test(
      clean
    )
  ) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'math_graph',
      requestedTopic: topicSource,
    };
  }

  // Chemistry structures
  const moleculeId = matchMoleculeId(topicSource);
  if (moleculeId || /\b(chemical\s+structure|molecular\s+structure|lewis\s+structure|bond\s+structure)\b/i.test(clean)) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'chemistry',
      moleculeId,
      requestedTopic: topicSource,
    };
  }

  // Generic animation request fallback
  if (wantsAnim) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'animation',
      animationId: animId || 'wave_propagation',
      requestedTopic: topicSource,
    };
  }

  // Validated educational SVG templates
  const templateId = matchTemplateId(topicSource);
  if (templateId) {
    return {
      wantsVisual: true,
      isSimplifyRequest,
      isExplainPreviousVisual: false,
      isImageGenerationRequest,
      engineHint: 'svg_template',
      templateId,
      requestedTopic: topicSource,
    };
  }

  return {
    wantsVisual: true,
    isSimplifyRequest,
    isExplainPreviousVisual: false,
    isImageGenerationRequest,
    engineHint: 'auto',
    requestedTopic: topicSource,
  };
}

/**
 * Generates a concise textual summary of rendered visuals so follow-up questions
 * like "explain the left ventricle" or "explain the previous diagram" have exact context.
 */
export function summarizeVisualsForContext(visuals?: VisualBlock[]): string {
  if (!visuals || visuals.length === 0) return '';
  return visuals
    .map((v) => {
      const parts = [`[Rendered Visual: "${v.title}" (${v.kind}, subject: ${v.subject}${v.simplified ? ', simplified' : ''})]`];
      if (v.keyLabels && v.keyLabels.length > 0) {
        parts.push(`Labels shown: ${v.keyLabels.join(', ')}`);
      }
      if (v.kind === 'math_graph') {
        parts.push(`Equations: ${v.equations.map((e) => `${e.label}: ${e.expression}`).join('; ')} on x in [${v.xMin}, ${v.xMax}]`);
      } else if (v.kind === 'chemistry') {
        parts.push(`Molecule: ${v.iupacName || v.moleculeId || ''} (${v.formula || ''})`);
      } else if (v.kind === 'mermaid') {
        parts.push(`Mermaid ${v.diagramType} diagram.`);
      } else if (v.kind === 'animation') {
        parts.push(`Interactive animation: ${v.animationId}.`);
      } else if (v.kind === 'model_3d') {
        parts.push(`Interactive 3D model: ${v.modelId}.`);
      }
      if (v.caption) parts.push(`Caption: ${v.caption}`);
      return parts.join(' — ');
    })
    .join('\n');
}
