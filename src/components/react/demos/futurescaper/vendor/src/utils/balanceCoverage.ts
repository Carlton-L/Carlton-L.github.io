import type { Consequence, STEEPCategory, BranchingStrategy, Importance } from '../types';

/** Fewest consequences a map needs before coverage balancing is offered. */
export const MIN_COVERAGE_NODES = 8;

/** Most new consequences per selected dimension on each Balance run. */
export const BALANCE_BUDGET = 3;

const THIN_FRACTION = 0.6;

const MAX_ORDER = 5;

/** The STEEPLE dimensions in display order. */
export const STEEP_ORDER: STEEPCategory[] = [
  'social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical',
];

const IMPACT_RANK: Record<Importance, number> = { critical: 4, high: 3, medium: 2, low: 1 };
const impactOf = (c: Consequence): number => IMPACT_RANK[c.importance ?? 'medium'] ?? 2;

/** True when `count` is under 60% of an even share of `total` across the STEEPLE dimensions. */
export function isDimensionThin(count: number, total: number): boolean {
  if (total <= 0) return false;
  return count < (total / STEEP_ORDER.length) * THIN_FRACTION;
}

/** Returns the thin dimensions in `STEEP_ORDER`. */
export function thinDimensions(
  byCategory: Record<string, number>,
  total: number,
): STEEPCategory[] {
  return STEEP_ORDER.filter((d) => isDimensionThin(byCategory[d] ?? 0, total));
}

/** A parent to generate balancing children from. */
export interface BalanceTarget {
  parentId: string;
  /** Children to generate from this parent. */
  count: number;
}

// design: DR-20261130-balance-only-deepens
/**
 * Picks existing consequences to add children to for a thin dimension, with child counts summing to at most `budget`.
 * asymmetric: the highest-impact nodes, 2 + 1. balanced: the highest-impact node per order, one each.
 * breadth: the shallowest nodes, one each. depth: the deepest leaves, 2 + 1.
 */
export function planBalanceTargets(
  consequences: Consequence[],
  strategy: BranchingStrategy,
  budget: number = BALANCE_BUDGET,
): BalanceTarget[] {
  const candidates = consequences.filter(
    (c) => !c.draft
      && !c.id.startsWith('placeholder-')
      && c.nodeType !== 'action'
      && c.text.trim() !== ''
      && c.order < MAX_ORDER,
  );
  if (candidates.length === 0) return [];

  const parentIds = new Set(consequences.flatMap((c) => c.parentIds));
  const isLeaf = (c: Consequence) => !parentIds.has(c.id);

  const spread = (parents: Consequence[]): BalanceTarget[] =>
    parents.slice(0, budget).map((p) => ({ parentId: p.id, count: 1 }));

  const concentrate = (parents: Consequence[]): BalanceTarget[] => {
    if (parents.length === 0) return [];
    if (parents.length === 1) return [{ parentId: parents[0].id, count: budget }];
    const first = Math.min(budget, 2);
    const rest = budget - first;
    const out: BalanceTarget[] = [{ parentId: parents[0].id, count: first }];
    if (rest > 0) out.push({ parentId: parents[1].id, count: rest });
    return out;
  };

  switch (strategy) {
    case 'depth': {
      const deepFirst = [...candidates].sort((a, b) => b.order - a.order || impactOf(b) - impactOf(a));
      const leaves = deepFirst.filter(isLeaf);
      return concentrate(leaves.length ? leaves : deepFirst);
    }
    case 'breadth': {
      const shallowFirst = [...candidates].sort((a, b) => a.order - b.order || impactOf(b) - impactOf(a));
      return spread(shallowFirst);
    }
    case 'balanced': {
      const perOrder = new Map<number, Consequence>();
      for (const c of candidates) {
        const cur = perOrder.get(c.order);
        if (!cur || impactOf(c) > impactOf(cur)) perOrder.set(c.order, c);
      }
      const ordered = [...perOrder.entries()].sort((a, b) => a[0] - b[0]).map((e) => e[1]);
      return spread(ordered);
    }
    case 'asymmetric':
    default: {
      const byImpact = [...candidates].sort((a, b) => impactOf(b) - impactOf(a) || a.order - b.order);
      return concentrate(byImpact);
    }
  }
}
