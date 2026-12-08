import { Flex } from '@chakra-ui/react';
import { STEEP_LABELS, type STEEPCategory } from '../types';
import { STEEP_ORDER } from '../utils/balanceCoverage';
import { getCategoryColors } from '../theme/helpers';
import { P } from '../theme/tokens/palette';
import { Tooltip } from './ui/Tooltip';

interface SteepFilterRowProps {
  /** Categories currently shown on the map. */
  active: STEEPCategory[];
  onToggle: (cat: STEEPCategory) => void;
  /** Hides the labels and keeps the dots. */
  compact?: boolean;
}

// design: DR-20261129-one-page-header
/** The map header's STEEPLE filters: one toggle per category, a filled dot when shown and a ring when hidden. */
export function SteepFilterRow({ active, onToggle, compact = false }: SteepFilterRowProps) {
  return (
    <Flex align="center" gap={compact ? 2 : 3} flexShrink={0}>
      {STEEP_ORDER.map((cat) => {
        const on = active.includes(cat);
        const vivid = getCategoryColors(cat).vivid;
        return (
          <Tooltip key={cat} content={`Filter: ${STEEP_LABELS[cat]}`}>
            <button
              onClick={() => onToggle(cat)}
              aria-label={compact ? STEEP_LABELS[cat] : undefined}
              style={{
                display: 'inline-flex', alignItems: 'center', gap: '6px',
                background: 'transparent', border: 'none', cursor: 'pointer', padding: '2px 0',
                fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
                opacity: on ? 1 : 0.4, transition: 'opacity 0.12s',
              }}
            >
              <span style={{
                width: 13, height: 13, borderRadius: '50%', flexShrink: 0, boxSizing: 'border-box',
                background: on ? vivid : 'transparent', border: on ? 'none' : `2px solid ${vivid}`,
              }} />
              {!compact && (
                <span style={{ fontSize: '10.5px', fontWeight: 600, letterSpacing: '0.04em', textTransform: 'uppercase', color: P.inkSecondary, whiteSpace: 'nowrap' }}>
                  {STEEP_LABELS[cat]}
                </span>
              )}
            </button>
          </Tooltip>
        );
      })}
    </Flex>
  );
}
