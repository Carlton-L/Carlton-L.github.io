import React from 'react';
import { Info } from 'lucide-react';
import { Tooltip } from '../ui/Tooltip';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

const INK = P.ink;

export const TYPE_INFO =
  'Consequence — an outcome that flows from the scenario (what happens). '
  + 'Action — a move you take to prepare for or respond to a consequence (what you do about it).';

interface TypeToggleProps {
  value: 'consequence' | 'action';
  onChange: (t: 'consequence' | 'action') => void;
  dark?: boolean;
  disabled?: boolean;
  showInfo?: boolean;
}

/**
 * Consequence or Action pill toggle.
 *
 * dark - Styles for a dark surface.
 * showInfo - Show the info icon with the TYPE_INFO tooltip. Defaults to true.
 */
export function TypeToggle({
  value, onChange, dark = false, disabled = false, showInfo = true,
}: TypeToggleProps) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 7 }}>
      <div style={{
        display: 'inline-flex', background: dark ? ON_DARK.fill : P.paperCard,
        border: dark ? '1px solid transparent' : `1px solid ${P.paperEdge}`,
        borderRadius: 999, padding: 1,
      }}>
        {(['consequence', 'action'] as const).map((t) => {
          const active = value === t;
          return (
            <button
              key={t}
              onPointerDown={stop}
              onClick={(e) => { stop(e); if (!active && !disabled) onChange(t); }}
              disabled={disabled}
              style={{
                fontSize: 11, fontWeight: 700, padding: '4px 11px', borderRadius: 999,
                border: 'none', cursor: disabled ? 'default' : 'pointer', fontFamily: 'inherit',
                background: active ? (dark ? '#fff' : INK) : 'transparent',
                color: active ? (dark ? INK : '#fff') : (dark ? ON_DARK.textSecondary : '#8a8676'),
                transition: 'all 0.12s',
              }}
            >
              {t === 'action' ? 'Action' : 'Consequence'}
            </button>
          );
        })}
      </div>
      {showInfo && (
        <Tooltip content={TYPE_INFO} maxW={260}>
          <span aria-label={TYPE_INFO} style={{
            display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'help',
            color: dark ? ON_DARK.textMuted : P.inkMuted, flex: '0 0 auto',
          }}>
            <Info style={{ width: 14, height: 14 }} />
          </span>
        </Tooltip>
      )}
    </div>
  );
}
