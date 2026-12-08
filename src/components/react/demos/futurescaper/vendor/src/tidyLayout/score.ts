import { anchor, bboxOf, hitDepth, octilinearPoints, segHitsRect, segX, type Box, type Pt, type Side } from './geometry';
import { getOptimalHandles } from '../layout';
import { DynGrid } from './grid';
import { SEED_ID, type LayoutGraph } from './graph';
import type { Centers } from './sector';

export interface ScoreWeights { x: number; u: number; o: number; deep?: number }
interface Route { pts: Pt[]; bb: Box }
/** Map of moved card id → group; all cards in one group shift by the same vector. */
export type RigidGroups = Map<string, number>;

/** Incremental layout score: weighted crossings, lines under cards, card overlaps and line depth. */
export class Scorer {
  private readonly W: ScoreWeights;
  private readonly ix: Map<string, number>;
  private readonly w: Float64Array; private readonly h: Float64Array;
  private readonly x: Float64Array; private readonly y: Float64Array;
  private readonly sx: number; private readonly sy: number;
  private readonly edges: { s: number; t: number }[];
  private readonly inc: number[][];
  private readonly routes: Route[];
  private readonly gc: DynGrid; private readonly ge: DynGrid;
  private lastO = 0;
  /** Change in the number of overlapping card pairs from the last delta() call. */
  overlapDelta = 0;

  constructor(g: LayoutGraph, C: Centers, W: ScoreWeights) {
    this.W = W;
    const ids = [...C.keys()]; this.ix = new Map(ids.map((id, i) => [id, i]));
    const n = ids.length;
    this.w = new Float64Array(n); this.h = new Float64Array(n); this.x = new Float64Array(n); this.y = new Float64Array(n);
    const s = g.nodes.get(SEED_ID)!; const sc = C.get(SEED_ID) ?? [0, 0];
    ids.forEach((id, i) => {
      const nd = g.nodes.get(id)!; this.w[i] = nd.w; this.h[i] = nd.h; const c = C.get(id)!;
      this.x[i] = c[0] - sc[0] + s.w / 2 - nd.w / 2; this.y[i] = c[1] - sc[1] + s.h / 2 - nd.h / 2;
    });
    this.sx = sc[0] - s.w / 2; this.sy = sc[1] - s.h / 2;
    this.edges = g.edges.filter(e => this.ix.has(e.s) && this.ix.has(e.t)).map(e => ({ s: this.ix.get(e.s)!, t: this.ix.get(e.t)! }));
    this.inc = Array.from({ length: n }, () => [] as number[]);
    this.edges.forEach((e, k) => { this.inc[e.s].push(k); this.inc[e.t].push(k); });
    this.routes = this.edges.map((_, k) => this.route(k));
    this.gc = new DynGrid(n); this.ge = new DynGrid(this.edges.length);
    for (let i = 0; i < n; i++) this.gc.set(i, this.box(i));
    this.routes.forEach((r, k) => this.ge.set(k, r.bb));
  }

  private box(i: number): Box { return [this.x[i], this.y[i], this.x[i] + this.w[i], this.y[i] + this.h[i]]; }

  private route(k: number): Route {
    const e = this.edges[k];
    const sp = { x: this.x[e.s], y: this.y[e.s] }, tp = { x: this.x[e.t], y: this.y[e.t] };
    const h = getOptimalHandles(sp, tp);
    const ss = h.sourceHandle.replace('-source', '') as Side, ts = h.targetHandle as Side;
    const a = anchor(sp, { w: this.w[e.s], h: this.h[e.s] }, ss), b = anchor(tp, { w: this.w[e.t], h: this.h[e.t] }, ts);
    const pts = octilinearPoints(a[0], a[1], ss, b[0], b[1], ts);
    return { pts, bb: bboxOf(pts) };
  }

  private local(Sset: Set<number>, Aset: Set<number>, Slist: number[], Alist: number[], I: Map<number, number> | null, G: Map<number, number> | null): number {
    const { W } = this; let X = 0, U = 0, O = 0, D = 0;
    const cross = (k: number, m: number) => {
      const ek = this.edges[k], em = this.edges[m];
      if (ek.s === em.s || ek.s === em.t || ek.t === em.s || ek.t === em.t) return;
      const A2 = this.routes[k].bb, B = this.routes[m].bb;
      if (A2[2] < B[0] || B[2] < A2[0] || A2[3] < B[1] || B[3] < A2[1]) return;
      const pa = this.routes[k].pts, pb = this.routes[m].pts;
      for (let i = 0; i < pa.length - 1; i++) for (let j = 0; j < pb.length - 1; j++) if (segX(pa[i], pa[i + 1], pb[j], pb[j + 1])) { X++; return; }
    };
    const under = (k: number, c: number) => {
      const e = this.edges[k]; if (c === e.s || c === e.t) return;
      const r = this.routes[k]; const x0 = this.x[c], y0 = this.y[c], x1 = x0 + this.w[c], y1 = y0 + this.h[c];
      const s: Box = [x0 + 6, y0 + 6, x1 - 6, y1 - 6]; const bb = r.bb;
      if (bb[2] < s[0] || bb[0] > s[2] || bb[3] < s[1] || bb[1] > s[3]) return;
      for (let q = 0; q < r.pts.length - 1; q++) if (segHitsRect(r.pts[q], r.pts[q + 1], s)) { U++; if (W.deep) D += hitDepth(r.pts, [x0, y0, x1, y1]); return; }
    };
    const ov = (a: number, b: number) => {
      if (Math.min(this.x[a] + this.w[a], this.x[b] + this.w[b]) - Math.max(this.x[a], this.x[b]) > 0 &&
          Math.min(this.y[a] + this.h[a], this.y[b] + this.h[b]) - Math.max(this.y[a], this.y[b]) > 0) O++;
    };
    for (let i = 0; i < Alist.length; i++) {
      const k = Alist[i];
      this.ge.each(this.routes[k].bb, m => { if (!Aset.has(m)) cross(k, m); });
      const gk = I ? I.get(k) : undefined;
      for (let j = i + 1; j < Alist.length; j++) if (gk === undefined || I!.get(Alist[j]) !== gk) cross(k, Alist[j]);
      this.gc.each(this.routes[k].bb, c => { if (!Sset.has(c)) under(k, c); });
      for (const c of Slist) if (gk === undefined || G!.get(c) !== gk) under(k, c);
    }
    for (let i = 0; i < Slist.length; i++) {
      const c = Slist[i]; const b = this.box(c);
      this.ge.each(b, k => { if (!Aset.has(k)) under(k, c); });
      this.gc.each(b, o => { if (!Sset.has(o)) ov(c, o); });
      for (let j = i + 1; j < Slist.length; j++) if (!G || G.get(c) !== G.get(Slist[j])) ov(c, Slist[j]);
    }
    this.lastO = O;
    return X * W.x + U * W.u + O * W.o + D * (W.deep ?? 0);
  }

  /** Score change if `moves` (id → new centre) were applied; applied for real when `commit`. */
  delta(moves: Map<string, [number, number]>, commit = false, rigid: RigidGroups | null = null): number {
    const S = new Set<number>(); const A = new Set<number>();
    for (const id of moves.keys()) { const i = this.ix.get(id)!; S.add(i); for (const k of this.inc[i]) A.add(k); }
    const Sl = [...S], Al = [...A];
    let I: Map<number, number> | null = null, G: Map<number, number> | null = null;
    if (rigid) {
      G = new Map(); for (const [id, grp] of rigid) G.set(this.ix.get(id)!, grp);
      I = new Map(); for (const k of Al) { const e = this.edges[k]; const a = G.get(e.s), b = G.get(e.t); if (a !== undefined && a === b) I.set(k, a); }
    }
    const before = this.local(S, A, Sl, Al, I, G); const oBefore = this.lastO;
    const saved: [number, number, number][] = [];
    for (const [id, c] of moves) {
      const i = this.ix.get(id)!; saved.push([i, this.x[i], this.y[i]]);
      this.x[i] = c[0] - this.sx - this.w[i] / 2; this.y[i] = c[1] - this.sy - this.h[i] / 2;
    }
    const savedR = Al.map(k => [k, this.routes[k]] as const);
    for (const k of Al) this.routes[k] = this.route(k);
    const after = this.local(S, A, Sl, Al, I, G); this.overlapDelta = this.lastO - oBefore;
    if (!commit) {
      for (const [i, x, y] of saved) { this.x[i] = x; this.y[i] = y; }
      for (const [k, r] of savedR) this.routes[k] = r;
    } else {
      for (const i of Sl) this.gc.set(i, this.box(i));
      for (const k of Al) this.ge.set(k, this.routes[k].bb);
    }
    return after - before;
  }
}
