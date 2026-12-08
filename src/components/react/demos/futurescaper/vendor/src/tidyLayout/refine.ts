import { extAlong } from './geometry';
import { SEED_ID, subtreeIds, type LayoutGraph } from './graph';
import { Scorer, type RigidGroups } from './score';
import type { Centers } from './sector';

const TAU = Math.PI * 2;
type Moves = Map<string, [number, number]>;

export interface RefineOptions { passes: number; pull: boolean; target: number; pad: number; maxEval: number }
export const REFINE_DEFAULTS: RefineOptions = { passes: 2, pull: true, target: 1.0, pad: 40, maxEval: 900 };

/** Mirrors and swaps subtrees when the score improves, then pulls each subtree toward its parent until it would collide. */
export function refineLayout(g: LayoutGraph, input: Centers, opts: Partial<RefineOptions> = {}): Centers {
  const o: RefineOptions = { ...REFINE_DEFAULTS, ...opts };
  const C: Centers = new Map(input);
  const sc = new Scorer(g, C, { x: 3, u: 2, o: 12 });
  const subs = new Map<string, string[]>();
  const sub = (id: string) => { let s = subs.get(id); if (!s) subs.set(id, s = subtreeIds(g, id)); return s; };
  const tryMoves = (moves: Moves, strict: boolean, groups: RigidGroups | null = null) => {
    const d = sc.delta(moves, false, groups);
    if (sc.overlapDelta > 0) return false;
    if (strict ? d < 0 : d <= 0) { sc.delta(moves, true); for (const [id, c] of moves) C.set(id, c); return true; }
    return false;
  };

  let evals = 0;
  for (let pass = 0; pass < o.passes; pass++) {
    for (const [v, ks] of g.children) {
      if (ks.length < 1) continue;
      for (const k of ks) {
        if (evals++ > o.maxEval) break;
        const s = sub(k); if (s.length < 2) continue;
        const pc = C.get(v)!, kc = C.get(k)!; const ax = Math.atan2(kc[1] - pc[1], kc[0] - pc[0]);
        const cs = Math.cos(2 * ax), sn = Math.sin(2 * ax); const mv: Moves = new Map();
        for (const id of s) { const c = C.get(id)!; const dx = c[0] - kc[0], dy = c[1] - kc[1]; mv.set(id, [kc[0] + dx * cs + dy * sn, kc[1] + dx * sn - dy * cs]); }
        tryMoves(mv, true);
      }
      for (let i = 0; i < ks.length; i++) for (let j = i + 1; j < ks.length; j++) {
        if (evals++ > o.maxEval) break;
        const a = C.get(ks[i])!, b = C.get(ks[j])!; const mv: Moves = new Map(); const grp: RigidGroups = new Map();
        for (const id of sub(ks[i])) { const c = C.get(id)!; mv.set(id, [c[0] + (b[0] - a[0]), c[1] + (b[1] - a[1])]); grp.set(id, 1); }
        for (const id of sub(ks[j])) { const c = mv.get(id) ?? C.get(id)!; mv.set(id, [c[0] + (a[0] - b[0]), c[1] + (a[1] - b[1])]); grp.set(id, 2); }
        tryMoves(mv, true, grp);
      }
    }
  }

  if (o.pull) {
    const order: string[] = []; (function walk(v: string) { order.push(v); for (const k of g.children.get(v)!) walk(k); })(SEED_ID);
    for (let it = 0; it < 3; it++) for (const v of order) {
      if (v === SEED_ID) continue; const pid = g.nodes.get(v)!.primary;
      const pc = C.get(pid)!, vc = C.get(v)!; const Nn = g.nodes.get(v)!, Pn = g.nodes.get(pid)!;
      const th = Math.atan2(vc[1] - pc[1], vc[0] - pc[0]);
      const ideal = (extAlong(Pn, th) / 2 + extAlong(Nn, th) / 2 + 70) * o.target;
      const cur = Math.hypot(vc[0] - pc[0], vc[1] - pc[1]);
      if (cur <= ideal + 5) continue;
      const s = sub(v); const subSet = new Set(s);
      let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity, maxW = 0, maxH = 0;
      for (const id of s) { const c = C.get(id)!, n = g.nodes.get(id)!; bx0 = Math.min(bx0, c[0]); by0 = Math.min(by0, c[1]); bx1 = Math.max(bx1, c[0]); by1 = Math.max(by1, c[1]); maxW = Math.max(maxW, n.w); maxH = Math.max(maxH, n.h); }
      const sweepX = -Math.cos(th) * (cur - ideal), sweepY = -Math.sin(th) * (cur - ideal);
      const rx0 = Math.min(bx0, bx0 + sweepX) - maxW - 500 - o.pad, rx1 = Math.max(bx1, bx1 + sweepX) + maxW + 500 + o.pad;
      const ry0 = Math.min(by0, by0 + sweepY) - maxH - 500 - o.pad, ry1 = Math.max(by1, by1 + sweepY) + maxH + 500 + o.pad;
      const others: [{ w: number; h: number }, [number, number]][] = [];
      for (const [o2, oc] of C) { if (subSet.has(o2)) continue; if (oc[0] < rx0 || oc[0] > rx1 || oc[1] < ry0 || oc[1] > ry1) continue; others.push([g.nodes.get(o2)!, oc]); }
      let lo = 0, hi = cur - ideal, okD = 0;
      for (let b = 0; b < 7; b++) {
        const mid = (lo + hi) / 2; const dx = -Math.cos(th) * mid, dy = -Math.sin(th) * mid;
        let clash = false;
        for (const id of s) {
          const c = C.get(id)!, n = g.nodes.get(id)!; const cx = c[0] + dx, cy = c[1] + dy;
          for (const [m, oc] of others) if (Math.abs(oc[0] - cx) < (n.w + m.w) / 2 + o.pad && Math.abs(oc[1] - cy) < (n.h + m.h) / 2 + o.pad) { clash = true; break; }
          if (clash) break;
        }
        if (clash) hi = mid; else { okD = mid; lo = mid; }
      }
      if (okD > 1) {
        const mv: Moves = new Map(); for (const id of s) { const c = C.get(id)!; mv.set(id, [c[0] - Math.cos(th) * okD, c[1] - Math.sin(th) * okD]); }
        tryMoves(mv, false, new Map(s.map(id => [id, 1])));
      }
    }
  }
  return C;
}

/** Moves each card with several parents toward their middle when that shortens its links without raising the score. */
export function placeMultiParent(g: LayoutGraph, input: Centers, opts: { pad?: number; maxSub?: number } = {}): Centers {
  const pad = opts.pad ?? 40, maxSub = opts.maxSub ?? 12;
  const C: Centers = new Map(input);
  const sc = new Scorer(g, C, { x: 2, u: 5, o: 20, deep: 6 });
  const clashes = (moved: Moves, subSet: Set<string>) => {
    for (const [id, c] of moved) {
      const n = g.nodes.get(id)!;
      for (const [o2, oc] of C) {
        if (subSet.has(o2)) continue; const m = g.nodes.get(o2)!;
        if (Math.abs(oc[0] - c[0]) < (n.w + m.w) / 2 + pad && Math.abs(oc[1] - c[1]) < (n.h + m.h) / 2 + pad) return true;
      }
    }
    return false;
  };
  for (const n of g.list) {
    const ps = n.parentIds.filter(p => C.has(p));
    if (ps.length < 2) continue;
    const s = subtreeIds(g, n.id); if (s.length > maxSub) continue;
    const subSet = new Set(s);
    const cur = C.get(n.id)!;
    const tot = (c: [number, number]) => ps.reduce((acc, p) => acc + Math.hypot(C.get(p)![0] - c[0], C.get(p)![1] - c[1]), 0);
    const L0 = tot(cur);
    const tgt: [number, number] = [ps.reduce((a, p) => a + C.get(p)![0], 0) / ps.length, ps.reduce((a, p) => a + C.get(p)![1], 0) / ps.length];
    const cands: [number, number][] = [];
    for (const t of [0.25, 0.5, 0.75, 1]) cands.push([cur[0] + (tgt[0] - cur[0]) * t, cur[1] + (tgt[1] - cur[1]) * t]);
    for (const r of [220, 380, 540]) for (let k = 0; k < 12; k++) { const a = k * TAU / 12; cands.push([tgt[0] + Math.cos(a) * r, tgt[1] + Math.sin(a) * r]); }
    let best: { k: number; mv: Moves } | null = null;
    for (const c of cands) {
      const L1 = tot(c); if (L1 > L0 * 0.8) continue;
      const dx = c[0] - cur[0], dy = c[1] - cur[1];
      const mv: Moves = new Map(s.map(id => { const q = C.get(id)!; return [id, [q[0] + dx, q[1] + dy]]; }));
      if (clashes(mv, subSet)) continue;
      const d = sc.delta(mv); const gain = (L0 - L1) / 280;
      if (d <= gain && (!best || d - gain < best.k)) best = { k: d - gain, mv };
    }
    if (best) { sc.delta(best.mv, true); for (const [id, c] of best.mv) C.set(id, c); }
  }
  return C;
}
