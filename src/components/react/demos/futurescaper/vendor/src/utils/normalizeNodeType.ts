import type { Consequence, NodeType } from '../types';

/** Returns 'consequence' for 'consequence', undefined for a missing value, and 'action' for anything else, legacy 'solution' and 'idea' included. */
export function normalizeNodeType(raw: unknown): NodeType | undefined {
  if (raw === undefined || raw === null) return undefined;
  if (raw === 'consequence') return 'consequence';
  if (raw === 'action') return 'action';
  return 'action';
}

/** Returns the consequences with node types passed through `normalizeNodeType`. */
export function migrateConsequenceNodeTypes(consequences: Consequence[]): Consequence[] {
  return consequences.map((c) => {
    const nt = normalizeNodeType(c.nodeType);
    return nt === c.nodeType ? c : { ...c, nodeType: nt };
  });
}
