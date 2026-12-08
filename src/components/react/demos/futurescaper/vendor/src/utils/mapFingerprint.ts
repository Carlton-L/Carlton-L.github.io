import type { Consequence } from '../types';

function hashString(s: string): string {
  let h = 5381;
  for (let i = 0; i < s.length; i++) {
    h = ((h << 5) + h + s.charCodeAt(i)) >>> 0;
  }
  return h.toString(36) + s.length.toString(36);
}

/** Hashes each saved node's id, text, parents, category and node type. Positions, drafts and empty nodes do not count. */
export function mapFingerprint(consequences: Consequence[]): string {
  const parts = consequences
    .filter((c) => !c.draft && c.text && c.text.trim() !== '')
    .map((c) =>
      [
        c.id,
        c.text.trim(),
        [...c.parentIds].sort().join(','),
        c.category,
        c.nodeType ?? 'consequence',
      ].join('|'),
    )
    .sort();
  return hashString(parts.join('\n'));
}
