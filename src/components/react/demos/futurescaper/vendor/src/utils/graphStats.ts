import {
  type Consequence,
  type GraphStatistics,
  type StructuralInsights,
  type ConvergencePoint,
  type LeveragePoint,
  type SentimentInversion,
  type CrossDomainBridge,
  type STEEPCategory,
  type Sentiment,
  type ConsequenceOrder,
  type Probability,
  type Importance,
  type TimeFrame,
} from '../types';

const STEEP_CATEGORIES: STEEPCategory[] = ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'];
const SENTIMENTS: Sentiment[] = ['positive', 'negative', 'neutral'];
const ORDERS: ConsequenceOrder[] = [1, 2, 3, 4, 5];
const PROBABILITIES: Probability[] = ['probable', 'plausible', 'possible'];
const IMPORTANCE_LEVELS: Importance[] = ['critical', 'high', 'medium', 'low'];
const TIMEFRAMES: TimeFrame[] = ['immediate', 'short-term', 'long-term'];

function initRecord<K extends string | number>(keys: readonly K[]): Record<K, number> {
  const rec = {} as Record<K, number>;
  for (const k of keys) rec[k] = 0;
  return rec;
}

function findCascadingRiskChains(consequences: Consequence[]): string[][] {
  const negatives = new Set(
    consequences
      .filter(c => c.sentiment === 'negative' && (!c.nodeType || c.nodeType === 'consequence'))
      .map(c => c.id)
  );

  const childrenOf = new Map<string, string[]>();
  for (const c of consequences) {
    if (!c.nodeType || c.nodeType === 'consequence') {
      for (const pid of c.parentIds) {
        if (!childrenOf.has(pid)) childrenOf.set(pid, []);
        childrenOf.get(pid)!.push(c.id);
      }
    }
  }

  const chains: string[][] = [];

  for (const id of negatives) {
    const c = consequences.find(n => n.id === id);
    if (!c) continue;
    const isRoot = c.parentIds.length === 0
      || c.parentIds.every(pid => pid === 'seed' || !negatives.has(pid));
    if (!isRoot) continue;

    const stack: { nodeId: string; path: string[] }[] = [{ nodeId: id, path: [id] }];
    while (stack.length > 0) {
      const { nodeId, path } = stack.pop()!;
      const kids = (childrenOf.get(nodeId) || []).filter(kid => negatives.has(kid));

      if (kids.length === 0) {
        if (path.length >= 2) chains.push(path);
      } else {
        for (const kid of kids) {
          if (!path.includes(kid)) {
            stack.push({ nodeId: kid, path: [...path, kid] });
          }
        }
      }
    }
  }

  const longestByRoot = new Map<string, string[]>();
  for (const chain of chains) {
    const root = chain[0];
    if (!longestByRoot.has(root) || chain.length > longestByRoot.get(root)!.length) {
      longestByRoot.set(root, chain);
    }
  }

  return Array.from(longestByRoot.values()).sort((a, b) => b.length - a.length);
}

/** Counts the map's consequences and actions by category, sentiment, order and metrics, and finds risk chains. */
export function computeGraphStatistics(
  consequences: Consequence[],
): GraphStatistics {
  const nodes = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');

  const byCategory = initRecord(STEEP_CATEGORIES);
  const bySentiment = initRecord(SENTIMENTS);
  const byOrder = initRecord(ORDERS);
  const byProbability = initRecord(PROBABILITIES);
  const byImportance = initRecord(IMPORTANCE_LEVELS);
  const byTimeFrame = initRecord(TIMEFRAMES);

  let criticalNegativeCount = 0;
  const highRiskIds: string[] = [];

  for (const c of nodes) {
    byCategory[c.category]++;
    bySentiment[c.sentiment]++;
    byOrder[c.order]++;
    if (c.probability) byProbability[c.probability]++;
    if (c.importance) byImportance[c.importance]++;
    if (c.timeFrame) byTimeFrame[c.timeFrame]++;

    if (c.sentiment === 'negative' && (c.importance === 'critical' || c.importance === 'high')) {
      criticalNegativeCount++;
      highRiskIds.push(c.id);
    }
  }

  const actionNodes = consequences.filter(c => c.nodeType === 'action');

  const solvedIds = new Set(
    actionNodes.flatMap(n => n.parentIds.filter(pid => pid !== 'seed')),
  );
  const unsolvedConsequenceIds = nodes
    .filter(c => !solvedIds.has(c.id))
    .map(c => c.id);

  const totalSolutions = actionNodes.length;

  const cascadingRiskChains = findCascadingRiskChains(consequences);

  return {
    totalConsequences: nodes.length,
    totalSolutions,
    byCategory,
    bySentiment,
    byOrder,
    byProbability,
    byImportance,
    byTimeFrame,
    criticalNegativeCount,
    unsolvedConsequenceIds,
    highRiskIds,
    cascadingRiskChains,
  };
}

function buildChildrenMap(consequences: Consequence[]): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const c of consequences) {
    if (!c.nodeType || c.nodeType === 'consequence') {
      for (const pid of c.parentIds) {
        if (!map.has(pid)) map.set(pid, []);
        map.get(pid)!.push(c.id);
      }
    }
  }
  return map;
}

function findConvergencePoints(consequences: Consequence[]): ConvergencePoint[] {
  const nodes = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');
  return nodes
    .filter(c => c.parentIds.length >= 2 && !c.parentIds.includes('seed'))
    .map(c => ({
      nodeId: c.id,
      parentIds: c.parentIds,
      parentCount: c.parentIds.length,
    }))
    .sort((a, b) => b.parentCount - a.parentCount);
}

function findLeveragePoints(consequences: Consequence[]): LeveragePoint[] {
  const nodes = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');
  const negativeIds = new Set(nodes.filter(c => c.sentiment === 'negative').map(c => c.id));
  const childrenOf = buildChildrenMap(consequences);

  const results: LeveragePoint[] = [];

  for (const id of negativeIds) {
    const descendants: string[] = [];
    const queue = [...(childrenOf.get(id) || [])];
    const seen = new Set<string>();

    while (queue.length > 0) {
      const kid = queue.shift()!;
      if (seen.has(kid)) continue;
      seen.add(kid);
      if (negativeIds.has(kid)) {
        descendants.push(kid);
        const grandkids = childrenOf.get(kid) || [];
        queue.push(...grandkids);
      }
    }

    if (descendants.length >= 1) {
      results.push({
        nodeId: id,
        negativeDescendantCount: descendants.length,
        descendantIds: descendants,
      });
    }
  }

  return results.sort((a, b) => b.negativeDescendantCount - a.negativeDescendantCount);
}

function findSentimentInversions(consequences: Consequence[]): SentimentInversion[] {
  const nodes = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');
  const byId = new Map(nodes.map(c => [c.id, c]));
  const childrenOf = buildChildrenMap(consequences);

  const inversions: SentimentInversion[] = [];

  for (const c of nodes) {
    if (c.sentiment === 'neutral') continue;
    const startSentiment = c.sentiment;
    const targetSentiment = startSentiment === 'positive' ? 'negative' : 'positive';

    const queue: { id: string; path: string[] }[] = [{ id: c.id, path: [c.id] }];
    const seen = new Set<string>([c.id]);

    while (queue.length > 0) {
      const { id, path } = queue.shift()!;
      const kids = childrenOf.get(id) || [];

      for (const kid of kids) {
        if (seen.has(kid)) continue;
        seen.add(kid);
        const kidNode = byId.get(kid);
        if (!kidNode) continue;
        const newPath = [...path, kid];

        if (kidNode.sentiment === targetSentiment && newPath.length >= 2) {
          inversions.push({
            chain: newPath,
            direction: startSentiment === 'positive' ? 'positive-to-negative' : 'negative-to-positive',
          });
          break;
        }

        if (kidNode.sentiment === startSentiment || kidNode.sentiment === 'neutral') {
          queue.push({ id: kid, path: newPath });
        }
      }
    }
  }

  const unique = inversions
    .sort((a, b) => b.chain.length - a.chain.length)
    .filter((inv, i, arr) => {
      return !arr.some((other, j) =>
        j < i && other.chain.length > inv.chain.length &&
        other.chain.slice(0, inv.chain.length).every((id, k) => id === inv.chain[k])
      );
    });

  return unique.slice(0, 10);
}

function findBlindSpots(byCategory: Record<STEEPCategory, number>): STEEPCategory[] {
  const counts = Object.values(byCategory);
  const total = counts.reduce((sum, n) => sum + n, 0);
  if (total === 0) return STEEP_CATEGORIES.slice();

  const avg = total / STEEP_CATEGORIES.length;
  const threshold = avg * 0.3;

  return (Object.entries(byCategory) as [STEEPCategory, number][])
    .filter(([, count]) => count <= threshold)
    .map(([cat]) => cat);
}

function findCrossDomainBridges(consequences: Consequence[]): CrossDomainBridge[] {
  const nodes = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');
  const byId = new Map(nodes.map(c => [c.id, c]));
  const childrenOf = buildChildrenMap(consequences);

  const bridges: CrossDomainBridge[] = [];

  for (const c of nodes) {
    const kids = childrenOf.get(c.id) || [];
    const kidCategories = kids
      .map(kid => byId.get(kid)?.category)
      .filter(Boolean) as STEEPCategory[];

    const uniqueCategories = [...new Set(kidCategories)];

    if (uniqueCategories.length >= 3) {
      bridges.push({
        nodeId: c.id,
        category: c.category,
        childCategories: uniqueCategories,
        uniqueCategoryCount: uniqueCategories.length,
      });
    }
  }

  return bridges.sort((a, b) => b.uniqueCategoryCount - a.uniqueCategoryCount);
}

/** Finds convergence points, leverage points, sentiment inversions, blind spots and cross-domain bridges. */
export function computeStructuralInsights(
  consequences: Consequence[],
  stats: GraphStatistics,
): StructuralInsights {
  return {
    convergencePoints: findConvergencePoints(consequences),
    leveragePoints: findLeveragePoints(consequences),
    sentimentInversions: findSentimentInversions(consequences),
    blindSpotCategories: findBlindSpots(stats.byCategory),
    crossDomainBridges: findCrossDomainBridges(consequences),
  };
}
