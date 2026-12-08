import type { Consequence } from '../types';

/** True for a node that is not a draft and has non-empty text. */
export function isPersistableConsequence(c: Consequence): boolean {
  if (c.draft) return false;
  return typeof c.text === 'string' && c.text.trim() !== '';
}

/** Drops draft nodes and nodes with empty text. */
export function dropEmptyConsequences(consequences: Consequence[]): Consequence[] {
  return consequences.filter(isPersistableConsequence);
}
