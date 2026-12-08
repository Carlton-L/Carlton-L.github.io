import { type Consequence, IMPORTANCE_SIZES } from './types';

export interface Position {
  x: number;
  y: number;
}

const ORDER_BANDS: Record<number, { min: number; base: number }> = {
  1: { min: 580, base: 720 },
  2: { min: 1120, base: 1340 },
  3: { min: 1720, base: 2020 },
  4: { min: 2380, base: 2720 },
  5: { min: 3080, base: 3420 },
};

const NODE_WIDTH = 280;
const MIN_ARC_SPACING = 120;

/** Spacing preset for computeRadialLayout. `detailed` spreads cards further apart. */
export type VerbositySpacing = 'concise' | 'detailed';
const SPACING_MULTIPLIERS: Record<VerbositySpacing, number> = {
  concise: 0.9,
  detailed: 1.4,
};

const MAX_CHILD_CONE = Math.PI * 0.9;
const COMFY_CHILD_STEP = Math.PI / 6;

function computeChildFan(
  count: number,
  baseDistance: number,
  spacingMul: number,
): { distance: number; step: number; span: number } {
  if (count <= 1) return { distance: baseDistance, step: 0, span: 0 };
  const gapArc = (NODE_WIDTH + MIN_ARC_SPACING) * spacingMul;
  const span = Math.min((count - 1) * COMFY_CHILD_STEP, MAX_CHILD_CONE);
  const step = span / (count - 1);
  const distanceForArc = step > 0 ? gapArc / step : baseDistance;
  return { distance: Math.max(baseDistance, distanceForArc), step, span };
}

/**
 * Computes radial positions for consequences: first order on a ring around the seed, later orders fanned out from their first parent.
 *
 * @param existingPositions - Positions to keep. Only nodes missing from it are placed.
 * @param forceRelayout - Ignore existingPositions and place every node.
 * @returns Node id to position, including 'seed' at the origin.
 */
export function computeRadialLayout(
  consequences: Consequence[],
  existingPositions?: Map<string, Position>,
  forceRelayout?: boolean,
  verbosity?: VerbositySpacing,
): Map<string, Position> {
  const spacingMul = SPACING_MULTIPLIERS[verbosity || 'concise'];
  const positions = new Map<string, Position>();
  positions.set('seed', { x: 0, y: 0 });

  if (existingPositions && !forceRelayout) {
    existingPositions.forEach((pos, id) => {
      positions.set(id, pos);
    });
  }

  const unattachedNodes: Consequence[] = [];
  const connectedConsequences: Consequence[] = [];
  for (const c of consequences) {
    if (c.parentIds.length === 0) {
      unattachedNodes.push(c);
    } else {
      connectedConsequences.push(c);
    }
  }

  const byOrder: Record<number, Consequence[]> = { 1: [], 2: [], 3: [], 4: [], 5: [] };
  for (const c of connectedConsequences) {
    if (byOrder[c.order]) byOrder[c.order].push(c);
  }

  const calculateRadius = (nodeCount: number, band: { min: number; base: number }): number => {
    if (nodeCount === 0) return band.base * spacingMul;
    const circumferenceNeeded = nodeCount * (NODE_WIDTH + MIN_ARC_SPACING) * spacingMul;
    const radiusFromCircumference = circumferenceNeeded / (2 * Math.PI);
    return Math.max(band.base * spacingMul, radiusFromCircumference);
  };

  const orderRadii: Record<number, number> = {};
  for (let order = 1; order <= 5; order++) {
    const ringCount = order === 1 ? byOrder[1].length + unattachedNodes.length : byOrder[order].length;
    orderRadii[order] = calculateRadius(ringCount, ORDER_BANDS[order]);
  }

  const order1Connected = byOrder[1];
  const order1ConnectedNeedingLayout = order1Connected.filter(c => !positions.has(c.id));
  const order1ConnectedExisting = order1Connected.filter(c => positions.has(c.id));
  const unattachedNeedingLayout = unattachedNodes.filter(c => !positions.has(c.id));

  const totalRingCount = order1Connected.length + unattachedNodes.length;

  if (order1ConnectedNeedingLayout.length > 0 || unattachedNeedingLayout.length > 0) {
    const occupiedAngles = order1ConnectedExisting.map(c => {
      const pos = positions.get(c.id)!;
      return Math.atan2(pos.y, pos.x);
    });
    const unattachedExisting = unattachedNodes.filter(c => positions.has(c.id));
    const unattachedExistingAngles = unattachedExisting.map(c => {
      const pos = positions.get(c.id)!;
      return Math.atan2(pos.y, pos.x);
    });

    if (order1ConnectedExisting.length === 0 && unattachedExisting.length === 0) {
      const connectedCount = order1ConnectedNeedingLayout.length;
      const radius = orderRadii[1];

      order1ConnectedNeedingLayout.forEach((c, idx) => {
        const angle = (idx / totalRingCount) * 2 * Math.PI - Math.PI / 2;
        positions.set(c.id, {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
        });
      });

      unattachedNeedingLayout.forEach((c, idx) => {
        const angle = ((connectedCount + idx) / totalRingCount) * 2 * Math.PI - Math.PI / 2;
        positions.set(c.id, {
          x: Math.cos(angle) * radius,
          y: Math.sin(angle) * radius,
        });
      });
    } else {
      const allExisting = [...order1ConnectedExisting, ...unattachedExisting];
      const existingRadii = allExisting.map(c => {
        const pos = positions.get(c.id)!;
        return Math.sqrt(pos.x * pos.x + pos.y * pos.y);
      });
      const existingRadius = existingRadii.length > 0
        ? existingRadii.reduce((a, b) => a + b, 0) / existingRadii.length
        : orderRadii[1];
      const radius = existingRadius > 0 ? existingRadius : orderRadii[1];

      const allExistingAngles = [...occupiedAngles, ...unattachedExistingAngles];

      const usedAngles = [...allExistingAngles];
      let newIdx = 0;
      const allNewNodes = [...order1ConnectedNeedingLayout, ...unattachedNeedingLayout];
      allNewNodes.forEach((c) => {
        usedAngles.sort((a, b) => a - b);
        let bestAngle = (newIdx / allNewNodes.length) * 2 * Math.PI - Math.PI / 2;
        let bestGapSize = 0;

        for (let i = 0; i < usedAngles.length; i++) {
          const current = usedAngles[i];
          const next = i + 1 < usedAngles.length ? usedAngles[i + 1] : usedAngles[0] + 2 * Math.PI;
          const gapSize = next - current;
          if (gapSize > bestGapSize) {
            bestGapSize = gapSize;
            bestAngle = current + gapSize / 2;
          }
        }

        usedAngles.push(bestAngle);
        positions.set(c.id, {
          x: Math.cos(bestAngle) * radius,
          y: Math.sin(bestAngle) * radius,
        });
        newIdx++;
      });
    }
  }

  for (let order = 2; order <= 5; order++) {
    const orderConsequences = byOrder[order];
    if (orderConsequences.length === 0) continue;

    const needingLayout = orderConsequences.filter(c => !positions.has(c.id));
    if (needingLayout.length === 0) continue;

    const byParent: Record<string, Consequence[]> = {};
    needingLayout.forEach(c => {
      const primaryParent = c.parentIds[0] || 'seed';
      if (!byParent[primaryParent]) byParent[primaryParent] = [];
      byParent[primaryParent].push(c);
    });

    const existingSiblingsByParent: Record<string, Consequence[]> = {};
    orderConsequences.filter(c => positions.has(c.id)).forEach(c => {
      const pid = c.parentIds[0] || 'seed';
      if (!existingSiblingsByParent[pid]) existingSiblingsByParent[pid] = [];
      existingSiblingsByParent[pid].push(c);
    });

    Object.entries(byParent).forEach(([parentId, newChildren]) => {
      const parentPos = positions.get(parentId) || { x: 0, y: 0 };
      const parentAngleFromCenter = Math.atan2(parentPos.y, parentPos.x);

      const existingSiblings = existingSiblingsByParent[parentId] || [];
      const occupiedAngles = existingSiblings.map(sib => {
        const sibPos = positions.get(sib.id)!;
        return Math.atan2(sibPos.y - parentPos.y, sibPos.x - parentPos.x);
      });

      const totalChildren = existingSiblings.length + newChildren.length;
      const fanBase = (500 + (order - 2) * 150) * spacingMul;
      const fan = computeChildFan(totalChildren, fanBase, spacingMul);
      const maxSpread = Math.max(Math.PI / 2, fan.span / 2 + Math.PI / 12);
      const spreadPerChild = fan.step > 0 ? fan.step : Math.PI / 6;

      if (occupiedAngles.length === 0) {
        const centerIdx = (newChildren.length - 1) / 2;
        newChildren.forEach((c, idx) => {
          const angle = parentAngleFromCenter + (idx - centerIdx) * spreadPerChild;
          const jitter = Math.sin(idx * 7.3) * 24;
          const distance = fan.distance + jitter;

          positions.set(c.id, {
            x: parentPos.x + Math.cos(angle) * distance,
            y: parentPos.y + Math.sin(angle) * distance,
          });
        });
      } else {
        const allSiblingAngles = [...occupiedAngles].sort((a, b) => a - b);

        const halfSpread = maxSpread;
        const minAllowed = parentAngleFromCenter - halfSpread;
        const maxAllowed = parentAngleFromCenter + halfSpread;

        const usedAngles = [...allSiblingAngles];
        newChildren.forEach((c, idx) => {
          usedAngles.sort((a, b) => a - b);

          let bestAngle: number;
          const existingInCone = usedAngles.filter(a => a >= minAllowed && a <= maxAllowed);

          if (existingInCone.length === 0) {
            bestAngle = parentAngleFromCenter + (idx + 1) * spreadPerChild;
          } else {
            const coneAngles = [...existingInCone].sort((a, b) => a - b);
            const withBounds = [minAllowed, ...coneAngles, maxAllowed];
            let bestGapSize = 0;
            bestAngle = parentAngleFromCenter + (idx + 1) * spreadPerChild;

            for (let i = 0; i < withBounds.length - 1; i++) {
              const gapSize = withBounds[i + 1] - withBounds[i];
              if (gapSize > bestGapSize) {
                bestGapSize = gapSize;
                bestAngle = withBounds[i] + gapSize / 2;
              }
            }
          }

          bestAngle = Math.max(minAllowed, Math.min(maxAllowed, bestAngle));
          usedAngles.push(bestAngle);

          const jitter = Math.sin(idx * 7.3) * 24;
          const distance = fan.distance + jitter;

          positions.set(c.id, {
            x: parentPos.x + Math.cos(bestAngle) * distance,
            y: parentPos.y + Math.sin(bestAngle) * distance,
          });
        });
      }
    });
  }

  return positions;
}

/**
 * Pushes overlapping cards apart along the axis of least overlap. The seed never moves.
 *
 * @param positions - Mutated in place and returned.
 * @param consequences - Ids that get the card box size.
 * @param iterations - Maximum passes. Stops early once nothing overlaps.
 */
export function resolveCollisions(
  positions: Map<string, Position>,
  consequences: Consequence[],
  iterations = 10,
): Map<string, Position> {
  const nodeSizes = new Map<string, { w: number; h: number }>();
  nodeSizes.set('seed', { w: 300, h: 150 });

  for (const c of consequences) {
    nodeSizes.set(c.id, { w: 280, h: 200 });
  }

  const ids = Array.from(positions.keys());
  const padding = 72;

  for (let iter = 0; iter < iterations; iter++) {
    let hadOverlap = false;

    for (let i = 0; i < ids.length; i++) {
      for (let j = i + 1; j < ids.length; j++) {
        const idA = ids[i];
        const idB = ids[j];
        const posA = positions.get(idA)!;
        const posB = positions.get(idB)!;
        const sizeA = nodeSizes.get(idA) || { w: 220, h: 80 };
        const sizeB = nodeSizes.get(idB) || { w: 220, h: 80 };

        const halfWA = (sizeA.w + padding) / 2;
        const halfHA = (sizeA.h + padding) / 2;
        const halfWB = (sizeB.w + padding) / 2;
        const halfHB = (sizeB.h + padding) / 2;

        const dx = posB.x - posA.x;
        const dy = posB.y - posA.y;
        const overlapX = (halfWA + halfWB) - Math.abs(dx);
        const overlapY = (halfHA + halfHB) - Math.abs(dy);

        if (overlapX > 0 && overlapY > 0) {
          hadOverlap = true;

          let pushX = 0;
          let pushY = 0;

          if (overlapX < overlapY) {
            pushX = (overlapX / 2) * (dx >= 0 ? 1 : -1);
          } else {
            pushY = (overlapY / 2) * (dy >= 0 ? 1 : -1);
          }

          if (idA === 'seed') {
            positions.set(idB, { x: posB.x + pushX * 2, y: posB.y + pushY * 2 });
          } else if (idB === 'seed') {
            positions.set(idA, { x: posA.x - pushX * 2, y: posA.y - pushY * 2 });
          } else {
            positions.set(idA, { x: posA.x - pushX, y: posA.y - pushY });
            positions.set(idB, { x: posB.x + pushX, y: posB.y + pushY });
          }
        }
      }
    }

    if (!hadOverlap) break;
  }

  return positions;
}

/**
 * Returns new positions for every node with the selected node's first-parent chain moved onto a ray from the origin.
 * First-order chain nodes keep their place. Non-chain nodes move only when they overlap a chain node.
 *
 * @param _ancestorChain - Unused. The chain is walked from `consequences`.
 * @param currentPositions - Not mutated.
 */
export function computeFocusPositions(
  selectedId: string,
  _ancestorChain: Set<string>,
  consequences: Consequence[],
  currentPositions: Map<string, Position>,
): Map<string, Position> {
  const focusPositions = new Map<string, Position>();

  currentPositions.forEach((pos, id) => focusPositions.set(id, { ...pos }));

  focusPositions.set('seed', { x: 0, y: 0 });

  const selectedPos = currentPositions.get(selectedId);
  if (!selectedPos || selectedId === 'seed') {
    return focusPositions;
  }

  const beamAngle = Math.atan2(selectedPos.y, selectedPos.x);
  const beamDirX = Math.cos(beamAngle);
  const beamDirY = Math.sin(beamAngle);

  const chainOrdered: string[] = [];
  const consLookup = new Map(consequences.map(c => [c.id, c]));
  {
    let currentId: string | undefined = selectedId;
    const visited = new Set<string>();
    while (currentId && currentId !== 'seed' && !visited.has(currentId)) {
      visited.add(currentId);
      chainOrdered.unshift(currentId);
      const c = consLookup.get(currentId);
      currentId = (c?.parentIds.length ? c.parentIds[0] : undefined);
    }
    chainOrdered.unshift('seed');
  }

  const MIN_CHAIN_SPACING = 200;
  const chainDists: number[] = [0];

  for (let i = 1; i < chainOrdered.length; i++) {
    const id = chainOrdered[i];
    const currentPos = currentPositions.get(id);
    if (!currentPos) {
      chainDists.push(chainDists[i - 1] + MIN_CHAIN_SPACING);
      continue;
    }

    const currentDist = Math.sqrt(currentPos.x * currentPos.x + currentPos.y * currentPos.y);

    const prevDist = chainDists[i - 1];
    const enforcedDist = Math.max(currentDist, prevDist + MIN_CHAIN_SPACING);
    chainDists.push(enforcedDist);
  }

  for (let i = 1; i < chainOrdered.length; i++) {
    const id = chainOrdered[i];
    const c = consLookup.get(id);
    const order = c?.order || 1;
    const currentPos = currentPositions.get(id);
    if (!currentPos) continue;

    if (order === 1) {
      focusPositions.set(id, { ...currentPos });
      continue;
    }

    focusPositions.set(id, {
      x: beamDirX * chainDists[i],
      y: beamDirY * chainDists[i],
    });
  }

  const nodeSizes = new Map<string, { w: number; h: number }>();
  nodeSizes.set('seed', { w: 280, h: 120 });
  for (const c of consequences) {
    const importance = c.importance || 'medium';
    const scale = IMPORTANCE_SIZES[importance];
    nodeSizes.set(c.id, { w: 220 * scale + 24, h: 80 * scale + 16 });
  }

  const PADDING = 40;
  const chainIds = new Set(chainOrdered);

  for (const c of consequences) {
    if (chainIds.has(c.id)) continue;

    const nodePos = focusPositions.get(c.id);
    if (!nodePos) continue;
    const nodeSize = nodeSizes.get(c.id) || { w: 220, h: 80 };

    let totalPushX = 0;
    let totalPushY = 0;

    for (const chainId of chainOrdered) {
      const chainPos = focusPositions.get(chainId)!;
      const chainSize = nodeSizes.get(chainId) || { w: 220, h: 80 };

      const dx = nodePos.x - chainPos.x;
      const dy = nodePos.y - chainPos.y;

      const halfW = (nodeSize.w + chainSize.w + PADDING) / 2;
      const halfH = (nodeSize.h + chainSize.h + PADDING) / 2;

      const overlapX = halfW - Math.abs(dx);
      const overlapY = halfH - Math.abs(dy);

      if (overlapX > 0 && overlapY > 0) {
        const dist = Math.sqrt(dx * dx + dy * dy) || 1;
        const dirX = dx / dist;
        const dirY = dy / dist;

        const overlapMag = Math.min(overlapX, overlapY);
        totalPushX += dirX * (overlapMag + PADDING);
        totalPushY += dirY * (overlapMag + PADDING);
      }
    }

    if (totalPushX !== 0 || totalPushY !== 0) {
      focusPositions.set(c.id, {
        x: nodePos.x + totalPushX,
        y: nodePos.y + totalPushY,
      });
    }
  }

  return focusPositions;
}

/** Returns the source and target handle ids that face each other for two node positions. */
export function getOptimalHandles(
  sourcePos: Position,
  targetPos: Position,
): { sourceHandle: string; targetHandle: string } {
  const dx = targetPos.x - sourcePos.x;
  const dy = targetPos.y - sourcePos.y;
  const angle = Math.atan2(dy, dx) * (180 / Math.PI);

  if (angle >= -45 && angle < 45) {
    return { sourceHandle: 'right-source', targetHandle: 'left' };
  } else if (angle >= 45 && angle < 135) {
    return { sourceHandle: 'bottom-source', targetHandle: 'top' };
  } else if (angle >= -135 && angle < -45) {
    return { sourceHandle: 'top-source', targetHandle: 'bottom' };
  } else {
    return { sourceHandle: 'left-source', targetHandle: 'right' };
  }
}
