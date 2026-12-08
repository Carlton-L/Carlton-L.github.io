import type { Consequence } from '../types';
import type { Position } from '../layout';
import { buildLayoutGraph, estimateCardSize, SEED_SIZE, toTopLeft } from './graph';
import type { Size } from './geometry';
import { linkOrderedAngles, sectorLayout } from './sector';
import { placeMultiParent, refineLayout } from './refine';

export interface TidyLayoutOptions {
  /** Measured card sizes (e.g. React Flow's node.measured); estimated from text otherwise. */
  sizes?: Map<string, Size>;
  seedSize?: Size;
}

/**
 * Lays out the whole map: sector placement, then refinement, then multi-parent placement.
 * Returns React Flow top-left positions with the seed's top-left at the origin.
 */
export function computeTidyLayout(consequences: Consequence[], options: TidyLayoutOptions = {}): Map<string, Position> {
  const sizeOf = (c: Consequence) => options.sizes?.get(c.id) ?? estimateCardSize(c);
  const g = buildLayoutGraph(consequences, sizeOf, options.seedSize ?? options.sizes?.get('seed') ?? SEED_SIZE);
  const placed = sectorLayout(g, { rootAngles: linkOrderedAngles(g) });
  const refined = refineLayout(g, placed);
  const final = placeMultiParent(g, refined);
  return toTopLeft(g, final);
}

export { buildLayoutGraph, estimateCardSize } from './graph';
export { placeCards, type PlaceOptions, type PlaceResult } from './place';
export { octilinearPoints, routeEdge } from './geometry';
