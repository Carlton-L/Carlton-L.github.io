import type { Consequence } from '../types';
import { getCategoryColors } from '../theme/helpers';
import { P } from '../theme/tokens/palette';

const ACTION_COLOR = P.amber500;

interface MapThumbnailProps {
  consequences: Consequence[];
  positions: Map<string, { x: number; y: number }>;
  width?: number;
  height?: number;
  fill?: boolean;
}

/** Map preview the backend stores as `thumbnail_spec`, built at save time from the payload. */
export interface ThumbnailSpec {
  /** `c` is the category. `a` is 1 for an action. */
  nodes: Array<{ x: number; y: number; c: string; a?: 1 }>;
  /** [childIndex, parentIndex] pairs into `nodes`. */
  links: Array<[number, number]>;
  seed?: { x: number; y: number };
}

/** Render a stored ThumbnailSpec through MapThumbnail. */
export function ThumbnailFromSpec({
  spec, width = 296, height = 96, fill = false,
}: { spec: ThumbnailSpec; width?: number; height?: number; fill?: boolean }) {
  if (!spec?.nodes?.length) return null;
  const parentsOf: string[][] = spec.nodes.map(() => []);
  for (const [ci, pi] of spec.links ?? []) {
    if (parentsOf[ci] && spec.nodes[pi]) parentsOf[ci].push(`n${pi}`);
  }
  const consequences = spec.nodes.map((n, i) => ({
    id: `n${i}`,
    text: '·',
    draft: false,
    parentIds: parentsOf[i],
    category: n.c,
    nodeType: n.a ? 'action' : 'consequence',
  })) as unknown as Consequence[];
  const positions = new Map<string, { x: number; y: number }>(
    spec.nodes.map((n, i) => [`n${i}`, { x: n.x, y: n.y }]),
  );
  if (spec.seed) positions.set('seed', spec.seed);
  return <MapThumbnail consequences={consequences} positions={positions} width={width} height={height} fill={fill} />;
}

/**
 * Small SVG preview of a map: links as lines and cards as category-colored dots, scaled to fit.
 * Draft cards and cards without text or a position are left out.
 *
 * positions - Top-left position for each node id.
 * fill - Fill the parent and crop to cover. width and height still set the aspect ratio.
 */
export function MapThumbnail({ consequences, positions, width = 296, height = 96, fill = false }: MapThumbnailProps) {
  const pts = consequences
    .filter((c) => !c.draft && c.text && positions.has(c.id))
    .map((c) => ({
      id: c.id,
      x: positions.get(c.id)!.x,
      y: positions.get(c.id)!.y,
      color: c.nodeType === 'action' ? ACTION_COLOR : (getCategoryColors(c.category)?.vivid || P.inkMuted),
      parentIds: c.parentIds,
    }));
  if (pts.length === 0) return null;

  const seed = positions.get('seed');
  const all = seed
    ? [...pts, { id: 'seed', x: seed.x, y: seed.y, color: P.ink, parentIds: [] as string[] }]
    : pts;

  const xs = all.map((p) => p.x);
  const ys = all.map((p) => p.y);
  const minX = Math.min(...xs) - 140;
  const maxX = Math.max(...xs) + 140;
  const minY = Math.min(...ys) - 45;
  const maxY = Math.max(...ys) + 45;
  const w = Math.max(maxX - minX, 1);
  const h = Math.max(maxY - minY, 1);
  const pad = 6;
  const scale = Math.min((width - pad * 2) / w, (height - pad * 2) / h);
  const offX = pad + ((width - pad * 2) - w * scale) / 2;
  const offY = pad + ((height - pad * 2) - h * scale) / 2;
  const tx = (x: number) => offX + (x - minX) * scale;
  const ty = (y: number) => offY + (y - minY) * scale;

  const posOf = new Map(all.map((p) => [p.id, p]));

  return (
    <svg
      width={fill ? '100%' : width}
      height={fill ? '100%' : height}
      viewBox={`0 0 ${width} ${height}`}
      preserveAspectRatio={fill ? 'xMidYMid slice' : 'xMidYMid meet'}
      style={{ display: 'block', background: P.paper }}
    >
      {pts.flatMap((p) =>
        p.parentIds.map((pid) => {
          const par = posOf.get(pid);
          if (!par) return null;
          return (
            <line key={`${p.id}-${pid}`} x1={tx(par.x)} y1={ty(par.y)} x2={tx(p.x)} y2={ty(p.y)} stroke="#D9D2C2" strokeWidth={1} />
          );
        }),
      )}
      {all.map((p) => (
        <circle key={p.id} cx={tx(p.x)} cy={ty(p.y)} r={p.id === 'seed' ? 3.4 : 2.6} fill={p.color} />
      ))}
    </svg>
  );
}
