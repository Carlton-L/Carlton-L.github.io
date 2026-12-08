import React, { useMemo, useState } from 'react';
import { Box, Flex, Text } from '@chakra-ui/react';
import { Sparkles, Loader2, Check } from 'lucide-react';
import { STEEP_LABELS, type STEEPCategory } from '../types';
import { getCategoryColors } from '../theme/helpers';
import { ChakraButton } from './ui/chakra-elements';
import { STEEP_ORDER, thinDimensions, isDimensionThin, MIN_COVERAGE_NODES, BALANCE_BUDGET } from '../utils/balanceCoverage';
import { P } from '../theme/tokens/palette';

const SHORT: Record<STEEPCategory, string> = {
  social: 'Soc', technological: 'Tec', economic: 'Eco', environmental: 'Env',
  political: 'Pol', legal: 'Leg', ethical: 'Eth',
};

interface CoveragePanelProps {
  byCategory: Record<string, number>;
  total: number;
  isBalancing: boolean;
  atCap?: boolean;
  mapCap?: number;
  rateLimitedNote?: string | null;
  onBalance: (dims: STEEPCategory[]) => void;
}

function Radar({ byCategory, locked }: { byCategory: Record<string, number>; locked: boolean }) {
  const cx = 120, cy = 95, R = 66, n = STEEP_ORDER.length;
  const total = STEEP_ORDER.reduce((s, d) => s + (byCategory[d] ?? 0), 0);
  const maxScale = Math.max(5, ...STEEP_ORDER.map((d) => byCategory[d] ?? 0));
  const ang = (i: number) => (-90 + i * (360 / n)) * Math.PI / 180;
  const pt = (i: number, r: number): [number, number] => [cx + Math.cos(ang(i)) * r, cy + Math.sin(ang(i)) * r];

  const grid = '#E8E3D7';
  const spoke = '#EFEBE0';
  const fg = P.ink;
  const polyFill = 'rgba(21,20,15,0.10)';

  const ringPts = (f: number) => STEEP_ORDER.map((_, i) => pt(i, R * f).join(',')).join(' ');
  const dataPts = STEEP_ORDER.map((d, i) => pt(i, R * ((byCategory[d] ?? 0) / maxScale)).join(',')).join(' ');

  return (
    <svg width="232" height="192" viewBox="0 0 232 192" style={{ display: 'block' }}>
      {[0.25, 0.5, 0.75, 1].map((f) => (
        <polygon key={f} points={ringPts(f)} fill="none" stroke={grid} strokeWidth={1} />
      ))}
      {STEEP_ORDER.map((d, i) => {
        const [x, y] = pt(i, R);
        const [lx, ly] = pt(i, R + 14);
        const thin = !locked && isDimensionThin(byCategory[d] ?? 0, total);
        return (
          <g key={d}>
            <line x1={cx} y1={cy} x2={x} y2={y} stroke={spoke} strokeWidth={1} />
            <text x={lx} y={ly + 3} textAnchor="middle"
              style={{ fontSize: 9, fontWeight: 800, letterSpacing: '0.04em' }}
              fill={thin ? '#C8881C' : getCategoryColors(d).vivid}>{SHORT[d]}</text>
          </g>
        );
      })}
      <polygon points={dataPts} fill={polyFill} stroke={fg} strokeWidth={2} strokeLinejoin="round" />
      {STEEP_ORDER.map((d, i) => {
        const [x, y] = pt(i, R * ((byCategory[d] ?? 0) / maxScale));
        return <circle key={d} cx={x} cy={y} r={3} fill={getCategoryColors(d).vivid} stroke={'#fff'} strokeWidth={1.3} />;
      })}
    </svg>
  );
}

/**
 * STEEPLE coverage radar and per-dimension counts, with a Balance action that passes the picked dimensions to `onBalance`.
 * @param atCap True disables Balance with a note naming `mapCap`.
 * @param rateLimitedNote When set, disables Balance and shows this note.
 */
export function CoveragePanel({ byCategory, total, isBalancing, atCap = false, mapCap, rateLimitedNote = null, onBalance }: CoveragePanelProps) {
  const [mode, setMode] = useState<'view' | 'select'>('view');
  const [selected, setSelected] = useState<Set<STEEPCategory>>(new Set());

  const locked = total < MIN_COVERAGE_NODES || atCap || !!rateLimitedNote;
  const thin = useMemo(() => thinDimensions(byCategory, total), [byCategory, total]);

  const enterSelect = () => { setSelected(new Set(thin)); setMode('select'); };
  const cancel = () => { setSelected(new Set()); setMode('view'); };
  const toggle = (d: STEEPCategory) => {
    setSelected((prev) => { const n = new Set(prev); n.has(d) ? n.delete(d) : n.add(d); return n; });
  };
  const run = () => {
    if (selected.size === 0) return;
    onBalance(STEEP_ORDER.filter((d) => selected.has(d)));
    setSelected(new Set());
    setMode('view');
  };

  const selectable = mode === 'select' && !locked && !isBalancing;

  return (
    <Box p={4} borderBottom="1px solid" borderColor="border.muted">
      <Flex align="center" gap={2} mb={1}>
        <Text fontSize="13px" fontWeight={700} color="fg" fontFamily="heading">STEEPLE Coverage</Text>
        {!locked && thin.length > 0 && (
          <Box ml="auto" fontSize="10px" fontWeight={700} letterSpacing="0.04em" color={P.amberInk}
            bg={P.amberTint} border="1px solid"
            borderColor={P.amberLine} rounded="md" px={1.5} py="1px">
            {thin.length} thin
          </Box>
        )}
      </Flex>

      <Flex justify="center" py={1}>
        <Radar byCategory={byCategory} locked={locked} />
      </Flex>

      <Box mt={1}>
        {STEEP_ORDER.map((d) => {
          const on = selected.has(d);
          const isThin = !locked && isDimensionThin(byCategory[d] ?? 0, total);
          return (
            <Flex key={d} align="center" gap={2} px={1.5} py="5px" rounded="md"
              cursor={selectable ? 'pointer' : 'default'}
              _hover={selectable ? { bg: 'bg.hover' } : undefined}
              onClick={selectable ? () => toggle(d) : undefined}>
              <Box w="10px" h="10px" rounded="full" flexShrink={0} style={{ background: getCategoryColors(d).vivid }} />
              <Text flex={1} fontSize="12px" fontWeight={600} color="fg">{STEEP_LABELS[d]}</Text>
              {isThin && (
                <Text fontSize="8.5px" fontWeight={800} letterSpacing="0.06em" textTransform="uppercase" color={P.amberInk}>thin</Text>
              )}
              <Text fontSize="11.5px" color="fg.muted" minW="18px" textAlign="right" style={{ fontVariantNumeric: 'tabular-nums' }}>
                {byCategory[d] ?? 0}
              </Text>
              <Flex w="16px" flexShrink={0} justify="center">
                {selectable && (
                  <Flex w="16px" h="16px" rounded="5px" align="center" justify="center"
                    border="1.5px solid" borderColor={on ? 'fg' : 'border.muted'}
                    bg={on ? 'fg' : 'transparent'} color="bg.canvas">
                    {on && <Check style={{ width: 11, height: 11 }} />}
                  </Flex>
                )}
              </Flex>
            </Flex>
          );
        })}
      </Box>

      <Box mt={3}>
        {renderButton()}
        <Box h="20px" mt="7px" textAlign="center">{renderSecondary()}</Box>
      </Box>
    </Box>
  );

  function renderButton(): React.ReactNode {
    const base = {
      w: 'full', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 2,
      fontSize: '12.5px', fontWeight: 700, py: '10px', rounded: 'lg', fontFamily: 'heading',
      bg: 'fg', color: 'bg.canvas', _hover: { opacity: 0.9 },
      _disabled: { opacity: 0.4, cursor: 'not-allowed' },
    } as const;
    if (locked) {
      return <ChakraButton {...base} disabled><Sparkles style={{ width: 14, height: 14 }} /> Balance coverage</ChakraButton>;
    }
    if (isBalancing) {
      return <ChakraButton {...base} disabled><Loader2 style={{ width: 14, height: 14 }} className="animate-spin" /> Generating…</ChakraButton>;
    }
    if (mode === 'view') {
      return <ChakraButton {...base} onClick={enterSelect}><Sparkles style={{ width: 14, height: 14 }} /> Balance coverage</ChakraButton>;
    }
    const m = selected.size;
    return (
      <ChakraButton {...base} disabled={m === 0} onClick={run}>
        Generate {m} categor{m === 1 ? 'y' : 'ies'}
        <Text as="span" opacity={0.6}>· ≤{m * BALANCE_BUDGET} new</Text>
      </ChakraButton>
    );
  }

  function renderSecondary(): React.ReactNode {
    if (locked) {
      const note = atCap
        ? `Map is full${mapCap ? ` (${mapCap} nodes)` : ''} — remove nodes or upgrade to balance`
        : rateLimitedNote
          ? rateLimitedNote
          : `Unlocks at ${MIN_COVERAGE_NODES}+ consequences (currently ${total})`;
      return <Text fontSize="10.5px" fontWeight={600} color={P.amberInk}>{note}</Text>;
    }
    if (selectable) {
      return <ChakraButton fontSize="11.5px" color="fg.muted" bg="transparent" _hover={{ color: 'fg' }} onClick={cancel}>Cancel</ChakraButton>;
    }
    return null;
  }
}
