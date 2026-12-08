import {
  type Consequence,
  type FutureInput,
  type StructuralInsights,
  type NextScenario,
} from '../types';
import { type ReportText, reportText } from '../i18n/reportText';

/** Removes node id references such as "(c3-1778106525560-2)", "(s-1)", "(idea1)" or "(seed)" from text and tidies the spacing. */
export function stripConsequenceRefs(text: string): string {
  if (!text) return '';
  return text
    .replace(/\s*\((?:c\d[\w-]*|s-?\d[\w-]*|idea\d*[\w-]*|seed)\)/gi, '')
    .replace(/\s{2,}/g, ' ')
    .replace(/\s+([.,;:])/g, '$1')
    .trim();
}

function byId(consequences: Consequence[]): Map<string, Consequence> {
  return new Map(consequences.map(c => [c.id, c]));
}

function topImportant(consequences: Consequence[]): Consequence[] {
  const rank: Record<string, number> = { critical: 0, high: 1, medium: 2, low: 3 };
  return [...consequences]
    .filter(c => !c.nodeType || c.nodeType === 'consequence')
    .sort((a, b) => (rank[a.importance ?? 'medium'] ?? 2) - (rank[b.importance ?? 'medium'] ?? 2));
}

/**
 * Builds up to 4 follow-on scenarios without an LLM call: up to two blind-spot categories,
 * a deeper dive on the top leverage or convergence node, a counterfactual, and an adjacent scenario.
 */
export function generateNextScenariosHeuristic(
  input: FutureInput,
  consequences: Consequence[],
  insights: StructuralInsights,
  T: ReportText = reportText('en'),
): NextScenario[] {
  const N = T.build.next;
  const lookup = byId(consequences);
  const out: NextScenario[] = [];
  const title = input.title;

  for (const cat of (insights.blindSpotCategories || []).slice(0, 2)) {
    const label = T.category[cat] ?? cat;
    out.push({
      title: N.dimensionTitle(label, title),
      rationale: N.dimensionRationale(label),
      prefilledDescription: N.dimensionDesc(label, title),
      originType: 'blind-spot',
    });
  }

  const leverage = insights.leveragePoints?.[0];
  const convergence = insights.convergencePoints?.[0];
  const focusId = leverage?.nodeId ?? convergence?.nodeId;
  const focus = focusId ? lookup.get(focusId) : topImportant(consequences)[0];
  if (focus) {
    const subject = focus.title || focus.text;
    out.push({
      title: N.dominatesTitle((focus.title || focus.text).slice(0, 48)),
      rationale: N.dominatesRationale,
      prefilledDescription: N.dominatesDesc(subject),
      originType: 'deeper-dive',
      relatedConsequenceIds: focus.id ? [focus.id] : undefined,
    });
  }

  out.push({
    title: N.oppositeTitle(title),
    rationale: N.oppositeRationale,
    prefilledDescription: N.oppositeDesc(title),
    originType: 'counterfactual',
  });

  const strongest = topImportant(consequences).find(c => c.sentiment !== 'neutral');
  if (strongest && out.length < 4) {
    const subject = strongest.title || strongest.text;
    out.push({
      title: N.adjacentTitle(subject.slice(0, 44)),
      rationale: N.adjacentRationale,
      prefilledDescription: N.adjacentDesc(subject),
      originType: 'adjacent',
      relatedConsequenceIds: strongest.id ? [strongest.id] : undefined,
    });
  }

  return out.slice(0, 4);
}
