import React from 'react';
import { Tooltip } from '../ui/Tooltip';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

const INK = P.ink;

export interface SegItem<T extends string> {
  value: T;
  label: string;
  icon?: React.ComponentType<{ style?: React.CSSProperties }>;
  title?: string;
  /** Color that tints the active segment. */
  tint?: string;
}

interface SegOptionProps<T extends string> {
  options: SegItem<T>[];
  value: T;
  onChange: (v: T) => void;
  dark?: boolean;
  capitalize?: boolean;
}

/**
 * Segmented toggle for one exclusive choice.
 *
 * dark - Styles for a dark surface.
 */
export function SegOption<T extends string>({
  options, value, onChange, dark = false, capitalize = false,
}: SegOptionProps<T>) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();

  const trackBg = dark ? ON_DARK.fill : P.paperCard;
  const trackBorder = dark ? `1px solid ${ON_DARK.border}` : `1px solid ${P.paperEdge}`;
  const idleText = dark ? ON_DARK.textMuted : '#8B8677';
  const activeBg = dark ? 'rgba(255,255,255,0.92)' : '#fff';
  const activeText = dark ? P.ink : INK;

  return (
    <div style={{
      display: 'flex', background: trackBg, border: trackBorder,
      borderRadius: 9, padding: 2,
    }}>
      {options.map(({ value: v, label, icon: Icon, title, tint }) => {
        const active = value === v;
        const bg = active
          ? (tint ? `color-mix(in srgb, ${tint} 16%, #fff)` : activeBg)
          : 'transparent';
        const fg = active ? (tint ?? activeText) : idleText;
        return (
          <Tooltip key={v} content={title} disabled={!title}>
            <button
              onPointerDown={stop}
              onClick={(e) => { stop(e); onChange(v); }}
              aria-pressed={active}
              style={{
                flex: 1, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', gap: 5,
                fontSize: 10.5, fontWeight: active ? 700 : 600, padding: '5px 6px', borderRadius: 7,
                cursor: 'pointer', fontFamily: 'inherit', border: 'none',
                textTransform: capitalize ? 'capitalize' : 'none',
                background: bg,
                color: fg,
                boxShadow: active ? '0 1px 3px rgba(0,0,0,0.14)' : 'none',
                transition: 'all 0.12s',
              }}
            >
              {Icon && <Icon style={{ width: 12, height: 12 }} />}{label}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
