import type { Consequence, STEEPCategory } from '../types';
import { isPersistableConsequence } from './consequenceHygiene';

/** Counts of the map's saved consequences for the sidebar. */
export interface MapSidebarStats {
  bySentiment: { positive: number; negative: number; neutral: number };
  byOrder: Record<number, number>;
  byCategory: Record<STEEPCategory, number>;
  byProbability: Record<string, number>;
  byImportance: Record<string, number>;
  /** Action nodes. */
  ideasCount: number;
  criticalCount: number;
  highCount: number;
  /** Consequences, excluding action nodes. */
  total: number;
}

/** The map's summary card data. */
export interface MapTldrSummary {
  totalConsequences: number;
  negativePercent: number;
  positivePercent: number;
  criticalCount: number;
  topConcerns: Consequence[];
  topOpportunities: Consequence[];
  dominantCategory: STEEPCategory | undefined;
}

const isIdea = (c: Consequence) => c.nodeType === 'action';

/** Counts saved consequences by sentiment, order, category, probability and importance, skipping drafts and empty nodes. */
export function computeMapSidebarStats(consequences: Consequence[]): MapSidebarStats {
  const bySentiment = { positive: 0, negative: 0, neutral: 0 };
  const byOrder: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const byCategory: Record<STEEPCategory, number> = {
    social: 0, technological: 0, economic: 0, environmental: 0, political: 0, legal: 0, ethical: 0,
  };
  const byProbability: Record<string, number> = { probable: 0, plausible: 0, possible: 0 };
  const byImportance: Record<string, number> = { critical: 0, high: 0, medium: 0, low: 0 };
  let ideasCount = 0;
  let total = 0;

  for (const c of consequences) {
    if (!isPersistableConsequence(c)) continue;
    if (isIdea(c)) {
      ideasCount++;
      continue;
    }
    total++;
    if (c.sentiment in bySentiment) bySentiment[c.sentiment as keyof typeof bySentiment]++;
    if (c.order in byOrder) byOrder[c.order]++;
    if (c.category in byCategory) byCategory[c.category]++;
    if (c.probability && c.probability in byProbability) byProbability[c.probability]++;
    if (c.importance && c.importance in byImportance) byImportance[c.importance]++;
  }

  return {
    bySentiment, byOrder, byCategory, byProbability, byImportance, ideasCount,
    criticalCount: byImportance.critical,
    highCount: byImportance.high,
    total,
  };
}

const IMPORTANCE_RANK: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
const byImportanceDesc = (a: Consequence, b: Consequence) =>
  (IMPORTANCE_RANK[a.importance || 'medium'] ?? 2) - (IMPORTANCE_RANK[b.importance || 'medium'] ?? 2);

/** Builds the summary card from saved consequences, or returns null when there are none. */
export function computeMapTldr(
  consequences: Consequence[],
  byCategory: Record<STEEPCategory, number>,
): MapTldrSummary | null {
  const nodes = consequences.filter(
    (c) => isPersistableConsequence(c) && (!c.nodeType || c.nodeType === 'consequence'),
  );
  if (nodes.length === 0) return null;

  const critical = nodes.filter((c) => c.importance === 'critical');
  const negatives = nodes.filter((c) => c.sentiment === 'negative');
  const positives = nodes.filter((c) => c.sentiment === 'positive');

  const [topCategory, topCount] = (Object.entries(byCategory) as [STEEPCategory, number][])
    .sort((a, b) => b[1] - a[1])[0] ?? [undefined, 0];

  return {
    totalConsequences: nodes.length,
    negativePercent: Math.round((negatives.length / nodes.length) * 100),
    positivePercent: Math.round((positives.length / nodes.length) * 100),
    criticalCount: critical.length,
    topConcerns: [...negatives].sort(byImportanceDesc).slice(0, 3),
    topOpportunities: [...positives].sort(byImportanceDesc).slice(0, 3),
    dominantCategory: topCount > 0 ? topCategory : undefined,
  };
}

/** Citation count for one context document, or for uploads that share its name. */
export interface DocUsage {
  index: string;
  title: string;
  /** Saved nodes with an AI citation note for this document. */
  citedNodes: number;
}

/** Citation counts for the context documents and web research. */
export interface SourceUsage {
  docs: DocUsage[];
  research: { sources: number; citedSources: number; citations: number };
}

/**
 * Counts AI citation notes per context document and for web research. Uploads that share a name share one row.
 * Returns null without sources, or when `aiGenerated` is false and no AI citation exists yet.
 */
export function computeSourceUsage(
  consequences: Consequence[],
  sources: { index: string; title: string; url?: string }[] | null | undefined,
  opts: { aiGenerated?: boolean } = {},
): SourceUsage | null {
  if (!sources || sources.length === 0) return null;
  let anyAiCitation = false;
  const docCounts = new Map<string, number>();
  const urlCounts = new Map<string, number>();
  let citations = 0;
  for (const c of consequences) {
    if (!isPersistableConsequence(c)) continue;
    for (const n of c.notes ?? []) {
      if (n.source === 'user') continue;
      anyAiCitation = true;
      if (n.kind === 'doc') {
        const k = n.title.toLowerCase();
        docCounts.set(k, (docCounts.get(k) ?? 0) + 1);
      } else if (n.kind === 'link' && n.url) {
        const k = n.url.toLowerCase();
        urlCounts.set(k, (urlCounts.get(k) ?? 0) + 1);
        citations++;
      }
    }
  }
  const docRows = new Map<string, DocUsage>();
  for (const s of sources) {
    if (!s.index.toUpperCase().startsWith('D')) continue;
    const key = s.title.toLowerCase();
    const seen = docRows.get(key);
    if (seen) {
      seen.index = `${seen.index} + ${s.index}`;
      continue;
    }
    docRows.set(key, { index: s.index, title: s.title, citedNodes: docCounts.get(key) ?? 0 });
  }
  const docs = [...docRows.values()];
  const research = sources.filter((s) => s.index.toUpperCase().startsWith('R'));
  if (!opts.aiGenerated && !anyAiCitation) return null;
  return {
    docs,
    research: {
      sources: research.length,
      citedSources: research.filter((s) => s.url && urlCounts.has(s.url.toLowerCase())).length,
      citations,
    },
  };
}
