import type { EssayType, OutlineSection } from '../types/essaycraft';

export interface AllocationSpec {
  role: 'introduction' | 'body' | 'counterargument' | 'conclusion';
  weight: number;
}

/**
 * Computes exact integer word counts across essay sections whose sum strictly equals totalWords.
 * Uses largest-remainder (Hamilton) apportionment so rounding never loses or gains a word.
 */
export function allocateWordCounts(
  totalWords: number,
  bodyParagraphCount: number,
  essayType: EssayType
): number[] {
  const safeTotal = Math.max(100, Math.min(25000, Math.round(totalWords)));
  const safeBody = Math.max(1, Math.min(12, Math.round(bodyParagraphCount)));
  const includeCounter =
    essayType === 'Argumentative' || essayType === 'Persuasive' || essayType === 'Research-based';

  const specs: AllocationSpec[] = [
    { role: 'introduction', weight: 0.12 },
    ...Array.from({ length: safeBody }, () => ({
      role: 'body' as const,
      weight: (includeCounter ? 0.64 : 0.76) / safeBody,
    })),
    ...(includeCounter ? [{ role: 'counterargument' as const, weight: 0.12 }] : []),
    { role: 'conclusion', weight: 0.12 },
  ];

  const weightSum = specs.reduce((acc, s) => acc + s.weight, 0);
  const raw = specs.map((s) => (s.weight / weightSum) * safeTotal);
  const floors = raw.map((v) => Math.floor(v));
  let remainder = safeTotal - floors.reduce((acc, v) => acc + v, 0);

  const ranked = raw
    .map((v, index) => ({ index, frac: v - floors[index] }))
    .sort((a, b) => b.frac - a.frac || a.index - b.index);

  for (let i = 0; i < remainder; i += 1) {
    floors[ranked[i % ranked.length].index] += 1;
  }

  return floors;
}

/**
 * Normalizes any existing list of outline sections so their allocatedWords sum strictly to totalWords.
 * Respects relative AI-suggested weights when valid, otherwise falls back to balanced weights.
 */
export function normalizeSectionAllocations<T extends Pick<OutlineSection, 'allocatedWords' | 'role'>>(
  sections: T[],
  totalWords: number
): T[] {
  if (sections.length === 0) return sections;
  const safeTotal = Math.max(50, Math.min(25000, Math.round(totalWords)));

  const weights = sections.map((sec) => {
    const n = Number(sec.allocatedWords);
    if (Number.isFinite(n) && n > 0) return n;
    if (sec.role === 'introduction' || sec.role === 'conclusion') return 12;
    if (sec.role === 'counterargument') return 14;
    return 24;
  });

  const weightSum = weights.reduce((acc, w) => acc + w, 0);
  const raw = weights.map((w) => (w / weightSum) * safeTotal);
  const floors = raw.map((v) => Math.max(10, Math.floor(v)));
  let diff = safeTotal - floors.reduce((acc, v) => acc + v, 0);

  if (diff > 0) {
    const order = raw
      .map((v, index) => ({ index, frac: v - Math.floor(v) }))
      .sort((a, b) => b.frac - a.frac || a.index - b.index);
    for (let i = 0; i < diff; i += 1) {
      floors[order[i % order.length].index] += 1;
    }
  } else if (diff < 0) {
    // Rebalance downwards from largest allocations first while keeping values >= 1
    let remaining = Math.abs(diff);
    let safety = 0;
    while (remaining > 0 && safety < safeTotal + sections.length * 10) {
      safety += 1;
      let maxIdx = 0;
      for (let i = 1; i < floors.length; i += 1) {
        if (floors[i] > floors[maxIdx]) maxIdx = i;
      }
      if (floors[maxIdx] <= 1) break;
      floors[maxIdx] -= 1;
      remaining -= 1;
    }
  }

  return sections.map((sec, idx) => ({
    ...sec,
    allocatedWords: floors[idx],
  }));
}

export function countWords(text: string): number {
  const cleaned = text.replace(/<[^>]+>/g, ' ').trim();
  if (!cleaned) return 0;
  return cleaned.split(/\s+/).filter(Boolean).length;
}

export function estimateReadingMinutes(wordCount: number): number {
  if (wordCount <= 0) return 0;
  return Math.max(1, Math.ceil(wordCount / 225));
}
