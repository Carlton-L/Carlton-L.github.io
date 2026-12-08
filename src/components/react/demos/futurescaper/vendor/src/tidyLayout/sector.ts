import { anchor, bboxOf, extAlong, octilinearPoints, polyHits, segX, type Box, type Pt, type Side } from './geometry';
import { getOptimalHandles } from '../layout';
import { Grid } from './grid';
import { SEED_ID, type LayoutGraph } from './graph';

const TAU = Math.PI * 2;
const DEG = Math.PI / 180;

export type Centers = Map<string, [number, number]>;

export interface SectorOptions {
  span: number; step: number; inherit: number; gap: number; pad: number;
  rootAlpha: number; heavyMiddle: boolean; lineAware: boolean; maxSpan: number; hubWiden: number;
  /** first-order id → angle; overrides the size-weighted default */
  rootAngles?: Map<string, number>;
}
export const SECTOR_DEFAULTS: SectorOptions = {
  span: 130, step: 30, inherit: 0.6, gap: 56, pad: 40, rootAlpha: 0.6, heavyMiddle: true, lineAware: true, maxSpan: 250, hubWiden: 0,
};

function weightedRootAngles(g: LayoutGraph, order: string[], alpha: number): Map<string, number> {
  const w = order.map(k => Math.pow(g.size.get(k)!, alpha));
  const tot = w.reduce((a, b) => a + b, 0);
  const out = new Map<string, number>(); let acc = 0;
  order.forEach((k, i) => { out.set(k, -Math.PI / 2 + TAU * (acc + w[i] / 2) / tot); acc += w[i]; });
  return out;
}

/** Angles for the first-order branches, ordered so branches that share multi-parent links sit next to each other. */
export function linkOrderedAngles(g: LayoutGraph, alpha = 0.6): Map<string, number> {
  const roots = [...g.children.get(SEED_ID)!];
  if (!roots.length) return new Map();
  const aff = new Map<string, Map<string, number>>(roots.map(r => [r, new Map()]));
  for (const n of g.list) {
    if (n.isSeed || n.parentIds.length < 2) continue;
    const bs = [...new Set(n.parentIds.filter(p => g.branch.has(p)).map(p => g.branch.get(p)!))].filter(b => b !== SEED_ID);
    for (const a of bs) for (const b of bs) if (a !== b) aff.get(a)!.set(b, (aff.get(a)!.get(b) || 0) + 1);
  }
  const left = new Set(roots); const order: string[] = [];
  let cur: string | null = roots.reduce((a, b) => (g.size.get(b)! > g.size.get(a)! ? b : a));
  while (cur) {
    order.push(cur); left.delete(cur);
    let next: string | null = null, bestA = -1;
    for (const r of roots) if (left.has(r)) {
      const a = (aff.get(cur)!.get(r) || 0) + 0.001 * (aff.get(order[0])!.get(r) || 0);
      if (a > bestA) { bestA = a; next = r; }
    }
    cur = next;
  }
  return weightedRootAngles(g, order, alpha);
}

interface RItem { id: string; x: number; y: number }
interface SItem { a: string; b: string; pts: Pt[]; bb: Box }
interface Local { R: RItem[]; S: SItem[] }

/**
 * Base placement in centre space. Gives each card a heading inside a cone around its parent's heading,
 * then slides each subtree outward until it clears its siblings' cards, lines and crossings.
 */
export function sectorLayout(g: LayoutGraph, opts: Partial<SectorOptions> = {}): Centers {
  const o: SectorOptions = { ...SECTOR_DEFAULTS, ...opts };
  const N = (id: string) => g.nodes.get(id)!;
  const H = new Map<string, number>(); const dirOf = new Map<string, number>(); const ordered = new Map<string, string[]>();
  const ra = o.rootAngles ?? weightedRootAngles(g, g.children.get(SEED_ID)!, o.rootAlpha);

  const top = [SEED_ID]; H.set(SEED_ID, -Math.PI / 2);
  while (top.length) {
    const v = top.shift()!; const ks = [...g.children.get(v)!];
    let ord = ks;
    if (v !== SEED_ID && o.heavyMiddle) {
      const s = [...ks].sort((a, b) => g.size.get(a)! - g.size.get(b)!); ord = [];
      s.forEach((k, i) => (i % 2 ? ord.push(k) : ord.unshift(k)));
    }
    ordered.set(v, ord);
    const k = ord.length;
    const heavy = v === SEED_ID ? 1 : Math.sqrt(Math.max(1, (g.size.get(v)! - 1) / Math.max(4, k * 1.5)));
    const spanEff = k > 1 ? Math.min(Math.min(o.maxSpan, o.span * heavy + Math.max(0, k - 4) * o.hubWiden), (k - 1) * o.step * heavy) * DEG : 0;
    ord.forEach((kid, i) => {
      if (v === SEED_ID) { dirOf.set(kid, ra.get(kid)!); H.set(kid, ra.get(kid)!); }
      else { const off = k > 1 ? -spanEff / 2 + i * spanEff / (k - 1) : 0; dirOf.set(kid, H.get(v)! + off); H.set(kid, H.get(v)! + off * o.inherit); }
      top.push(kid);
    });
  }

  const routeRel = (a: string, b: string, ca: Pt, cb: Pt): SItem => {
    const A = N(a), B = N(b);
    const pa = { x: ca[0] - A.w / 2, y: ca[1] - A.h / 2 }, pb = { x: cb[0] - B.w / 2, y: cb[1] - B.h / 2 };
    const h = getOptimalHandles(pa, pb);
    const ss = h.sourceHandle.replace('-source', '') as Side, ts = h.targetHandle as Side;
    const s1 = anchor(pa, A, ss), t1 = anchor(pb, B, ts);
    const pts = octilinearPoints(s1[0], s1[1], ss, t1[0], t1[1], ts);
    return { a, b, pts, bb: bboxOf(pts) };
  };

  const pad = o.pad;
  const local = new Map<string, Local>();
  const post: string[] = []; (function walk(v: string) { for (const k of g.children.get(v)!) walk(k); post.push(v); })(SEED_ID);
  const offsSeed = [0, 6, -6, 12, -12, 18, -18, 24, -24, 30, -30, 36, -36], offsKid = [0, 8, -8, 16, -16];

  for (const v of post) {
    const ord = ordered.get(v) ?? [];
    const V = N(v);
    const R: RItem[] = [{ id: v, x: 0, y: 0 }], S: SItem[] = [];
    const gR = new Grid<RItem>(), gS = new Grid<SItem>();
    gR.add([-V.w / 2, -V.h / 2, V.w / 2, V.h / 2], R[0]);
    const addR = (r: RItem) => { const n = N(r.id); R.push(r); gR.add([r.x - n.w / 2, r.y - n.h / 2, r.x + n.w / 2, r.y + n.h / 2], r); };
    const addS = (s: SItem) => { S.push(s); gS.add(s.bb, s); };
    const seq = v === SEED_ID
      ? [...ord].sort((x, y) => g.size.get(y)! - g.size.get(x)!)
      : [...ord.keys()].sort((a, b) => Math.abs(a - (ord.length - 1) / 2) - Math.abs(b - (ord.length - 1) / 2)).map(i => ord[i]);

    for (const kid of seq) {
      const th0 = dirOf.get(kid)!; const K = N(kid);
      const sub = local.get(kid)!;

      const rectHit = (dx: number, dy: number) => {
        for (const a of sub.R) {
          const na = N(a.id); const x = a.x + dx, y = a.y + dy;
          const box: Box = [x - na.w / 2 - pad - 1, y - na.h / 2 - pad - 1, x + na.w / 2 + pad + 1, y + na.h / 2 + pad + 1];
          if (gR.any(box, b => { const nb = N(b.id); return Math.abs(x - b.x) < (na.w + nb.w) / 2 + pad && Math.abs(y - b.y) < (na.h + nb.h) / 2 + pad; })) return true;
        }
        return false;
      };
      interface Moved { a: string; b: string; bb: Box; pts?: Pt[]; src?: SItem }
      const movedSegs = (dx: number, dy: number, extra: SItem): Moved[] => {
        const out: Moved[] = sub.S.map(s => ({ a: s.a, b: s.b, bb: [s.bb[0] + dx, s.bb[1] + dy, s.bb[2] + dx, s.bb[3] + dy] as Box, src: s }));
        out.push({ a: extra.a, b: extra.b, bb: extra.bb, pts: extra.pts });
        return out;
      };
      const ptsOf = (m: Moved, dx: number, dy: number): Pt[] => m.pts ?? (m.pts = m.src!.pts.map(([x, y]) => [x + dx, y + dy] as Pt));
      const movedLinesHitPlacedCards = (segs: Moved[], dx: number, dy: number) => segs.some(s =>
        gR.any([s.bb[0] - 1, s.bb[1] - 1, s.bb[2] + 1, s.bb[3] + 1], r => {
          if (r.id === s.a || r.id === s.b) return false; const n = N(r.id);
          return polyHits(ptsOf(s, dx, dy), [r.x - n.w / 2 + 4, r.y - n.h / 2 + 4, r.x + n.w / 2 - 4, r.y + n.h / 2 - 4]);
        }));
      const placedLinesHitMovedCards = (dx: number, dy: number) => sub.R.some(a => {
        const n = N(a.id); const x = a.x + dx, y = a.y + dy;
        const rr: Box = [x - n.w / 2 + 4, y - n.h / 2 + 4, x + n.w / 2 - 4, y + n.h / 2 - 4];
        return gS.any([rr[0] - 1, rr[1] - 1, rr[2] + 1, rr[3] + 1], s => a.id !== s.a && a.id !== s.b && polyHits(s.pts, rr));
      });
      const movedLinesCross = (segs: Moved[], dx: number, dy: number) => segs.some(s =>
        gS.any([s.bb[0] - 1, s.bb[1] - 1, s.bb[2] + 1, s.bb[3] + 1], t => {
          if (s.a === t.a || s.a === t.b || s.b === t.a || s.b === t.b) return false;
          const sp = ptsOf(s, dx, dy);
          for (let i = 0; i < sp.length - 1; i++) for (let j = 0; j < t.pts.length - 1; j++) if (segX(sp[i], sp[i + 1], t.pts[j], t.pts[j + 1])) return true;
          return false;
        }));

      const d0 = extAlong(V, th0) / 2 + extAlong(K, th0) / 2 + o.gap;
      let found: { dx: number; dy: number } | null = null;
      for (const level of (o.lineAware ? [2, 1, 0] : [0])) {
        for (let step = 0; step < (level ? 30 : 400) && !found; step++) {
          const d = d0 + step * 22;
          const offs = v === SEED_ID ? offsSeed : offsKid;
          for (const off of level ? offs : (v === SEED_ID ? offs : [0])) {
            const th = th0 + off * DEG; const dx = Math.cos(th) * d, dy = Math.sin(th) * d;
            if (rectHit(dx, dy)) continue;
            if (o.lineAware && level >= 1) {
              const segs = movedSegs(dx, dy, routeRel(v, kid, [0, 0], [dx, dy]));
              if (movedLinesHitPlacedCards(segs, dx, dy) || placedLinesHitMovedCards(dx, dy)) continue;
              if (level >= 2 && movedLinesCross(segs, dx, dy)) continue;
            }
            found = { dx, dy }; break;
          }
        }
        if (found || !o.lineAware) break;
      }
      if (!found) { const d = d0 + 400 * 22; found = { dx: Math.cos(th0) * d, dy: Math.sin(th0) * d }; }
      const { dx, dy } = found;
      for (const s of sub.R) addR({ id: s.id, x: s.x + dx, y: s.y + dy });
      for (const s of sub.S) { const pts = s.pts.map(([x, y]) => [x + dx, y + dy] as Pt); addS({ a: s.a, b: s.b, pts, bb: bboxOf(pts) }); }
      addS(routeRel(v, kid, [0, 0], [dx, dy]));
    }
    local.set(v, { R, S });
  }
  const C: Centers = new Map(local.get(SEED_ID)!.R.map(s => [s.id, [s.x, s.y]]));
  separate(g, C, 30);
  return C;
}

/** Pairwise rectangle separation in centre space; ids in `fixed` never move. */
export function separate(g: LayoutGraph, C: Centers, pad = 60, iters = 40, fixed = new Set([SEED_ID])): Centers {
  const ids = [...C.keys()];
  for (let it = 0; it < iters; it++) {
    let moved = false;
    const cell = 500; const grid = new Map<string, string[]>();
    for (const id of ids) { const [x, y] = C.get(id)!; const k = `${Math.floor(x / cell)},${Math.floor(y / cell)}`; (grid.get(k) || grid.set(k, []).get(k)!).push(id); }
    for (const a of ids) {
      const [ax, ay] = C.get(a)!; const gx = Math.floor(ax / cell), gy = Math.floor(ay / cell);
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) {
        const bucket = grid.get(`${gx + dx},${gy + dy}`); if (!bucket) continue;
        for (const b of bucket) {
          if (b <= a) continue;
          const A = g.nodes.get(a)!, B = g.nodes.get(b)!; const pa = C.get(a)!, pb = C.get(b)!;
          const ox = (A.w + B.w) / 2 + pad - Math.abs(pb[0] - pa[0]);
          const oy = (A.h + B.h) / 2 + pad - Math.abs(pb[1] - pa[1]);
          if (ox <= 0 || oy <= 0) continue;
          moved = true;
          let mx = 0, my = 0;
          if (ox < oy) mx = ox * (pb[0] >= pa[0] ? 1 : -1); else my = oy * (pb[1] >= pa[1] ? 1 : -1);
          const fa = fixed.has(a), fb = fixed.has(b);
          if (fa && fb) continue;
          const wa = fa ? 0 : fb ? 1 : 0.5, wb = 1 - wa;
          C.set(a, [pa[0] - mx * wa, pa[1] - my * wa]);
          C.set(b, [pb[0] + mx * wb, pb[1] + my * wb]);
        }
      }
    }
    if (!moved) break;
  }
  return C;
}
