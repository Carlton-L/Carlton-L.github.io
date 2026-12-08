import React from 'react';
import { SignalLow, SignalMedium, SignalHigh, Signal, Sparkles } from 'lucide-react';
import {
  type Consequence,
  type Importance,
  type TimeFrame,
  STEEP_LABELS,
  type Sentiment,
} from '../../types';
import { SteepIcon } from '../SteepIcon';
import { getSteepTextColor, getImportanceStyle, getSentimentVivid } from '../../theme/helpers';
import { Tooltip } from '../ui/Tooltip';
import { SENTIMENT_GLYPH_PATHS } from './sentimentGlyph';
import { isAiWritten } from '../../utils/authorship';

// design: DR-20261128-data-palette
export const SENTIMENT_LABELS: Record<string, string> = {
  positive: 'Positive',
  negative: 'Negative',
  neutral: 'Neutral',
};
const sentimentStyle = (s: string) => ({
  bg: getSentimentVivid((s in SENTIMENT_LABELS ? s : 'neutral') as Sentiment),
  label: SENTIMENT_LABELS[s] ?? SENTIMENT_LABELS.neutral,
});

export { SENTIMENT_GLYPH_PATHS };

export function SentimentGlyph({ sentiment, size, strokeWidth }: { sentiment: string; size: number; strokeWidth: number }) {
  const paths = SENTIMENT_GLYPH_PATHS[sentiment] ?? SENTIMENT_GLYPH_PATHS.neutral;
  return (
    <svg
      viewBox="0 0 24 24"
      width={size}
      height={size}
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      style={{ flexShrink: 0 }}
      aria-hidden
    >
      {paths.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

const TIMEFRAME_SHORT: Record<TimeFrame, string> = {
  immediate: '0–1 yr',
  'short-term': '1–3 yrs',
  'long-term': '3–10+ yrs',
};

const IMPACT_ICON: Record<Importance, React.ComponentType<{ style?: React.CSSProperties }>> = {
  low: SignalLow,
  medium: SignalMedium,
  high: SignalHigh,
  critical: Signal,
};

/**
 * Inner panel of a consequence card: sentiment watermark, category header, sentiment chip with the text, and a metrics footer.
 * `.simplified-view` in index.css hides the header and footer and shrinks the watermark.
 */
export function MetroCardPanel({ consequence: c }: { consequence: Consequence }) {
  const sentiment = sentimentStyle(c.sentiment);
  const headColor = getSteepTextColor(c.category);
  const importance: Importance = c.importance || 'medium';
  const ImpactIcon = IMPACT_ICON[importance];
  const impLabel = getImportanceStyle(importance).label;

  // design: DR-20261128-map-encoding
  const sentimentFill =
    c.sentiment === 'neutral'
      ? '#fff'
      : `color-mix(in srgb, ${sentiment.bg} 15%, #fff)`;

  return (
    <div className="card-inner metro-inner" style={{ background: sentimentFill }}>
      <span className="simp-sent-mark" style={{ color: sentiment.bg }}>
        <SentimentGlyph sentiment={c.sentiment} size={64} strokeWidth={3} />
      </span>

      <div className="fa-head" style={{ color: headColor }}>
        <SteepIcon category={c.category} size={13} />
        <span className="fa-head-label">{STEEP_LABELS[c.category]}</span>
        {/* design: DR-20261130-ai-cards-marked */}
        {isAiWritten(c) && (
          <Tooltip content="Written by AI. The mark goes once you edit the card.">
            <span className="fa-ai">
              <Sparkles style={{ width: 10, height: 10 }} aria-hidden />
              AI
            </span>
          </Tooltip>
        )}
      </div>

      <div className="metro-body">
        <Tooltip content={sentiment.label}>
          <span
            className="simp-sent-chip"
            style={{
              color: sentiment.bg,
              background: `color-mix(in srgb, ${sentiment.bg} 15%, #fff)`,
            }}
          >
            <SentimentGlyph sentiment={c.sentiment} size={13} strokeWidth={3.6} />
          </span>
        </Tooltip>
        <span className="metro-body-text">{c.text}</span>
      </div>

      <div className="fa-metrics">
        {c.probability && (
          <>
            <span>{c.probability.charAt(0).toUpperCase() + c.probability.slice(1)}</span>
            <span className="sep">·</span>
          </>
        )}
        {c.timeFrame && (
          <>
            <span>{TIMEFRAME_SHORT[c.timeFrame] ?? c.timeFrame}</span>
            <span className="sep">·</span>
          </>
        )}
        <span className="fa-imp">
          <ImpactIcon style={{ width: 13, height: 13 }} />
          {impLabel}
        </span>
      </div>
    </div>
  );
}
