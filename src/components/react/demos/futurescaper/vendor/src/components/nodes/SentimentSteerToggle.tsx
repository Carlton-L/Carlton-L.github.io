import React from 'react';
import { SentimentGlyph } from './MetroCardPanel';
import { Tooltip } from '../ui/Tooltip';
import type { Sentiment } from '../../types';
import { getSentimentVivid } from '../../theme/helpers';
import { P } from '../../theme/tokens/palette';
import { ON_DARK } from '../../theme/tokens/onDark';

const INK = P.ink;
const SENTIMENT_COLOR: Record<Sentiment, string> = {
  positive: getSentimentVivid('positive'), negative: getSentimentVivid('negative'), neutral: getSentimentVivid('neutral'),
};

/** Picks the sentiment a generation should aim for: Any, Positive, Neutral or Negative. */
export function SentimentSteerToggle({ value, onChange, dark = false }: {
  value: Sentiment | 'any';
  onChange: (v: Sentiment | 'any') => void;
  dark?: boolean;
}) {
  const stop = (e: React.SyntheticEvent) => e.stopPropagation();
  const opts: { value: Sentiment | 'any'; label: string }[] = [
    { value: 'any', label: 'Any' },
    { value: 'positive', label: 'Positive' },
    { value: 'neutral', label: 'Neutral' },
    { value: 'negative', label: 'Negative' },
  ];
  return (
    <div style={{
      display: 'flex',
      background: dark ? ON_DARK.fill : P.paperCard,
      border: dark ? `1px solid ${ON_DARK.border}` : `1px solid ${P.paperEdge}`,
      borderRadius: 9, padding: 2,
    }}>
      {opts.map((o) => {
        const active = value === o.value;
        const tint = o.value === 'any' ? null : SENTIMENT_COLOR[o.value];
        return (
          <Tooltip key={o.value}
            content={o.value === 'any' ? 'Let the model decide' : `Only ${o.label.toLowerCase()} outcomes`}>
            <button
              onPointerDown={stop}
              onClick={(e) => { stop(e); onChange(o.value); }}
              aria-pressed={active}
              aria-label={o.label}
              style={{
                flex: 1, height: 28, borderRadius: 7, border: 'none', padding: 0,
                display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 4,
                cursor: 'pointer', fontFamily: 'inherit',
                fontSize: 10.5, fontWeight: active ? 700 : 600,
                background: active
                  ? (tint ? `color-mix(in srgb, ${tint} 16%, #fff)` : (dark ? 'rgba(255,255,255,0.92)' : '#fff'))
                  : 'transparent',
                color: active
                  ? (tint ?? (dark ? P.ink : INK))
                  : (dark ? ON_DARK.textMuted : '#8B8677'),
                opacity: tint && !active ? 0.65 : 1,
                boxShadow: active ? '0 1px 3px rgba(0,0,0,0.14)' : 'none',
                transition: 'all 0.12s',
              }}
            >
              {tint
                ? <SentimentGlyph sentiment={o.value as Sentiment} size={13} strokeWidth={3.2} />
                : o.label}
            </button>
          </Tooltip>
        );
      })}
    </div>
  );
}
