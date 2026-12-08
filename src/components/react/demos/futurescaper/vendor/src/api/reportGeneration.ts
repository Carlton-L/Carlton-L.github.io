import {
  type Consequence,
  type FutureInput,
  type GraphStatistics,
  type StructuralInsights,
  type ReportData,
  type ReportSection,
  type ReportSubSection,
  type InsightCard,
  type IdeaRecommendation,
  type NextScenario,
  type ReportRedaction,
  type StrategicShift,
  type STEEPCategory,
} from '../types';
import { type ReportText, reportText, resolveReportLanguage } from '../i18n/reportText';
import { type RelevantSubject } from './subjects';
import { generateReportViaProxy } from './proxy';
import { generateNextScenariosHeuristic } from '../utils/nextScenarios';

/** The report synthesis payload from the backend. */
export interface AIReportOutput {
  executiveSummary: string;
  insightCards: InsightCard[];
  ideaRecommendations: IdeaRecommendation[];
  riskNarrative: string;
  riskHighlightIds: string[];
  opportunityNarrative: string;
  opportunityHighlightIds: string[];
  /** Language the backend detected in the report. Read only when the map's language is auto. */
  language?: string;
  strategicShifts?: StrategicShift[];
  nextScenarios?: NextScenario[];
  /** True for a preview, whose hidden sections the server sends empty. */
  locked?: boolean;
  reportId?: string;
  claimToken?: string;
  redaction?: ReportRedaction;
}

async function generateAISynthesis(
  input: FutureInput,
  consequences: Consequence[],
  subjects: RelevantSubject[],
  stats: GraphStatistics,
  insights: StructuralInsights,
  onProgress?: (msg: string) => void,
): Promise<AIReportOutput> {
  onProgress?.('Synthesizing report...');

  return generateReportViaProxy(
    input, consequences, subjects, stats, insights, onProgress,
  );
}

const EN_CATEGORY: Record<STEEPCategory, string> = reportText('en').category;

function buildStatisticsSection(stats: GraphStatistics, T: ReportText): ReportSection {
  const subsections: ReportSubSection[] = [];

  const cats = (Object.entries(stats.byCategory) as [STEEPCategory, number][]).filter(([, n]) => n > 0);
  subsections.push({
    id: 'category-distribution',
    title: T.build.steepDistTitle,
    type: 'distribution',
    content: T.build.steepDistContent(cats.length),
    data: Object.fromEntries(cats.map(([cat, n]) => [EN_CATEGORY[cat], n])),
    dataLabels: Object.fromEntries(cats.map(([cat]) => [EN_CATEGORY[cat], T.category[cat]])),
  });

  subsections.push({
    id: 'sentiment-balance',
    title: T.build.sentimentTitle,
    type: 'distribution',
    content: T.build.sentimentContent(stats.bySentiment.positive, stats.bySentiment.negative, stats.bySentiment.neutral),
    data: {
      'Positive': stats.bySentiment.positive,
      'Negative': stats.bySentiment.negative,
      'Neutral': stats.bySentiment.neutral,
    },
    dataLabels: {
      'Positive': T.sentiment.positive,
      'Negative': T.sentiment.negative,
      'Neutral': T.sentiment.neutral,
    },
  });

  const activeOrders = Object.entries(stats.byOrder).filter(([, n]) => n > 0);
  subsections.push({
    id: 'order-depth',
    title: T.build.depthTitle,
    type: 'distribution',
    content: T.build.depthContent(activeOrders.length),
    data: Object.fromEntries(activeOrders.map(([order, n]) => [`Order ${order}`, n])),
    dataLabels: Object.fromEntries(activeOrders.map(([order]) => [`Order ${order}`, T.build.orderLabel(order)])),
  });

  subsections.push({
    id: 'risk-metrics',
    title: T.build.riskTitle,
    type: 'text',
    content: T.build.riskLines(
      stats.criticalNegativeCount, stats.cascadingRiskChains.length,
      stats.unsolvedConsequenceIds.length, stats.totalConsequences,
    ),
  });

  return {
    id: 'statistics',
    title: T.sectionTitle.statistics,
    icon: 'BarChart3',
    type: 'statistics',
    content: T.build.statsContent(stats.totalConsequences, stats.totalSolutions),
    subsections,
  };
}

function buildMethodologySection(
  input: FutureInput,
  stats: GraphStatistics,
  subjectCount: number,
  insights: StructuralInsights,
  T: ReportText,
): ReportSection {
  const content = T.build.methodology({
    title: input.title,
    horizon: T.horizon[input.horizon],
    consequences: stats.totalConsequences,
    orders: Object.values(stats.byOrder).filter(n => n > 0).length,
    actions: stats.totalSolutions,
    subjects: subjectCount,
    convergence: insights.convergencePoints.length,
    leverage: insights.leveragePoints.length,
    inversions: insights.sentimentInversions.length,
    bridges: insights.crossDomainBridges.length,
    blindSpots: insights.blindSpotCategories.length,
  });

  return {
    id: 'methodology',
    title: T.sectionTitle.methodology,
    icon: 'BookOpen',
    type: 'methodology',
    content,
  };
}

/** The map data `assembleReport` combines with a synthesis payload. */
export interface ReportContext {
  input: FutureInput;
  consequences: Consequence[];
  subjects: RelevantSubject[];
  stats: GraphStatistics;
  insights: StructuralInsights;
}

/** Requests a synthesis from the backend and assembles the report. */
export async function generateReport(
  input: FutureInput,
  consequences: Consequence[],
  subjects: RelevantSubject[],
  stats: GraphStatistics,
  insights: StructuralInsights,
  onProgress?: (msg: string) => void,
): Promise<ReportData> {
  const ai = await generateAISynthesis(
    input, consequences, subjects, stats, insights, onProgress,
  );
  return assembleReport(ai, { input, consequences, subjects, stats, insights });
}

/** Assembles the full report from an unlocked payload, reusing the preview's map data and, when the payload has none, its language. */
export function rebuildUnlockedReport(current: ReportData, fullAi: AIReportOutput): ReportData {
  return assembleReport(
    {
      ...fullAi, locked: false, reportId: undefined, claimToken: undefined, redaction: undefined,
      language: fullAi.language ?? current.language,
    },
    {
      input: current.input,
      consequences: current.consequences,
      subjects: current.subjects ?? [],
      stats: current.statistics,
      insights: current.structuralInsights,
    },
  );
}

/**
 * Assembles a report from a synthesis payload and the map data. Empty insight cards,
 * recommendations and next scenarios are filled from local fallbacks.
 * When `ai.locked`, the local fallbacks are skipped and the hidden sections stay empty.
 */
export function assembleReport(ai: AIReportOutput, ctx: ReportContext): ReportData {
  const { input, consequences, subjects, stats, insights } = ctx;
  const locked = !!ai.locked;
  const language = resolveReportLanguage(input.language, ai.language);
  const T = reportText(language);
  const F = T.build.fallback;

  let insightCards = (ai.insightCards || []).filter(c => (c.title || c.description));
  if (insightCards.length === 0 && !locked) {
    const byId = new Map(consequences.map(c => [c.id, c]));
    const label = (id: string) => byId.get(id)?.title || byId.get(id)?.text?.slice(0, 60) || id;
    const fb: InsightCard[] = [];
    for (const lp of insights.leveragePoints.slice(0, 2)) {
      fb.push({ type: 'leverage-point', title: F.leverageTitle,
        description: F.leverage(label(lp.nodeId), lp.negativeDescendantCount),
        consequenceIds: [lp.nodeId] });
    }
    for (const cp of insights.convergencePoints.slice(0, 2)) {
      fb.push({ type: 'convergence-warning', title: F.convergenceTitle,
        description: F.convergence(label(cp.nodeId), cp.parentCount),
        consequenceIds: [cp.nodeId, ...cp.parentIds].slice(0, 4) });
    }
    for (const si of insights.sentimentInversions.slice(0, 1)) {
      const [from, to] = si.direction === 'positive-to-negative'
        ? [T.sentiment.positive, T.sentiment.negative]
        : [T.sentiment.negative, T.sentiment.positive];
      fb.push({ type: 'sentiment-inversion', title: F.inversionTitle,
        description: F.inversion(from.toLowerCase(), to.toLowerCase()),
        consequenceIds: si.chain.slice(0, 4) });
    }
    for (const cb of insights.crossDomainBridges.slice(0, 1)) {
      fb.push({ type: 'cross-domain-bridge', title: F.bridgeTitle,
        description: F.bridge(label(cb.nodeId), cb.uniqueCategoryCount),
        consequenceIds: [cb.nodeId] });
    }
    if (insights.blindSpotCategories.length > 0) {
      fb.push({ type: 'blind-spot', title: F.blindTitle,
        description: F.blind(insights.blindSpotCategories.map(c => T.category[c] ?? c).join(', ')),
        consequenceIds: [] });
    }
    insightCards = fb;
  }

  let ideaRecommendations = (ai.ideaRecommendations || []).filter(r => (r.title || r.description));
  if (ideaRecommendations.length === 0 && !locked) {
    ideaRecommendations = consequences
      .filter(c => c.nodeType === 'action')
      .slice(0, 6)
      .map<IdeaRecommendation>(c => ({
        title: c.title || c.text.slice(0, 70),
        description: c.text,
        addressesInsight: '',
        feasibility: 'medium',
        isExisting: true,
        existingNodeId: c.id,
      }));
  }

  const redaction = ai.redaction;
  const riskLocked = locked && (redaction?.riskLocked ?? true);
  const opportunityLocked = locked && (redaction?.opportunityLocked ?? true);

  const sections: ReportSection[] = [
    {
      id: 'executive-summary',
      title: T.sectionTitle['executive-summary'],
      icon: 'FileText',
      type: 'ai-prose',
      content: ai.executiveSummary,
    },
    {
      id: 'key-risks',
      title: T.sectionTitle['key-risks'],
      icon: 'AlertTriangle',
      type: 'ai-prose',
      content: ai.riskNarrative,
      highlightedConsequenceIds: ai.riskHighlightIds,
      locked: riskLocked,
    },
    {
      id: 'opportunities',
      title: T.sectionTitle.opportunities,
      icon: 'Lightbulb',
      type: 'ai-prose',
      content: ai.opportunityNarrative,
      highlightedConsequenceIds: ai.opportunityHighlightIds,
      locked: opportunityLocked,
    },
    buildStatisticsSection(stats, T),
    buildMethodologySection(input, stats, subjects.length, insights, T),
  ];

  const aiScenarios = (ai.nextScenarios || []).filter(s => (s.title || '').trim() && (s.prefilledDescription || '').trim());
  const nextScenarios = locked
    ? []
    : (aiScenarios.length > 0 ? aiScenarios : generateNextScenariosHeuristic(input, consequences, insights, T));

  const strategicShifts: StrategicShift[] = locked
    ? []
    : (ai.strategicShifts || []).filter(s => (s.title || '').trim() && (s.from || '').trim() && (s.to || '').trim());

  return {
    generatedAt: new Date().toISOString(),
    input,
    statistics: stats,
    structuralInsights: insights,
    sections,
    insightCards,
    ideaRecommendations,
    consequences,
    subjects,
    nextScenarios,
    strategicShifts,
    locked,
    reportId: ai.reportId,
    ...(ai.claimToken ? { claimToken: ai.claimToken } : {}),
    redaction: ai.redaction,
    language,
  };
}
