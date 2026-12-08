import type { Box } from './geometry';

const key = (x: number, y: number) => (x * 73856093) ^ (y * 19349663);

/** Append-only spatial hash of boxed items. */
export class Grid<T> {
  private m = new Map<number, number[]>();
  private items: T[] = [];
  private stamp: number[] = [];
  private tick = 0;
  private readonly cell: number;
  constructor(cell = 320) { this.cell = cell; }

  add(box: Box, item: T): void {
    const i = this.items.length; this.items.push(item); this.stamp.push(0);
    const c = this.cell;
    for (let x = Math.floor(box[0] / c); x <= Math.floor(box[2] / c); x++)
      for (let y = Math.floor(box[1] / c); y <= Math.floor(box[3] / c); y++) {
        const k = key(x, y); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(i);
      }
  }

  /** Calls fn for each item whose cells meet `box`, once each; stops at the first `true`. */
  any(box: Box, fn: (item: T) => boolean): boolean {
    const c = this.cell; const t = ++this.tick;
    for (let x = Math.floor(box[0] / c); x <= Math.floor(box[2] / c); x++)
      for (let y = Math.floor(box[1] / c); y <= Math.floor(box[3] / c); y++) {
        const a = this.m.get(key(x, y)); if (!a) continue;
        for (const i of a) { if (this.stamp[i] === t) continue; this.stamp[i] = t; if (fn(this.items[i])) return true; }
      }
    return false;
  }
}

/** Spatial hash of numbered items whose boxes can be reset. */
export class DynGrid {
  private m = new Map<number, number[]>();
  private keys: number[][];
  private stamp: Int32Array;
  private tick = 0;
  private readonly cell: number;
  constructor(n: number, cell = 400) { this.cell = cell; this.keys = new Array(n); this.stamp = new Int32Array(n); }

  set(i: number, b: Box): void {
    const old = this.keys[i];
    if (old) for (const k of old) { const a = this.m.get(k)!; const p = a.indexOf(i); a[p] = a[a.length - 1]; a.pop(); }
    const c = this.cell, ks: number[] = [];
    const x0 = Math.floor(b[0] / c), x1 = Math.floor(b[2] / c), y0 = Math.floor(b[1] / c), y1 = Math.floor(b[3] / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const k = key(x, y); ks.push(k); let a = this.m.get(k); if (!a) this.m.set(k, a = []); a.push(i);
    }
    this.keys[i] = ks;
  }

  each(b: Box, fn: (i: number) => void): void {
    const t = ++this.tick, c = this.cell, st = this.stamp;
    const x0 = Math.floor(b[0] / c), x1 = Math.floor(b[2] / c), y0 = Math.floor(b[1] / c), y1 = Math.floor(b[3] / c);
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) {
      const a = this.m.get(key(x, y)); if (!a) continue;
      for (let j = 0; j < a.length; j++) { const i = a[j]; if (st[i] === t) continue; st[i] = t; fn(i); }
    }
  }
}
