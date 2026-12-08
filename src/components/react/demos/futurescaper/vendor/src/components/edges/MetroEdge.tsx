import { Position as RFPosition, type EdgeProps } from '@xyflow/react';
import { P } from '../../theme/tokens/palette';
import { octilinearPoints, pointsToPath, type Side } from '../../utils/octilinearPath';

function sideOf(position: RFPosition | undefined): Side {
  switch (position) {
    case RFPosition.Left:   return 'left';
    case RFPosition.Top:    return 'top';
    case RFPosition.Bottom: return 'bottom';
    default:                return 'right';
  }
}

/** Octilinear route between two React Flow handles, as an SVG path. A missing position exits right. */
export function buildOctilinearPath(
  sourceX: number, sourceY: number, sourcePosition: RFPosition | undefined,
  targetX: number, targetY: number, targetPosition: RFPosition | undefined,
  stub = 20,
): string {
  return pointsToPath(octilinearPoints(sourceX, sourceY, sideOf(sourcePosition), targetX, targetY, sideOf(targetPosition), stub));
}

/** React Flow edge drawn as an octilinear line. `data.toIdea` draws a thinner dotted line. End markers are drawn by the nodes. */
export function MetroEdge({
  sourceX, sourceY, targetX, targetY,
  sourcePosition, targetPosition, style, data,
}: EdgeProps) {
  const path = buildOctilinearPath(
    sourceX, sourceY, sourcePosition,
    targetX, targetY, targetPosition,
  );

  const toIdea = Boolean((data as { toIdea?: boolean } | undefined)?.toIdea);
  const strokeColor = (style?.stroke as string) || P.inkMuted;
  const baseWidth = (style?.strokeWidth as number) || 16;
  const opacity = (style?.opacity as number) ?? 0.7;

  // design: DR-20261128-map-encoding
  const strokeWidth = toIdea ? Math.max(4, baseWidth * 0.45) : baseWidth;

  return (
    <path
      d={path}
      className="react-flow__edge-path"
      style={{
        fill: 'none',
        stroke: strokeColor,
        strokeWidth,
        opacity,
        strokeLinecap: toIdea ? 'round' : 'butt',
        strokeLinejoin: 'round',
        strokeDasharray: toIdea ? `1 ${(strokeWidth * 1.8).toFixed(1)}` : undefined,
      }}
    />
  );
}
