import { getOptimalHandles, type Position } from '../layout';
import { octilinearPoints, type Side, type Pt } from '../utils/octilinearPath';

export { octilinearPoints };
export type { Side, Pt };

/** [x0, y0, x1, y1] */
export type Box = [number, number, number, number];
export interface Size { w: number; h: number }


/** Side-midpoint anchor of a card whose top-left is `pos`. */
export function anchor(pos: Position, size: Size, side: Side): Pt {
  switch (side) {
    case 'left': return [pos.x, pos.y + size.h / 2];
    case 'right': return [pos.x + size.w, pos.y + size.h / 2];
    case 'top': return [pos.x + size.w / 2, pos.y];
    default: return [pos.x + size.w / 2, pos.y + size.h];
  }
}

/** Route one edge between two cards given their TOP-LEFT positions. */
export function routeEdge(sp: Position, sSize: Size, tp: Position, tSize: Size): Pt[] {
  const h = getOptimalHandles(sp, tp);
  const s = h.sourceHandle.replace('-source', '') as Side;
  const t = h.targetHandle as Side;
  const a = anchor(sp, sSize, s), b = anchor(tp, tSize, t);
  return octilinearPoints(a[0], a[1], s, b[0], b[1], t);
}

export function bboxOf(pts: Pt[]): Box {
  let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
  for (const [x, y] of pts) { if (x < a) a = x; if (y < b) b = y; if (x > c) c = x; if (y > d) d = y; }
  return [a, b, c, d];
}

/** Proper intersection of segments p1p2 and p3p4 (touching endpoints don't count). */
export function segX(p1: Pt, p2: Pt, p3: Pt, p4: Pt): boolean {
  const d = (p2[0] - p1[0]) * (p4[1] - p3[1]) - (p2[1] - p1[1]) * (p4[0] - p3[0]);
  if (Math.abs(d) < 1e-9) return false;
  const u = ((p3[0] - p1[0]) * (p4[1] - p3[1]) - (p3[1] - p1[1]) * (p4[0] - p3[0])) / d;
  const v = ((p3[0] - p1[0]) * (p2[1] - p1[1]) - (p3[1] - p1[1]) * (p2[0] - p1[0])) / d;
  return u > 1e-6 && u < 1 - 1e-6 && v > 1e-6 && v < 1 - 1e-6;
}

/** Liang–Barsky: does segment pq pass through the inside of box r? */
export function segHitsRect(p: Pt, q: Pt, r: Box): boolean {
  let t0 = 0, t1 = 1; const dx = q[0] - p[0], dy = q[1] - p[1];
  const P = [-dx, dx, -dy, dy], Q = [p[0] - r[0], r[2] - p[0], p[1] - r[1], r[3] - p[1]];
  for (let i = 0; i < 4; i++) {
    if (P[i] === 0) { if (Q[i] < 0) return false; continue; }
    const t = Q[i] / P[i];
    if (P[i] < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
    else { if (t < t0) return false; if (t < t1) t1 = t; }
  }
  return t1 - t0 > 1e-6;
}

export function polyHits(pts: Pt[], r: Box): boolean {
  for (let k = 0; k < pts.length - 1; k++) if (segHitsRect(pts[k], pts[k + 1], r)) return true;
  return false;
}

export function polysCross(a: Pt[], b: Pt[]): boolean {
  for (let i = 0; i < a.length - 1; i++) for (let j = 0; j < b.length - 1; j++) if (segX(a[i], a[i + 1], b[j], b[j + 1])) return true;
  return false;
}

/** How deep a polyline cuts into a card: 0 = grazes the edge, 1 = through the centre. */
export function hitDepth(pts: Pt[], r: Box): number {
  const hw = (r[2] - r[0]) / 2, hh = (r[3] - r[1]) / 2, cx = r[0] + hw, cy = r[1] + hh;
  let best = 0;
  for (let k = 0; k < pts.length - 1; k++) {
    const [ax, ay] = pts[k], [bx, by] = pts[k + 1];
    for (let t = 0; t <= 1.0001; t += 0.05) {
      const x = ax + (bx - ax) * t, y = ay + (by - ay) * t;
      const dx = Math.abs(x - cx) / hw, dy = Math.abs(y - cy) / hh;
      if (dx < 1 && dy < 1) best = Math.max(best, 1 - Math.max(dx, dy));
    }
  }
  return best;
}

/** Extent of a card along a heading. */
export const extAlong = (n: Size, th: number) => Math.abs(Math.cos(th)) * n.w + Math.abs(Math.sin(th)) * n.h;
