/** Side of a card that an edge leaves or enters. */
export type Side = 'left' | 'right' | 'top' | 'bottom';
/** A point as [x, y]. */
export type Pt = [number, number];

const DIR: Record<Side, Pt> = { left: [-1, 0], right: [1, 0], top: [0, -1], bottom: [0, 1] };

/** Returns the points of an edge: a `stub` out of the source side, one 45° diagonal, and a `stub` into the target side. */
export function octilinearPoints(sx: number, sy: number, sSide: Side, tx: number, ty: number, tSide: Side, stub = 20): Pt[] {
  const ds = DIR[sSide], dt = DIR[tSide];
  const ax = sx + ds[0] * stub, ay = sy + ds[1] * stub;
  const bx = tx + dt[0] * stub, by = ty + dt[1] * stub;
  const dx = bx - ax, dy = by - ay;
  const adx = Math.abs(dx), ady = Math.abs(dy);
  const gx = Math.sign(dx), gy = Math.sign(dy);
  const pts: Pt[] = [[sx, sy], [ax, ay]];
  const horizontalFirst = sSide === 'left' || sSide === 'right';
  if (horizontalFirst) {
    if (adx >= ady) pts.push([bx - gx * ady, ay]);
    else pts.push([ax + gx * adx, ay + gy * adx]);
  } else {
    if (ady >= adx) pts.push([ax, by - gy * adx]);
    else pts.push([ax + gx * ady, ay + gy * ady]);
  }
  pts.push([bx, by], [tx, ty]);
  return pts;
}

/** Returns an SVG path string through the points. */
export function pointsToPath(pts: Pt[]): string {
  return 'M ' + pts.map(([x, y]) => `${x} ${y}`).join(' L ');
}
