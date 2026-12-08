export type Sentiment = 'positive' | 'negative' | 'neutral';
export type STEEPCategory = 'social' | 'technological' | 'economic' | 'environmental' | 'political' | 'legal' | 'ethical';
export type ConsequenceOrder = 1 | 2 | 3 | 4 | 5;
export type Horizon = 'near' | 'medium' | 'far';
export type TimeFrame = 'immediate' | 'short-term' | 'long-term';
export type Probability = 'probable' | 'plausible' | 'possible';
export type GeographicScope = 'local' | 'regional' | 'global';
export type Importance = 'critical' | 'high' | 'medium' | 'low';

export type Effort = 'low' | 'medium' | 'high';
export type Stance = 'prepare' | 'respond';
export type Urgency = 'low' | 'medium' | 'high' | 'critical';

export const STANCE_LABELS: Record<Stance, string> = {
  prepare: 'Prepare',
  respond: 'Respond',
};
export const STANCE_DESCRIPTIONS: Record<Stance, string> = {
  prepare: 'Act before it lands — build resilience or head it off',
  respond: 'React and adapt once it has already happened',
};
export const EFFORT_DESCRIPTIONS: Record<Effort, string> = {
  low: 'Quick, cheap to do',
  medium: 'Moderate work to pull off',
  high: 'A major program or investment',
};
export type NodeType = 'consequence' | 'action';

export type Imagination = 'grounded' | 'balanced' | 'imaginative';

export const IMAGINATION_LABELS: Record<Imagination, string> = {
  grounded: 'Grounded',
  balanced: 'Balanced',
  imaginative: 'Imaginative',
};

export const IMAGINATION_DESCRIPTIONS: Record<Imagination, string> = {
  grounded: 'Conservative, high-probability outcomes',
  balanced: 'A spread of likely and surprising',
  imaginative: 'Bold, provocative, low-probability',
};

export const DEFAULT_IMAGINATION: Imagination = 'balanced';

/** Steer for one generation call. An omitted field leaves the choice to the model. */
export interface GenerationParams {
  /** Categories the model picks from. Empty or omitted means any. Action nodes ignore it. */
  dimensions?: STEEPCategory[];
  /** Maps to the backend's temperature. */
  imagination?: Imagination;
  /** Sentiment to bias the generated node toward. */
  sentimentSteer?: Sentiment;
}

export type NoteKind = 'link' | 'doc' | 'text';
export type NoteSource = 'user' | 'research' | 'ai';

export interface NodeNote {
  id: string;
  kind: NoteKind;
  /** Display name, such as "Reuters, 2026-06-12" or "Strategy.pdf §3". */
  title: string;
  /** Page URL, for kind 'link'. */
  url?: string;
  /** Quoted excerpt from the source. */
  quote?: string;
  comment?: string;
  /** Who attached the note. */
  source: NoteSource;
  /** Epoch milliseconds. */
  addedAt: number;
}

/** Maximum note count per node, and maximum characters per note field. */
export const NOTE_LIMITS = {
  perNode: 10,
  title: 200,
  url: 2000,
  quote: 500,
  comment: 500,
} as const;

/** 'written': the user wrote the card's text. 'edited': the user changed text the AI wrote. */
export type ByUser = 'written' | 'edited';

export interface Consequence {
  id: string;
  text: string;
  /** Short name for action nodes. */
  title?: string;
  sentiment: Sentiment;
  category: STEEPCategory;
  order: ConsequenceOrder;
  /** Parent node ids, or 'seed' for the root. Empty for an unattached node. Several for a node with more than one parent. */
  parentIds: string[];
  timeFrame?: TimeFrame;
  probability?: Probability;
  /** @deprecated No longer generated or displayed. Still parsed from older saved maps. */
  geographicScope?: GeographicScope;
  importance?: Importance;
  /** True when the user added the node by hand. */
  isManual?: boolean;
  /** Who wrote the text when a person did. Absent means the AI wrote it, or the map predates this field. */
  byUser?: ByUser;
  /** Epoch milliseconds when an expansion added the node. */
  expandedAt?: number;
  /** Absent means 'consequence'. */
  nodeType?: NodeType;
  /** Action nodes only. */
  effort?: Effort;
  /** Action nodes only. */
  stance?: Stance;
  /** True once the user drags the node. Auto-layout leaves it in place. */
  pinned?: boolean;
  /** Links, document quotes and text annotations attached to the node. */
  notes?: NodeNote[];
  /** True while the node is an unsaved draft in the in-card editor. Cleared on Save. */
  draft?: boolean;
}

const _IMPACT_SCORE: Record<Importance, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const _EFFORT_SCORE: Record<Effort, number> = { low: 3, medium: 2, high: 1 };
const _STANCE_SCORE: Record<Stance, number> = { respond: 2, prepare: 1 };

/** Urgency score of an action, from 4 to 13. Higher is more urgent. */
export function computeUrgencyScore(
  effort?: Effort,
  importance?: Importance,
  stance?: Stance,
): number {
  return (
    _IMPACT_SCORE[importance ?? 'medium'] * 2 +
    _EFFORT_SCORE[effort ?? 'medium'] +
    _STANCE_SCORE[stance ?? 'prepare']
  );
}

/** Urgency level of an action, bucketed from computeUrgencyScore. */
export function computeUrgency(
  effort?: Effort,
  importance?: Importance,
  stance?: Stance,
): Urgency {
  const s = computeUrgencyScore(effort, importance, stance);
  if (s >= 11) return 'critical';
  if (s >= 9) return 'high';
  if (s >= 6) return 'medium';
  return 'low';
}

export interface FutureInput {
  title: string;
  description: string;
  horizon: Horizon;
  /** Whose point of view the analysis takes. */
  perspective?: string;
  sourceText?: string;
  sourceUrl?: string;
  verbosity?: 'concise' | 'detailed';
  /** Generation levels that get the source context: 'first_order' for seeding only, 'all' for every level. */
  contextScope?: 'first_order' | 'all';
  /** Language of AI-written text. Absent means 'auto'. */
  language?: OutputLanguage;
}

export interface FuturescapeState {
  input: FutureInput | null;
  consequences: Consequence[];
  generationPhase: 'idle' | 'analyzing' | 'first-order' | 'second-order' | 'third-order' | 'solutions' | 'complete';
  selectedNode: string | null;
  filters: {
    categories: STEEPCategory[];
    sentiments: Sentiment[];
    orders: ConsequenceOrder[];
    timeFrames: TimeFrame[];
    probabilities: Probability[];
    importance: Importance[];
  };
}

export const STEEP_LABELS: Record<STEEPCategory, string> = {
  social: 'Social',
  technological: 'Technological',
  economic: 'Economic',
  environmental: 'Environmental',
  political: 'Political',
  legal: 'Legal',
  ethical: 'Ethical',
};

export const STEEP_DESCRIPTIONS: Record<STEEPCategory, string> = {
  social: 'people, culture & behavior',
  technological: 'tools, infrastructure & innovation',
  economic: 'markets, money & work',
  environmental: 'ecosystems, resources & climate',
  political: 'power, policy & governance',
  legal: 'law, regulation & rights',
  ethical: 'values, fairness & moral norms',
};

export const STEEP_SYMBOLS: Record<STEEPCategory, string> = {
  social: '◉',
  technological: '⬡',
  economic: '◆',
  environmental: '❋',
  political: '⬟',
  legal: '§',
  ethical: '◎',
};





export const PROBABILITY_SYMBOLS: Record<Probability, string> = {
  probable: '●',
  plausible: '◐',
  possible: '○',
};

/** Language for AI-written text. 'auto' writes in the scenario's language.
 *  The backend accepts only the codes in LANGUAGES in backend/prompts/futurescaper/language.py. */
export type OutputLanguage = 'auto' | 'en' | 'es';

export const OUTPUT_LANGUAGES: { code: OutputLanguage; label: string; desc: string }[] = [
  { code: 'auto', label: 'Match scenario', desc: 'Written in the language you describe the scenario in.' },
  { code: 'en', label: 'English', desc: 'English' },
  { code: 'es', label: 'Español', desc: 'Spanish' },
];

export const OUTPUT_LANGUAGE_CODES: OutputLanguage[] = OUTPUT_LANGUAGES.map((l) => l.code);

export const isOutputLanguage = (v: unknown): v is OutputLanguage =>
  typeof v === 'string' && (OUTPUT_LANGUAGE_CODES as string[]).includes(v);

export const OUTPUT_LANGUAGE_LABELS = Object.fromEntries(
  OUTPUT_LANGUAGES.map((l) => [l.code, l.label]),
) as Record<OutputLanguage, string>;

export const HORIZON_LABELS: Record<Horizon, string> = {
  near: '1-3 years',
  medium: '3-10 years',
  far: '10+ years',
};

export const TIMEFRAME_LABELS: Record<TimeFrame, string> = {
  immediate: 'Immediate (days-weeks)',
  'short-term': 'Short-term (months-2 years)',
  'long-term': 'Long-term (2+ years)',
};

export const PROBABILITY_LABELS: Record<Probability, string> = {
  probable: 'Probable (>70%)',
  plausible: 'Plausible (30-70%)',
  possible: 'Possible (<30%)',
};

import { PROBABILITY_COLORS as _PROB_COLORS } from './theme/tokens/colors';

export const PROBABILITY_COLORS: Record<Probability, string> = {
  probable:  _PROB_COLORS.probable.vivid,
  plausible: _PROB_COLORS.plausible.vivid,
  possible:  _PROB_COLORS.possible.vivid,
};

export const ORDER_LABELS: Record<ConsequenceOrder, string> = {
  1: '1st Order (Direct)',
  2: '2nd Order (Ripple)',
  3: '3rd Order (Cascade)',
  4: '4th Order (Systemic)',
  5: '5th Order (Emergent)',
};

export const IMPORTANCE_SIZES: Record<Importance, number> = {
  critical: 1.4,
  high: 1.2,
  medium: 1.0,
  low: 0.8,
};

export type BranchingStrategy = 'asymmetric' | 'balanced' | 'breadth' | 'depth';
export type DensityPreset = 'focused' | 'standard' | 'comprehensive';

export interface GenerationConfig {
  strategy: BranchingStrategy;
  density: DensityPreset;
  /** Imagination for the automatic build. Absent means 'balanced'. */
  imagination?: Imagination;
}

/** Node counts per level that a GenerationConfig resolves to. */
export interface ResolvedGenerationParams {
  firstOrderCount: number;
  secondOrder: {
    mode: 'uniform' | 'priority';
    priorityCount?: number;
    deepChildCount: number;
    lightChildCount?: number;
  };
  thirdOrder: {
    expandCount: number;
    childrenPer: number;
  };
  fourthOrder?: {
    expandCount: number;
    childrenPer: number;
  };
  fifthOrder?: {
    expandCount: number;
    childrenPer: number;
  };
  ideas: {
    leafCount: number;
    ideasPer: number;
  };
  maxOrders: 3 | 4 | 5;
}

export const STRATEGY_LABELS: Record<BranchingStrategy, string> = {
  asymmetric: 'Asymmetric Priority',
  balanced: 'Balanced',
  breadth: 'Breadth-First',
  depth: 'Depth-First',
};

export const STRATEGY_DESCRIPTIONS: Record<BranchingStrategy, string> = {
  asymmetric: 'Importance-driven. Top nodes get deep exploration, others light.',
  balanced: 'Equal branching. Every node gets the same number of children.',
  breadth: 'Wide and shallow. Many first-order nodes, fewer children each.',
  depth: 'Narrow and deep. Fewer starting nodes, long causal chains.',
};

export const DENSITY_LABELS: Record<DensityPreset, string> = {
  focused: 'Focused',
  standard: 'Standard',
  comprehensive: 'Comprehensive',
};

export const DENSITY_DESCRIPTIONS: Record<DensityPreset, string> = {
  focused: 'Quick overview',
  standard: 'Balanced analysis',
  comprehensive: 'Deep dive',
};

export const DEFAULT_GENERATION_CONFIG: GenerationConfig = {
  strategy: 'asymmetric',
  density: 'standard',
  imagination: 'balanced',
};

export type ReportGenerationPhase = 'idle' | 'computing-stats' | 'linking-subjects' | 'synthesizing' | 'ready';

export type InsightType = 'critical-risk' | 'hidden-opportunity' | 'convergence-warning' | 'sentiment-inversion' | 'blind-spot' | 'cross-domain-bridge' | 'leverage-point';

/** A node with several parents that are not siblings. */
export interface ConvergencePoint {
  nodeId: string;
  parentIds: string[];
  parentCount: number;
}

/** A negative node whose subtree holds the most negative descendants. */
export interface LeveragePoint {
  nodeId: string;
  negativeDescendantCount: number;
  descendantIds: string[];
}

/** A chain of nodes where sentiment flips. */
export interface SentimentInversion {
  /** Node ids along the chain, from the first node to the flipped one. */
  chain: string[];
  direction: 'positive-to-negative' | 'negative-to-positive';
}

/** A node whose children span many STEEPLE categories. */
export interface CrossDomainBridge {
  nodeId: string;
  category: STEEPCategory;
  childCategories: STEEPCategory[];
  uniqueCategoryCount: number;
}

/** Insights computed from the graph's shape, without an API call. */
export interface StructuralInsights {
  convergencePoints: ConvergencePoint[];
  leveragePoints: LeveragePoint[];
  sentimentInversions: SentimentInversion[];
  blindSpotCategories: STEEPCategory[];
  crossDomainBridges: CrossDomainBridge[];
}

/** An insight card written by the AI. */
export interface InsightCard {
  type: InsightType;
  title: string;
  description: string;
  consequenceIds: string[];
}

/** An idea recommendation, written by the AI or taken from the graph. */
export interface IdeaRecommendation {
  title: string;
  description: string;
  addressesInsight: string;
  feasibility: 'high' | 'medium' | 'low';
  isExisting: boolean;
  existingNodeId?: string;
}

/** Counts computed from the graph, without an API call. */
export interface GraphStatistics {
  totalConsequences: number;
  totalSolutions: number;
  byCategory: Record<STEEPCategory, number>;
  bySentiment: Record<Sentiment, number>;
  byOrder: Record<ConsequenceOrder, number>;
  byProbability: Record<Probability, number>;
  byImportance: Record<Importance, number>;
  byTimeFrame: Record<TimeFrame, number>;
  criticalNegativeCount: number;
  /** Consequence ids that no action targets. */
  unsolvedConsequenceIds: string[];
  /** Negative consequence ids with critical or high importance. */
  highRiskIds: string[];
  /** Chains of negative consequences whose children are also negative. */
  cascadingRiskChains: string[][];
}

export interface ReportSection {
  id: string;
  title: string;
  icon: string;
  type: 'ai-prose' | 'statistics' | 'methodology';
  content: string;
  /** Consequence ids shown as callout boxes in this section. */
  highlightedConsequenceIds?: string[];
  subsections?: ReportSubSection[];
  /** True in a preview report when the server redacted this section's content. */
  locked?: boolean;
}

/** Counts of the items a preview report holds back until unlock. */
export interface ReportRedaction {
  insightCardsLocked: number;
  ideaRecommendationsLocked: number;
  nextScenariosLocked: number;
  strategicShiftsLocked?: number;
  riskLocked: boolean;
  opportunityLocked: boolean;
}

/** A shift from one state to another that the scenario implies. */
export interface StrategicShift {
  title: string;
  from: string;
  to: string;
  description: string;
  consequenceIds: string[];
}

export interface ReportSubSection {
  id: string;
  title: string;
  type: 'text' | 'metric' | 'list' | 'distribution';
  content: string;
  /** Count per category label, for type 'distribution'. */
  data?: Record<string, number>;
  /** Display label per `data` key, in the report's language. The keys stay in English. */
  dataLabels?: Record<string, string>;
}

export type ScenarioOrigin = 'blind-spot' | 'adjacent' | 'deeper-dive' | 'counterfactual';

/** A suggested follow-on scenario the user can launch as a new futurescape. */
export interface NextScenario {
  title: string;
  /** Why the report suggests this scenario. */
  rationale: string;
  /** Description that seeds the new map. */
  prefilledDescription: string;
  originType: ScenarioOrigin;
  /** Ids of the nodes in the current map that led to this suggestion. */
  relatedConsequenceIds?: string[];
}

export interface ReportData {
  generatedAt: string;
  input: FutureInput;
  statistics: GraphStatistics;
  structuralInsights: StructuralInsights;
  sections: ReportSection[];
  insightCards: InsightCard[];
  ideaRecommendations: IdeaRecommendation[];
  /** Every node of the map, for callouts and the embedded map. */
  consequences: Consequence[];
  /** Related subjects from the knowledge base. */
  subjects?: import('./api/subjects').RelevantSubject[];
  nextScenarios?: NextScenario[];
  strategicShifts?: StrategicShift[];
  /** True when this is a redacted preview of the full report. */
  locked?: boolean;
  /** Server id of the stored full report, sent with the unlock call. */
  reportId?: string;
  /** Key that moves a report made while signed out into the account, sent with unlock or claim after sign-in. */
  claimToken?: string;
  /** Counts of what a preview report holds back. */
  redaction?: ReportRedaction;
  /** Language code of the report's text. Absent means English. */
  language?: string;
}
