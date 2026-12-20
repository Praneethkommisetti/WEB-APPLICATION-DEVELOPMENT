import type { Request, Response } from 'express';
import { compile } from 'mathjs';
import { z } from 'zod';
import {
  extractJsonFromText,
  formatGeminiError,
  getFastModelName,
  getGeminiClient,
  runWithTimeout,
  withRetry,
} from './gemini.ts';
import {
  ANIMATION_CATALOG,
  CHEMISTRY_CATALOG,
  SVG_TEMPLATE_CATALOG,
  THREE_D_CATALOG,
} from '../src/utils/visualCatalog.ts';
import { detectVisualIntent } from '../src/utils/visualIntent.ts';
import { isValidMermaidSyntax, normalizeMermaidCode, sanitizeSvgMarkup } from '../src/utils/svgSanitize.ts';
import type {
  ChemAtom,
  ChemBond,
  ChemistryMoleculeId,
  EducationalAnimationId,
  MathGraphVisualBlock,
  MermaidVisualBlock,
  ThreeDModelId,
  VisualBlock,
  VisualTemplateId,
} from '../src/types/visual.ts';

const visualRequestSchema = z.object({
  prompt: z.string().trim().min(2).max(2000),
  conversationContext: z.string().max(6000).optional().default(''),
  previousUserTopic: z.string().max(1000).optional(),
  previousVisual: z.record(z.string(), z.unknown()).optional(),
  language: z.string().max(60).default('English'),
  simplify: z.boolean().optional().default(false),
  regenerate: z.boolean().optional().default(false),
});

function makeId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function validateMathExpr(expr: string): boolean {
  try {
    const clean = String(expr || '')
      .replace(/^y\s*=\s*/i, '')
      .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '')
      .trim();
    if (!clean || clean.length > 180) return false;
    const compiled = compile(clean);
    const val = compiled.evaluate({ x: 1, e: Math.E, pi: Math.PI });
    return typeof val === 'number' || (typeof val === 'object' && val !== null);
  } catch {
    return false;
  }
}

function normalizeEquationExpr(expr: string): string {
  return String(expr || '')
    .replace(/^y\s*=\s*/i, '')
    .replace(/^f\s*\(\s*x\s*\)\s*=\s*/i, '')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3')
    .replace(/π/g, 'pi')
    .replace(/−/g, '-')
    .replace(/×/g, '*')
    .trim();
}

function buildTemplateBlock(
  templateId: VisualTemplateId,
  simplified: boolean
): VisualBlock {
  const meta = SVG_TEMPLATE_CATALOG[templateId];
  return {
    id: makeId('vis-tpl'),
    kind: 'svg_template',
    templateId,
    title: simplified ? `${meta.title} (Simplified)` : meta.title,
    subject: meta.subject,
    altText: meta.altText,
    caption: meta.caption,
    explanation: meta.explanation,
    keyLabels: simplified ? meta.keyLabels.slice(0, 5) : meta.keyLabels,
    conceptualNote: meta.conceptualNote,
    simplified,
  };
}

function buildChemistryBlock(
  moleculeId: ChemistryMoleculeId,
  simplified: boolean
): VisualBlock {
  const meta = CHEMISTRY_CATALOG[moleculeId];
  return {
    id: makeId('vis-chem'),
    kind: 'chemistry',
    moleculeId,
    title: simplified ? `${meta.title} (Simplified)` : meta.title,
    subject: 'Chemistry',
    altText: `${meta.title} showing chemical formula ${meta.formula} and ${meta.geometry}.`,
    formula: meta.formula,
    iupacName: meta.iupacName,
    geometry: meta.geometry,
    bondAngle: meta.bondAngle,
    caption: meta.caption,
    explanation: meta.explanation,
    keyLabels: meta.keyLabels,
    simplified,
  };
}

function buildAnimationBlock(animationId: EducationalAnimationId): VisualBlock {
  const meta = ANIMATION_CATALOG[animationId];
  return {
    id: makeId('vis-anim'),
    kind: 'animation',
    animationId,
    title: meta.title,
    subject: meta.subject,
    altText: meta.altText,
    caption: meta.caption,
    explanation: meta.explanation,
    keyLabels: meta.keyLabels,
    conceptualNote: meta.conceptualNote,
  };
}

function buildThreeDBlock(modelId: ThreeDModelId): VisualBlock {
  const meta = THREE_D_CATALOG[modelId];
  return {
    id: makeId('vis-3d'),
    kind: 'model_3d',
    modelId,
    title: meta.title,
    subject: meta.subject,
    altText: meta.altText,
    caption: meta.caption,
    explanation: meta.explanation,
    keyLabels: meta.keyLabels,
    conceptualNote: meta.conceptualNote,
  };
}

export async function handleVisualGeneration(
  req: Request,
  res: Response,
  recordError: (route: string, msg: string) => void
): Promise<void> {
  const parsed = visualRequestSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid visual request.', details: parsed.error.flatten().fieldErrors });
    return;
  }

  const { prompt, conversationContext, previousUserTopic, previousVisual, language, simplify } =
    parsed.data;

  // Determine intent from prompt + prior visual if simplifying
  const prevKind = typeof previousVisual?.kind === 'string' ? previousVisual.kind : undefined;
  const intent = detectVisualIntent(prompt, previousUserTopic, Boolean(previousVisual));
  const shouldSimplify = Boolean(simplify || intent.isSimplifyRequest);

  // 1) Simplify or regenerate an existing validated template / chemistry / animation / 3D block directly
  if (shouldSimplify && previousVisual) {
    if (prevKind === 'svg_template' && typeof previousVisual.templateId === 'string') {
      const tid = previousVisual.templateId as VisualTemplateId;
      if (tid in SVG_TEMPLATE_CATALOG) {
        const block = buildTemplateBlock(tid, true);
        res.json({
          text: `Here is a simplified view of **${SVG_TEMPLATE_CATALOG[tid].title}**, focusing on the essential core structures so the big picture is easy to scan.`,
          visuals: [block],
        });
        return;
      }
    }
    if (prevKind === 'chemistry' && typeof previousVisual.moleculeId === 'string') {
      const mid = previousVisual.moleculeId as ChemistryMoleculeId;
      if (mid in CHEMISTRY_CATALOG) {
        const block = buildChemistryBlock(mid, true);
        res.json({
          text: `Here is the simplified skeletal view of **${CHEMISTRY_CATALOG[mid].title} (${CHEMISTRY_CATALOG[mid].formula})**.`,
          visuals: [block],
        });
        return;
      }
    }
    if (prevKind === 'mermaid' && typeof previousVisual.simplifiedCode === 'string' && isValidMermaidSyntax(previousVisual.simplifiedCode)) {
      const block: MermaidVisualBlock = {
        id: makeId('vis-mm'),
        kind: 'mermaid',
        diagramType: (previousVisual.diagramType as MermaidVisualBlock['diagramType']) || 'flowchart',
        title: `${String(previousVisual.title || 'Diagram').replace(/\s*\(Simplified\)$/i, '')} (Simplified)`,
        subject: String(previousVisual.subject || 'Academic'),
        altText: String(previousVisual.altText || 'Simplified educational diagram'),
        caption: 'Simplified high-level version showing core steps and relationships.',
        explanation: String(previousVisual.explanation || ''),
        code: String(previousVisual.simplifiedCode),
        simplifiedCode: String(previousVisual.simplifiedCode),
        simplified: true,
      };
      res.json({
        text: `Here is a simplified version of **${block.title.replace(/\s*\(Simplified\)$/i, '')}** with only the core concepts and flow.`,
        visuals: [block],
      });
      return;
    }
    if (prevKind === 'math_graph') {
      const existingEqs = Array.isArray(previousVisual.equations) ? previousVisual.equations : [];
      const firstEq = existingEqs[0] as { expression?: string; label?: string; color?: string } | undefined;
      if (firstEq?.expression && validateMathExpr(firstEq.expression)) {
        const block: MathGraphVisualBlock = {
          id: makeId('vis-graph'),
          kind: 'math_graph',
          graphType: 'function',
          title: `${String(previousVisual.title || 'Graph').replace(/\s*\(Simplified\)$/i, '')} (Simplified)`,
          subject: 'Mathematics',
          altText: String(previousVisual.altText || 'Simplified mathematical plot'),
          caption: 'Simplified plot showing the primary function curve clearly.',
          explanation: String(previousVisual.explanation || ''),
          equations: [{ expression: firstEq.expression, label: firstEq.label || firstEq.expression, color: firstEq.color }],
          xMin: typeof previousVisual.xMin === 'number' ? previousVisual.xMin : -6,
          xMax: typeof previousVisual.xMax === 'number' ? previousVisual.xMax : 6,
          xLabel: String(previousVisual.xLabel || 'x'),
          yLabel: String(previousVisual.yLabel || 'y'),
          simplified: true,
        };
        res.json({
          text: `Here is a cleaner, simplified plot showing only **${firstEq.label || firstEq.expression}**.`,
          visuals: [block],
        });
        return;
      }
    }
  }

  // 2) Instant validated template / chemistry / animation / 3D hits (scientifically exact!)
  const extraNotices: VisualBlock[] = [];
  if (intent.isImageGenerationRequest) {
    extraNotices.push({
      id: makeId('vis-note'),
      kind: 'notice',
      title: 'Photorealistic Image Generation Unavailable',
      subject: 'System Notice',
      altText: 'Notice about raster image generation availability',
      message:
        'Photorealistic AI raster image generation requires a paid Gemini image model (gemini-3.1-flash-lite-image / gemini-nano-banana-3), which is not enabled on this workspace key. EssayCraft AI generated a high-resolution, interactive educational diagram instead.',
      fallbackSuggestion: 'You can still zoom, toggle labels, inspect in fullscreen, or export as PNG/SVG.',
    });
  }

  if (intent.modelId && intent.modelId in THREE_D_CATALOG && !shouldSimplify) {
    const block = buildThreeDBlock(intent.modelId);
    res.json({
      text: `### ${block.title}\n\n${block.explanation}\n\nUse your mouse or touch screen to drag and rotate the 3D model, scroll to zoom, or use the controls below.`,
      visuals: [block, ...extraNotices],
    });
    return;
  }

  if (intent.engineHint === 'animation' && intent.animationId && intent.animationId in ANIMATION_CATALOG) {
    const block = buildAnimationBlock(intent.animationId);
    res.json({
      text: `### ${block.title}\n\n${block.explanation}\n\nUse **Play / Pause**, **Restart**, and the **Speed** selector directly beneath the simulation to study each phase.`,
      visuals: [block, ...extraNotices],
    });
    return;
  }

  if (intent.engineHint === 'chemistry' && intent.moleculeId && intent.moleculeId in CHEMISTRY_CATALOG) {
    const meta = CHEMISTRY_CATALOG[intent.moleculeId];
    const block = buildChemistryBlock(intent.moleculeId, shouldSimplify);
    res.json({
      text: `### ${meta.title}\n\n- **Molecular Formula:** ${meta.formula}\n- **IUPAC Name:** ${meta.iupacName}\n- **Geometry:** ${meta.geometry} (${meta.bondAngle})\n\n${meta.explanation}`,
      visuals: [block, ...extraNotices],
    });
    return;
  }

  if (intent.engineHint === 'svg_template' && intent.templateId && intent.templateId in SVG_TEMPLATE_CATALOG) {
    const meta = SVG_TEMPLATE_CATALOG[intent.templateId];
    const block = buildTemplateBlock(intent.templateId, shouldSimplify);
    res.json({
      text: `### ${block.title}\n\n${meta.explanation}\n\nFeel free to ask about any labelled part (for example, *"Explain ${meta.keyLabels[0]}"*) or click **Simplify** / **Show/Hide Labels** below the diagram.`,
      visuals: [block, ...extraNotices],
    });
    return;
  }

  // 3) AI-driven structured visual generation for Mermaid, Math Graphs, Custom Chemistry, or Custom SVG
  let ai;
  try {
    ai = getGeminiClient();
  } catch (error) {
    const info = formatGeminiError(error);
    recordError('/api/ai/visual', info.message);
    res.status(info.status).json({ error: info.message });
    return;
  }

  const preferredEngine = intent.engineHint;

  const systemPrompt = [
    'You are the EssayCraft AI Visual Intelligence Engine.',
    `Generate a strictly valid JSON visual specification and clear educational explanation in ${language}.`,
    'Choose the BEST visual engine for the student request:',
    '- "mermaid": for flowcharts, algorithms (e.g., binary search), mind maps, sequence diagrams, state machines, class/ER diagrams, and system architectures.',
    '- "math_graph": for mathematical plots (linear, quadratic, trig, exponential, derivatives, integrals, probability distributions, bar/scatter data). Use clean mathjs syntax like "x^2", "sin(x)", "cos(x)", "exp(-x^2)", "2*x + 1", "log(x)". NEVER invent numeric image approximations.',
    '- "chemistry": for molecular structures using { atoms: [{ id, symbol, x, y, charge? }], bonds: [{ from, to, order: 1|2|3|"aromatic" }], formula, iupacName, geometry, bondAngle } on a 480x320 coordinate grid.',
    '- "svg_custom": only for general academic conceptual illustrations that cannot be represented cleanly by Mermaid, math_graph, or chemistry. Keep SVG clean, well-proportioned (viewBox="0 0 640 380"), high-contrast, with readable <text> labels grouped cleanly and NO <script>, <foreignObject>, external URLs, or event handlers.',
    'STRICT MERMAID SYNTAX RULES:',
    '- Always wrap ALL flowchart/graph node labels in double quotes: A["Compare arr[mid] with target"], B{"mid < target?"}.',
    '- For flowchart use "flowchart TD" or "flowchart LR".',
    '- For mindmap use strictly clean indentation under root((Topic)) with NO special characters/colons/parentheses inside leaf labels.',
    '- Always provide a concise "simplifiedCode" for Mermaid diagrams when generating a standard diagram.',
    shouldSimplify ? 'The user explicitly asked to SIMPLIFY the diagram: keep 4-6 core nodes/elements max with minimal, crisp labels.' : '',
  ]
    .filter(Boolean)
    .join('\n');

  const userPrompt = [
    `Student visual request: "${prompt}"`,
    preferredEngine !== 'auto' ? `Preferred rendering engine: ${preferredEngine}${intent.mermaidType ? ` (${intent.mermaidType})` : ''}` : '',
    previousUserTopic ? `Previous conversation topic: "${previousUserTopic}"` : '',
    conversationContext ? `Recent conversation context:\n${conversationContext.slice(0, 2200)}` : '',
    previousVisual ? `Previous visual title: "${String(previousVisual.title || '')}" (${String(previousVisual.kind || '')})` : '',
    '',
    'Return valid JSON matching the schema. Include "explanationText" (clear educational Markdown explanation for the student, referencing key labels/math) and "visual" (the structured visual specification).',
  ]
    .filter(Boolean)
    .join('\n');

  const schema = {
    type: 'object',
    properties: {
      explanationText: { type: 'string' },
      visual: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['mermaid', 'math_graph', 'chemistry', 'svg_custom'] },
          title: { type: 'string' },
          subject: { type: 'string' },
          altText: { type: 'string' },
          caption: { type: 'string' },
          explanation: { type: 'string' },
          conceptualNote: { type: 'string' },
          keyLabels: { type: 'array', items: { type: 'string' } },
          // Mermaid fields
          diagramType: { type: 'string', enum: ['flowchart', 'mindmap', 'sequence', 'class', 'state', 'er', 'architecture'] },
          code: { type: 'string' },
          simplifiedCode: { type: 'string' },
          // Math graph fields
          graphType: { type: 'string', enum: ['function', 'derivative', 'integral', 'distribution', 'bar', 'scatter'] },
          equations: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                expression: { type: 'string' },
                label: { type: 'string' },
                color: { type: 'string' },
              },
              required: ['expression', 'label'],
            },
          },
          xMin: { type: 'number' },
          xMax: { type: 'number' },
          yMin: { type: 'number' },
          yMax: { type: 'number' },
          xLabel: { type: 'string' },
          yLabel: { type: 'string' },
          integralStart: { type: 'number' },
          integralEnd: { type: 'number' },
          tangentAt: { type: 'number' },
          distributionKind: { type: 'string', enum: ['normal', 'binomial'] },
          distMean: { type: 'number' },
          distStdDev: { type: 'number' },
          distN: { type: 'number' },
          distP: { type: 'number' },
          // Chemistry fields
          formula: { type: 'string' },
          iupacName: { type: 'string' },
          geometry: { type: 'string' },
          bondAngle: { type: 'string' },
          atoms: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                id: { type: 'string' },
                symbol: { type: 'string' },
                x: { type: 'number' },
                y: { type: 'number' },
                charge: { type: 'string' },
              },
              required: ['id', 'symbol', 'x', 'y'],
            },
          },
          bonds: {
            type: 'array',
            items: {
              type: 'object',
              properties: {
                from: { type: 'string' },
                to: { type: 'string' },
                order: { type: 'string', enum: ['1', '2', '3', 'aromatic'] },
              },
              required: ['from', 'to', 'order'],
            },
          },
          // Custom SVG field
          svg: { type: 'string' },
        },
        required: ['kind', 'title', 'subject', 'altText'],
      },
    },
    required: ['explanationText', 'visual'],
  };

  try {
    const rawResult = await withRetry(async () => {
      const interaction = await runWithTimeout(
        ai.interactions.create({
          model: getFastModelName(),
          input: userPrompt,
          system_instruction: systemPrompt,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema,
          },
          store: false,
        }),
        28000,
        'Visual generation'
      );
      return extractJsonFromText(interaction.output_text || '') as {
        explanationText?: string;
        visual?: Record<string, unknown>;
      };
    }, 1);

    const v = rawResult.visual;
    if (!v || typeof v !== 'object') {
      throw new Error('Could not generate a structured visual specification. Please retry.');
    }

    const kind = String(v.kind || '');
    const title = String(v.title || prompt.slice(0, 64));
    const subject = String(v.subject || 'Academic');
    const altText = String(v.altText || title);
    const caption = v.caption ? String(v.caption) : undefined;
    const explanation = v.explanation ? String(v.explanation) : undefined;
    const conceptualNote = v.conceptualNote ? String(v.conceptualNote) : undefined;
    const keyLabels = Array.isArray(v.keyLabels)
      ? v.keyLabels.map((s) => String(s)).filter(Boolean).slice(0, 14)
      : undefined;

    let block: VisualBlock | null = null;

    if (kind === 'mermaid') {
      const code = normalizeMermaidCode(String(v.code || '').trim());
      const simplifiedCode = v.simplifiedCode ? normalizeMermaidCode(String(v.simplifiedCode).trim()) : undefined;
      if (!isValidMermaidSyntax(code)) {
        throw new Error('Generated diagram syntax could not be verified. Please retry.');
      }
      block = {
        id: makeId('vis-mm'),
        kind: 'mermaid',
        diagramType: (v.diagramType as MermaidVisualBlock['diagramType']) || intent.mermaidType || 'flowchart',
        title: shouldSimplify ? `${title} (Simplified)` : title,
        subject,
        altText,
        caption,
        explanation,
        conceptualNote,
        keyLabels,
        code: shouldSimplify && simplifiedCode && isValidMermaidSyntax(simplifiedCode) ? simplifiedCode : code,
        simplifiedCode: simplifiedCode && isValidMermaidSyntax(simplifiedCode) ? simplifiedCode : undefined,
        simplified: shouldSimplify,
      };
    } else if (kind === 'math_graph') {
      const eqRaw = Array.isArray(v.equations) ? v.equations : [];
      const validEqs = eqRaw
        .map((e) => {
          const item = e as { expression?: string; label?: string; color?: string };
          const expr = normalizeEquationExpr(String(item.expression || ''));
          return validateMathExpr(expr)
            ? { expression: expr, label: String(item.label || expr), color: item.color }
            : null;
        })
        .filter((item): item is { expression: string; label: string; color: string | undefined } => Boolean(item));

      const xMin = typeof v.xMin === 'number' && Number.isFinite(v.xMin) ? v.xMin : -6;
      const xMax = typeof v.xMax === 'number' && Number.isFinite(v.xMax) && v.xMax > xMin ? v.xMax : xMin + 12;
      const graphType = (v.graphType as MathGraphVisualBlock['graphType']) || 'function';

      if (validEqs.length === 0 && graphType !== 'distribution') {
        throw new Error('Generated mathematical expression could not be validated. Please retry.');
      }

      block = {
        id: makeId('vis-graph'),
        kind: 'math_graph',
        graphType,
        title: shouldSimplify ? `${title} (Simplified)` : title,
        subject: subject || 'Mathematics',
        altText,
        caption,
        explanation,
        conceptualNote,
        keyLabels,
        equations: validEqs.length > 0 ? validEqs : [{ expression: 'x^2', label: 'y = x²', color: undefined }],
        xMin,
        xMax,
        yMin: typeof v.yMin === 'number' && Number.isFinite(v.yMin) ? v.yMin : undefined,
        yMax: typeof v.yMax === 'number' && Number.isFinite(v.yMax) ? v.yMax : undefined,
        xLabel: String(v.xLabel || 'x'),
        yLabel: String(v.yLabel || 'y'),
        ...(typeof v.integralStart === 'number' && typeof v.integralEnd === 'number'
          ? { integralRange: [v.integralStart, v.integralEnd] as [number, number] }
          : {}),
        ...(typeof v.tangentAt === 'number' ? { tangentAt: v.tangentAt } : {}),
        ...(v.distributionKind === 'normal' || v.distributionKind === 'binomial'
          ? {
              distribution: {
                kind: v.distributionKind,
                mean: typeof v.distMean === 'number' ? v.distMean : 0,
                stdDev: typeof v.distStdDev === 'number' && v.distStdDev > 0 ? v.distStdDev : 1,
                n: typeof v.distN === 'number' ? v.distN : 10,
                p: typeof v.distP === 'number' ? v.distP : 0.5,
              },
            }
          : {}),
        simplified: shouldSimplify,
      };
    } else if (kind === 'chemistry') {
      const atomsRaw = Array.isArray(v.atoms) ? v.atoms : [];
      const bondsRaw = Array.isArray(v.bonds) ? v.bonds : [];
      const atoms: ChemAtom[] = atomsRaw
        .map((a) => {
          const item = a as Partial<ChemAtom>;
          if (!item.id || !item.symbol || typeof item.x !== 'number' || typeof item.y !== 'number') return null;
          return {
            id: String(item.id),
            symbol: String(item.symbol).slice(0, 4),
            x: Math.max(20, Math.min(460, item.x)),
            y: Math.max(20, Math.min(300, item.y)),
            ...(item.charge ? { charge: String(item.charge).slice(0, 4) } : {}),
          };
        })
        .filter((x): x is ChemAtom => Boolean(x));

      const atomIds = new Set(atoms.map((a) => a.id));
      const bonds: ChemBond[] = bondsRaw
        .map((b) => {
          const item = b as { from?: string; to?: string; order?: string | number };
          if (!item.from || !item.to || !atomIds.has(String(item.from)) || !atomIds.has(String(item.to))) return null;
          const ordStr = String(item.order || '1');
          const order: ChemBond['order'] =
            ordStr === '2' ? 2 : ordStr === '3' ? 3 : ordStr === 'aromatic' ? 'aromatic' : 1;
          return { from: String(item.from), to: String(item.to), order };
        })
        .filter((x): x is ChemBond => Boolean(x));

      if (atoms.length === 0) {
        throw new Error('Could not generate valid molecular coordinates. Please retry.');
      }
      block = {
        id: makeId('vis-chem'),
        kind: 'chemistry',
        title,
        subject: 'Chemistry',
        altText,
        caption,
        explanation,
        conceptualNote: conceptualNote || '2D schematic molecular structure.',
        keyLabels,
        formula: v.formula ? String(v.formula) : undefined,
        iupacName: v.iupacName ? String(v.iupacName) : undefined,
        geometry: v.geometry ? String(v.geometry) : undefined,
        bondAngle: v.bondAngle ? String(v.bondAngle) : undefined,
        atoms,
        bonds,
        simplified: shouldSimplify,
      };
    } else if (kind === 'svg_custom') {
      const cleanSvg = sanitizeSvgMarkup(String(v.svg || ''));
      if (!cleanSvg || cleanSvg.length < 40) {
        throw new Error('Generated SVG diagram could not pass safety validation. Please retry.');
      }
      block = {
        id: makeId('vis-svg'),
        kind: 'svg_custom',
        title: shouldSimplify ? `${title} (Simplified)` : title,
        subject,
        altText,
        caption,
        explanation,
        conceptualNote: conceptualNote || 'Conceptual educational illustration generated by AI.',
        keyLabels,
        svg: cleanSvg,
        simplified: shouldSimplify,
      };
    }

    if (!block) {
      throw new Error('Unsupported visual type returned. Please try rephrasing your request.');
    }

    res.json({
      text: String(rawResult.explanationText || explanation || `Here is the diagram for **${title}**.`).trim(),
      visuals: [block, ...extraNotices],
    });
  } catch (error) {
    const info = formatGeminiError(error);
    recordError('/api/ai/visual', info.message);
    res.status(info.status).json({ error: info.message });
  }
}
