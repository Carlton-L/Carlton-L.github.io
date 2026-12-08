import React from 'react';
import { SignalLow, SignalMedium, SignalHigh, Signal, Lightbulb } from 'lucide-react';
import { SentimentGlyph } from './nodes/MetroCardPanel';
import {
  type Sentiment,
  type Probability,
  type Importance,
  PROBABILITY_SYMBOLS,
} from '../types';
import { SENTIMENT_DOT_COLORS } from '../theme/tokens/colors';
import { P } from '../theme/tokens/palette';

export interface HighlightFilters {
  categories: string[];
  sentiments: Sentiment[];
  orders: number[];
  probabilities: Probability[];
  importance: Importance[];
  showIdeas: boolean;
}

interface MapFilterLegendProps {
  filters: HighlightFilters;
  onToggleSentiment: (s: Sentiment) => void;
  onToggleProbability: (p: Probability) => void;
  onToggleImportance: (i: Importance) => void;
  onToggleIdeas: () => void;
  ideasCount?: number;
  onAll: () => void;
  onNone: () => void;
}

const INK = P.ink;
const INK_SOFT = P.inkSecondary;
const LINE = P.paperEdge;
const AMBER = P.amber500;

const SENTIMENTS: { value: Sentiment; label: string }[] = [
  { value: 'positive', label: 'Positive' },
  { value: 'neutral', label: 'Neutral' },
  { value: 'negative', label: 'Negative' },
];
const PROBABILITIES: { value: Probability; label: string }[] = [
  { value: 'probable', label: 'Probable' },
  { value: 'plausible', label: 'Plausible' },
  { value: 'possible', label: 'Possible' },
];
const IMPORTANCES: { value: Importance; label: string; Icon: React.ComponentType<{ style?: React.CSSProperties }> }[] = [
  { value: 'low', label: 'Low', Icon: SignalLow },
  { value: 'medium', label: 'Medium', Icon: SignalMedium },
  { value: 'high', label: 'High', Icon: SignalHigh },
  { value: 'critical', label: 'Critical', Icon: Signal },
];

const sectionLabel: React.CSSProperties = {
  fontSize: 9, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase',
  color: INK_SOFT, margin: '0 0 5px', padding: '0 10px',
};

function Row({ active, onClick, swatch, label }: {
  active: boolean; onClick: () => void; swatch: React.ReactNode; label: string;
}) {
  return (
    <button
      onClick={onClick}
      style={{
        display: 'flex', alignItems: 'center', gap: 8, width: '100%',
        padding: '3px 10px', border: 'none', background: 'transparent', cursor: 'pointer',
        fontFamily: 'inherit', fontSize: 11.5, textAlign: 'left',
        color: active ? INK : INK_SOFT, opacity: active ? 1 : 0.45,
        transition: 'opacity 0.12s, color 0.12s',
      }}
    >
      <span style={{ width: 16, display: 'inline-flex', alignItems: 'center', justifyContent: 'center', flex: '0 0 auto' }}>
        {swatch}
      </span>
      <span style={{ fontWeight: active ? 600 : 400 }}>{label}</span>
    </button>
  );
}

/** Legend in the map's top-right corner whose rows toggle the sentiment, probability, impact and action filters. */
export function MapFilterLegend({
  filters, onToggleSentiment, onToggleProbability, onToggleImportance, onToggleIdeas,
  ideasCount, onAll, onNone,
}: MapFilterLegendProps) {
  const linkBtn: React.CSSProperties = {
    border: 'none', background: 'transparent', cursor: 'pointer', fontFamily: 'inherit',
    fontSize: 10, fontWeight: 600, color: INK_SOFT, padding: 0,
  };

  return (
    <div style={{
      position: 'absolute', top: 0, right: 0, zIndex: 10, width: 200,
      background: P.paperCard,
      borderLeft: `1px solid ${LINE}`, borderBottom: `1px solid ${LINE}`,
      boxShadow: '0 6px 18px rgba(20,18,12,0.08)',
      fontFamily: '"Helvetica Neue", Helvetica, Arial, sans-serif',
    }}>
      <div style={{
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        padding: '8px 10px', borderBottom: `1px solid ${LINE}`,
      }}>
        <span style={{ fontSize: 10, fontWeight: 800, letterSpacing: '0.14em', textTransform: 'uppercase', color: INK }}>
          Filters
        </span>
        <div style={{ display: 'flex', gap: 10 }}>
          <button onClick={onAll} style={linkBtn}>All</button>
          <button onClick={onNone} style={linkBtn}>None</button>
        </div>
      </div>

      <div style={{ padding: '9px 0' }}>
        {/* design: DR-20261129-sentiment-glyphs */}
        <p style={sectionLabel}>Sentiment</p>
        {SENTIMENTS.map(({ value, label }) => (
          <Row key={value} active={filters.sentiments.includes(value)} onClick={() => onToggleSentiment(value)}
            label={label}
            swatch={
              <span style={{ display: 'inline-flex', alignItems: 'center', color: SENTIMENT_DOT_COLORS[value] }}>
                <SentimentGlyph sentiment={value} size={12} strokeWidth={3.2} />
              </span>
            }
          />
        ))}

        <div style={{ height: 1, background: LINE, margin: '8px 10px' }} />

        <p style={sectionLabel}>Probability</p>
        {PROBABILITIES.map(({ value, label }) => (
          <Row key={value} active={filters.probabilities.includes(value)} onClick={() => onToggleProbability(value)}
            label={label}
            swatch={<span style={{ fontSize: 12 }}>{PROBABILITY_SYMBOLS[value]}</span>}
          />
        ))}

        <div style={{ height: 1, background: LINE, margin: '8px 10px' }} />

        <p style={sectionLabel}>Impact</p>
        {IMPORTANCES.map(({ value, label, Icon }) => (
          <Row key={value} active={filters.importance.includes(value)} onClick={() => onToggleImportance(value)}
            label={label}
            swatch={<Icon style={{ width: 14, height: 14 }} />}
          />
        ))}

        <div style={{ height: 1, background: LINE, margin: '8px 10px' }} />

        <Row active={filters.showIdeas} onClick={onToggleIdeas}
          label={`Actions${typeof ideasCount === 'number' ? ` (${ideasCount})` : ''}`}
          swatch={<Lightbulb style={{ width: 14, height: 14, color: filters.showIdeas ? AMBER : 'currentColor' }} />}
        />
      </div>
    </div>
  );
}
