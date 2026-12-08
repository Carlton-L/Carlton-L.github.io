import type { Consequence } from '../types';
import { getOptimalHandles, type Position } from '../layout';
import { anchor, bboxOf, extAlong, hitDepth, octilinearPoints, polyHits, segHitsRect, segX, type Box, type Pt, type Side, type Size } from './geometry';
import { buildLayoutGraph, estimateCardSize, SEED_ID, SEED_SIZE, subtreeIds, type LayoutGraph } from './graph';

const TAU = Math.PI * 2;
type C2 = [number, number];
type Centres = Map<string, C2>;
interface Route { s: string; t: string; pts: Pt[] }

const angDiff = (a: number, b: number) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d; };

const OPT = { gap: 60, pad: 40, wd: 3, wa: 1.2, wx: 2.5, wu: 3, wdeep: 3, maxPush: 320, wmove: 0.012, maxMoved: 12 };
const W2 = { x: 2, u: 5, o: 20, deep: 6 };

export interface PlaceOptions {
  /** Measured card sizes (React Flow's node.measured); estimated from text otherwise. */
  sizes?: Map<string, Size>;
  seedSize?: Size;
  /** Cards that are not shoved. */
  fixed?: Set<string>;
  /** Allow shoving nearby cards to make room (default true). */
  nudge?: boolean;
}

export interface PlaceResult {
  /** Top-left position for every card placed or moved (the new cards and any shoved ones). */
  positions: Map<string, Position>;
  /** Cards that already had a position and were shoved. */
  moved: Set<string>;
}

function routeC(g: LayoutGraph, s: string, t: string, cs: C2, ct: C2): Route {
  const S = g.nodes.get(s)!, T = g.nodes.get(t)!;
  const sp = { x: cs[0] - S.w / 2, y: cs[1] - S.h / 2 }, tp = { x: ct[0] - T.w / 2, y: ct[1] - T.h / 2 };
  const h = getOptimalHandles(sp, tp);
  const ss = h.sourceHandle.replace('-source', '') as Side, ts = h.targetHandle as Side;
  const a = anchor(sp, S, ss), b = anchor(tp, T, ts);
  return { s, t, pts: octilinearPoints(a[0], a[1], ss, b[0], b[1], ts) };
}

function allRoutes(g: LayoutGraph, C: Centres): Route[] {
  const out: Route[] = [];
  for (const e of g.edges) { const a = C.get(e.s), b = C.get(e.t); if (a && b) out.push(routeC(g, e.s, e.t, a, b)); }
  return out;
}

function crossBetween(A: Route[], B: Route[]): number {
  let n = 0;
  for (const a of A) {
    const ba = bboxOf(a.pts);
    for (const b of B) {
      if (a.s === b.s || a.s === b.t || a.t === b.s || a.t === b.t) continue;
      const bb = bboxOf(b.pts);
      if (ba[2] < bb[0] || bb[2] < ba[0] || ba[3] < bb[1] || bb[3] < ba[1]) continue;
      let hit = false;
      for (let k = 0; k < a.pts.length - 1 && !hit; k++)
        for (let m = 0; m < b.pts.length - 1 && !hit; m++)
          if (segX(a.pts[k], a.pts[k + 1], b.pts[m], b.pts[m + 1])) hit = true;
      if (hit) n++;
    }
  }
  return n;
}

function mapScore(g: LayoutGraph, C: Centres): number {
  const routes = allRoutes(g, C);
  const rects: [string, number, number, number, number][] = [];
  for (const [id, c] of C) { const n = g.nodes.get(id)!; rects.push([id, c[0] - n.w / 2, c[1] - n.h / 2, c[0] + n.w / 2, c[1] + n.h / 2]); }
  let under = 0, overlaps = 0, deep = 0;
  for (const r of routes) {
    const bb = bboxOf(r.pts);
    for (const [id, x0, y0, x1, y1] of rects) {
      if (id === r.s || id === r.t) continue;
      const s: Box = [x0 + 6, y0 + 6, x1 - 6, y1 - 6];
      if (bb[2] < s[0] || bb[0] > s[2] || bb[3] < s[1] || bb[1] > s[3]) continue;
      for (let k = 0; k < r.pts.length - 1; k++) if (segHitsRect(r.pts[k], r.pts[k + 1], s)) { under++; deep += hitDepth(r.pts, [x0, y0, x1, y1]); break; }
    }
  }
  for (let i = 0; i < rects.length; i++) for (let j = i + 1; j < rects.length; j++) {
    const a = rects[i], b = rects[j];
    if (Math.min(a[3], b[3]) - Math.max(a[1], b[1]) > 0 && Math.min(a[4], b[4]) - Math.max(a[2], b[2]) > 0) overlaps++;
  }
  return crossBetween(routes, routes) / 2 * W2.x + under * W2.u + overlaps * W2.o + deep * W2.deep;
}

interface Spot { x: number; under: number; deep: number }

function spotCost(g: LayoutGraph, C: Centres, routes: Route[], id: string, c: C2, pad: number): Spot | null {
  const n = g.nodes.get(id)!;
  for (const [o, oc] of C) {
    if (o === id) continue; const m = g.nodes.get(o)!;
    if (Math.abs(oc[0] - c[0]) < (n.w + m.w) / 2 + pad && Math.abs(oc[1] - c[1]) < (n.h + m.h) / 2 + pad) return null;
  }
  const mine = n.parentIds.filter(p => C.has(p) && p !== id).map(p => routeC(g, p, id, C.get(p)!, c));
  const x = crossBetween(mine, routes.filter(r => r.t !== id));
  let under = 0, deep = 0;
  for (const r of mine) for (const [o, oc] of C) {
    if (o === r.s || o === id) continue; const m = g.nodes.get(o)!;
    const box: Box = [oc[0] - m.w / 2 + 6, oc[1] - m.h / 2 + 6, oc[0] + m.w / 2 - 6, oc[1] + m.h / 2 - 6];
    if (polyHits(r.pts, box)) { under++; deep += hitDepth(r.pts, [box[0] - 6, box[1] - 6, box[2] + 6, box[3] + 6]); }
  }
  const mybox: Box = [c[0] - n.w / 2 + 6, c[1] - n.h / 2 + 6, c[0] + n.w / 2 - 6, c[1] + n.h / 2 - 6];
  for (const r of routes) if (r.s !== id && r.t !== id && polyHits(r.pts, mybox)) { under++; deep += hitDepth(r.pts, [mybox[0] - 6, mybox[1] - 6, mybox[2] + 6, mybox[3] + 6]); }
  return { x, under, deep };
}

interface Cand { c: C2; dm: number; off: number }

function heading(g: LayoutGraph, C: Centres, id: string): number {
  if (id === SEED_ID) return -Math.PI / 2;
  const a = C.get(g.nodes.get(id)!.primary), b = C.get(id);
  if (!a || !b) return -Math.PI / 2;
  return Math.atan2(b[1] - a[1], b[0] - a[0]);
}

function candidates(g: LayoutGraph, C: Centres, id: string, pid: string): Cand[] {
  const n = g.nodes.get(id)!; const pc = C.get(pid)!; const P = g.nodes.get(pid)!;
  const out: Cand[] = [];
  if (pid === SEED_ID) {
    const angs = g.children.get(SEED_ID)!.filter(k => k !== id && C.has(k))
      .map(k => { const q = C.get(k)!; return Math.atan2(q[1] - pc[1], q[0] - pc[0]); }).sort((a, b) => a - b);
    let pref = -Math.PI / 2;
    if (angs.length) {
      let gap = 0;
      for (let i = 0; i < angs.length; i++) {
        const nx = i + 1 < angs.length ? angs[i + 1] : angs[0] + TAU;
        if (nx - angs[i] > gap) { gap = nx - angs[i]; pref = angs[i] + gap / 2; }
      }
    }
    for (const dm of [1, 1.2, 1.45, 1.75, 2.1, 2.6]) for (let k = 0; k < 36; k++) {
      const off = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 36); const a = pref + off;
      const d = (extAlong(P, a) / 2 + extAlong(n, a) / 2 + OPT.gap) * 1.2 * dm;
      out.push({ c: [pc[0] + Math.cos(a) * d, pc[1] + Math.sin(a) * d], dm, off });
    }
    return out;
  }
  const th = heading(g, C, pid);
  const sibs = g.children.get(pid)!.filter(k => k !== id && C.has(k));
  let bias = 0;
  for (const s of sibs) { const q = C.get(s)!; bias += Math.sign(angDiff(Math.atan2(q[1] - pc[1], q[0] - pc[0]), th)); }
  for (const dm of [1, 1.25, 1.55, 1.9, 2.35, 2.9, 3.6]) for (let k = 0; k <= 18; k++) {
    const mag = Math.ceil(k / 2) * (Math.PI / 18); const sgn = k % 2 ? 1 : -1;
    const off = sgn * mag * (bias > 0 ? -1 : 1);
    const a = th + off; const d = (extAlong(P, a) / 2 + extAlong(n, a) / 2 + OPT.gap) * dm;
    out.push({ c: [pc[0] + Math.cos(a) * d, pc[1] + Math.sin(a) * d], dm, off });
  }
  return out;
}

const costOf = (s: Spot, cand: Cand) => OPT.wd * (cand.dm - 1) + OPT.wa * Math.abs(cand.off) + s.x * OPT.wx + s.under * OPT.wu + s.deep * OPT.wdeep;

function placeOne(g: LayoutGraph, C: Centres, newId: string, fixed: Set<string>, nudge: boolean): string[] {
  const n = g.nodes.get(newId)!;
  let pid = n.primary;
  while (!C.has(pid) && pid !== SEED_ID) pid = g.nodes.get(pid)!.primary;

  const routes = allRoutes(g, C);
  const cands = candidates(g, C, newId, pid);
  let best: { cost: number; c: C2; moves: Map<string, C2> | null } | null = null;
  for (const cand of cands) {
    const s = spotCost(g, C, routes, newId, cand.c, OPT.pad); if (!s) continue;
    const cost = costOf(s, cand); if (!best || cost < best.cost) best = { cost, c: cand.c, moves: null };
  }

  if (nudge) {
    const locked = new Set<string>([SEED_ID]);
    for (let v = n.primary; v !== SEED_ID && g.nodes.has(v); v = g.nodes.get(v)!.primary) locked.add(v);
    const base = mapScore(g, C);
    for (const cand of cands) {
      if (cand.dm > 1.25 || Math.abs(cand.off) > Math.PI / 3) continue;
      const c = cand.c; const moves = new Map<string, C2>(); let ok = true; let moved = 0;
      for (const [id, oc] of C) {
        if (id === newId) continue; const m = g.nodes.get(id)!;
        const ox = (n.w + m.w) / 2 + OPT.pad - Math.abs(oc[0] - c[0]), oy = (n.h + m.h) / 2 + OPT.pad - Math.abs(oc[1] - c[1]);
        if (ox <= 0 || oy <= 0) continue;
        if (locked.has(id) || fixed.has(id)) { ok = false; break; }
        const push: C2 = ox < oy ? [ox * Math.sign(oc[0] - c[0] || 1), 0] : [0, oy * Math.sign(oc[1] - c[1] || 1)];
        if (Math.hypot(push[0], push[1]) > OPT.maxPush) { ok = false; break; }
        for (const s of subtreeIds(g, id)) {
          if (moves.has(s) || s === newId || !C.has(s)) continue;
          if (fixed.has(s) || locked.has(s)) { ok = false; break; }
          const q = C.get(s)!; moves.set(s, [q[0] + push[0], q[1] + push[1]]); moved += Math.hypot(push[0], push[1]);
        }
        if (!ok) break;
      }
      if (!ok || !moves.size || moves.size > OPT.maxMoved) continue;
      const T: Centres = new Map(C); for (const [id, q] of moves) T.set(id, q); T.set(newId, c);
      let clash = false;
      for (const [id, q] of moves) {
        const a = g.nodes.get(id)!;
        for (const [o2, oc] of T) {
          if (o2 === id) continue; const b = g.nodes.get(o2)!;
          if (Math.abs(oc[0] - q[0]) < (a.w + b.w) / 2 + OPT.pad * 0.5 && Math.abs(oc[1] - q[1]) < (a.h + b.h) / 2 + OPT.pad * 0.5) {
            if (moves.has(o2)) {
              const p1 = C.get(id)!, p2 = C.get(o2)!;
              if (Math.abs(p1[0] - p2[0]) < (a.w + b.w) / 2 + OPT.pad * 0.5 && Math.abs(p1[1] - p2[1]) < (a.h + b.h) / 2 + OPT.pad * 0.5) continue;
            }
            clash = true; break;
          }
        }
        if (clash) break;
      }
      if (clash) continue;
      const after = mapScore(g, T);
      const cost = OPT.wd * (cand.dm - 1) + OPT.wa * Math.abs(cand.off) + (after - base) * 0.6 + moved * OPT.wmove;
      if (!best || cost < best.cost) best = { cost, c, moves };
    }
  }

  if (!best) {
    const pc = C.get(pid)!; const P = g.nodes.get(pid)!; const th = heading(g, C, pid);
    outer: for (let ring = 1; ring <= 14; ring++) for (let k = 0; k < 48; k++) {
      const a = th + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (TAU / 48);
      const d = (extAlong(P, a) / 2 + extAlong(n, a) / 2 + OPT.gap) * (1 + ring * 0.45);
      const c: C2 = [pc[0] + Math.cos(a) * d, pc[1] + Math.sin(a) * d];
      if (spotCost(g, C, routes, newId, c, OPT.pad)) { best = { cost: 0, c, moves: null }; break outer; }
    }
    if (!best) {
      let maxX = -Infinity; for (const [id, q] of C) maxX = Math.max(maxX, q[0] + g.nodes.get(id)!.w / 2);
      best = { cost: 0, c: [maxX + OPT.gap * 2 + n.w / 2, pc[1]], moves: null };
    }
  }
  const shoved: string[] = [];
  if (best.moves) for (const [id, q] of best.moves) { C.set(id, q); shoved.push(id); }
  C.set(newId, best.c);
  return shoved;
}

/**
 * Places new cards one at a time, parents before children, near their parent on an existing map.
 * Other cards keep their positions unless shoved to make room. Ancestors of the new card, the seed and `fixed` cards are not shoved.
 *
 * @param consequences every card on the map, including the new ones
 * @param positions    top-left positions of the cards already on the map (include 'seed')
 * @param newIds       cards to place; ids that already have a position are ignored
 */
export function placeCards(consequences: Consequence[], positions: Map<string, Position>, newIds: Iterable<string>, options: PlaceOptions = {}): PlaceResult {
  const sizeOf = (c: Consequence) => options.sizes?.get(c.id) ?? estimateCardSize(c);
  const g = buildLayoutGraph(consequences, sizeOf, options.seedSize ?? options.sizes?.get(SEED_ID) ?? SEED_SIZE);
  const C: Centres = new Map();
  for (const [id, p] of positions) {
    const nd = g.nodes.get(id);
    if (nd && Number.isFinite(p.x) && Number.isFinite(p.y)) C.set(id, [p.x + nd.w / 2, p.y + nd.h / 2]);
  }
  if (!C.has(SEED_ID)) { const s = g.nodes.get(SEED_ID)!; C.set(SEED_ID, [s.w / 2, s.h / 2]); }

  const depth = new Map<string, number>([[SEED_ID, 0]]);
  const depthOf = (id: string): number => {
    const seen = new Set<string>(); let v = id; let d = 0;
    while (v !== SEED_ID && !depth.has(v) && !seen.has(v)) { seen.add(v); v = g.nodes.get(v)!.primary; d++; }
    const total = d + (depth.get(v) ?? 0); depth.set(id, total); return total;
  };
  const index = new Map(consequences.map((c, i) => [c.id, i]));
  const todo = [...new Set(newIds)].filter(id => g.nodes.has(id) && id !== SEED_ID && !C.has(id))
    .sort((a, b) => depthOf(a) - depthOf(b) || (index.get(a)! - index.get(b)!));

  const touched = new Set<string>(); const moved = new Set<string>();
  const fixed = options.fixed ?? new Set<string>();
  for (const id of todo) {
    for (const s of placeOne(g, C, id, fixed, options.nudge !== false)) { touched.add(s); if (!todo.includes(s)) moved.add(s); }
    touched.add(id);
  }
  const out = new Map<string, Position>();
  for (const id of touched) { const c = C.get(id)!; const nd = g.nodes.get(id)!; out.set(id, { x: c[0] - nd.w / 2, y: c[1] - nd.h / 2 }); }
  return { positions: out, moved };
}
