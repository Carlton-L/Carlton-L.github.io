import type { Consequence } from '../types';
import type { Size } from './geometry';

export const SEED_ID = 'seed';
export const SEED_SIZE: Size = { w: 300, h: 280 };

export interface LNode extends Size {
  id: string;
  parentIds: string[];
  /** first parent that exists on the map, else the seed */
  primary: string;
  isSeed: boolean;
}
export interface LEdge { s: string; t: string }
export interface LayoutGraph {
  nodes: Map<string, LNode>;
  /** primary-tree children, in map order; iteration order: seed, then map order */
  children: Map<string, string[]>;
  edges: LEdge[];
  /** number of cards in each primary subtree (including itself) */
  size: Map<string, number>;
  /** first-order ancestor of each card ('seed' for the seed) */
  branch: Map<string, string>;
  /** seed first, then consequences in map order */
  list: LNode[];
}

/** Estimates a card's concise-view size from its text length, with the notes chip added when it has notes. */
export function estimateCardSize(c: Pick<Consequence, 'text' | 'title' | 'nodeType' | 'notes'>): Size {
  if (c.nodeType === 'action') return { w: 280, h: 150 };
  const len = (c.text?.length ?? 0) + (c.title?.length ?? 0);
  const w = len > 700 ? 440 : len > 380 ? 360 : 280;
  const cpl = w === 280 ? 23 : w === 360 ? 31 : 39;
  const lines = Math.max(2, Math.ceil(len / cpl));
  return { w, h: 86 + lines * 20 + (c.notes && c.notes.length ? 22 : 0) };
}

export function buildLayoutGraph(
  consequences: Consequence[],
  sizeOf: (c: Consequence) => Size = estimateCardSize,
  seedSize: Size = SEED_SIZE,
): LayoutGraph {
  const nodes = new Map<string, LNode>();
  nodes.set(SEED_ID, { id: SEED_ID, parentIds: [], primary: SEED_ID, isSeed: true, ...seedSize });
  for (const c of consequences) {
    nodes.set(c.id, { id: c.id, parentIds: [...c.parentIds], primary: SEED_ID, isSeed: false, ...sizeOf(c) });
  }
  const children = new Map<string, string[]>([...nodes.keys()].map(id => [id, []]));
  for (const n of nodes.values()) {
    if (n.isSeed) continue;
    n.primary = n.parentIds.find(pid => nodes.has(pid)) ?? SEED_ID;
    children.get(n.primary)!.push(n.id);
  }
  const edges: LEdge[] = [];
  for (const n of nodes.values()) for (const p of n.parentIds) if (nodes.has(p)) edges.push({ s: p, t: n.id });

  const branch = new Map<string, string>([[SEED_ID, SEED_ID]]);
  const order: string[] = [];
  const walk = (root: string) => {
    const stack = [root];
    while (stack.length) {
      const id = stack.pop()!; order.push(id);
      for (const k of children.get(id)!) { branch.set(k, id === SEED_ID ? k : branch.get(id)!); stack.push(k); }
    }
  };
  walk(SEED_ID);
  for (const n of nodes.values()) {
    if (branch.has(n.id)) continue;
    const kids = children.get(n.primary)!; kids.splice(kids.indexOf(n.id), 1);
    n.primary = SEED_ID; children.get(SEED_ID)!.push(n.id);
    branch.set(n.id, n.id); walk(n.id);
  }
  const size = new Map<string, number>();
  for (let i = order.length - 1; i >= 0; i--) {
    const id = order[i];
    size.set(id, 1 + children.get(id)!.reduce((a, k) => a + size.get(k)!, 0));
  }
  return { nodes, children, edges, size, branch, list: [...nodes.values()] };
}

export function subtreeIds(g: LayoutGraph, id: string): string[] {
  const out: string[] = []; const st = [id];
  while (st.length) { const v = st.pop()!; out.push(v); for (const k of g.children.get(v)!) st.push(k); }
  return out;
}

/** centre space (seed centred at the origin) → app top-left positions (seed top-left at the origin) */
export function toTopLeft(g: LayoutGraph, C: Map<string, [number, number]>): Map<string, { x: number; y: number }> {
  const s = g.nodes.get(SEED_ID)!; const sc = C.get(SEED_ID) ?? [0, 0];
  const out = new Map<string, { x: number; y: number }>();
  for (const [id, [x, y]] of C) {
    const n = g.nodes.get(id)!;
    out.set(id, { x: x - sc[0] + s.w / 2 - n.w / 2, y: y - sc[1] + s.h / 2 - n.h / 2 });
  }
  return out;
}
