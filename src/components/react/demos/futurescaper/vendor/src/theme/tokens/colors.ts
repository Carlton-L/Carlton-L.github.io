// design: DR-20261128-colors-from-theme

// design: DR-20261128-light-only

import type { STEEPCategory, Sentiment, Probability, Importance } from '../../types';

function hexToRgb(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  return [
    parseInt(h.slice(0, 2), 16),
    parseInt(h.slice(2, 4), 16),
    parseInt(h.slice(4, 6), 16),
  ];
}

function rgbToHex(r: number, g: number, b: number): string {
  return '#' + [r, g, b].map(c => Math.round(c).toString(16).padStart(2, '0')).join('');
}

function rgba(hex: string, alpha: number): string {
  const [r, g, b] = hexToRgb(hex);
  return `rgba(${r},${g},${b},${alpha})`;
}

/** Mixes a hex color with white. amount 0 keeps the color, 1 gives white. */
function lighten(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(
    r + (255 - r) * amount,
    g + (255 - g) * amount,
    b + (255 - b) * amount,
  );
}

/** Mixes a hex color with black. amount 0 keeps the color, 1 gives black. */
function darken(hex: string, amount: number): string {
  const [r, g, b] = hexToRgb(hex);
  return rgbToHex(r * (1 - amount), g * (1 - amount), b * (1 - amount));
}


// design: DR-20261128-data-palette
export const STEEP_BASE: Record<STEEPCategory, string> = {
  social:        '#CC79A7',
  technological: '#56B4E9',
  economic:      '#E69F00',
  environmental: '#009E73',
  political:     '#D55E00',
  legal:         '#007CBF',
  ethical:       '#F0E442',
};

/** Color set for one STEEPLE category, derived from its base hex. */
export interface CategoryColors {
  /** The base hex. */
  vivid: string;
  /** Light tint of the base, for backgrounds. */
  mutedBgLight: string;
  /** Dark shade of the base, for text on white or on mutedBgLight. */
  textLight: string;
  /** Same as vivid. */
  borderColor: string;
}

function deriveCategoryColors(base: string): CategoryColors {
  return {
    vivid: base,
    mutedBgLight: lighten(base, 0.82),
    textLight: darken(base, 0.35),
    borderColor: base,
  };
}

export const STEEP_COLORS: Record<STEEPCategory, CategoryColors> = Object.fromEntries(
  (Object.entries(STEEP_BASE) as [STEEPCategory, string][]).map(
    ([cat, hex]) => [cat, deriveCategoryColors(hex)]
  )
) as Record<STEEPCategory, CategoryColors>;

// design: DR-20261128-data-palette
STEEP_COLORS.ethical.textLight = darken(STEEP_BASE.ethical, 0.48);


export interface SentimentColors {
  vivid: string;
}

// design: DR-20261128-data-palette
export const SENTIMENT_COLORS: Record<Sentiment, SentimentColors> = {
  positive: { vivid: '#16A34A' },
  negative: { vivid: '#DC2626' },
  neutral:  { vivid: '#64748B' },
};

/** The vivid color of each sentiment. */
export const SENTIMENT_DOT_COLORS: Record<Sentiment, string> = {
  positive: SENTIMENT_COLORS.positive.vivid,
  negative: SENTIMENT_COLORS.negative.vivid,
  neutral: SENTIMENT_COLORS.neutral.vivid,
};


export const PROBABILITY_COLORS: Record<Probability, { vivid: string; bgLight: string }> = {
  probable:  { vivid: '#00d4aa', bgLight: '#DFF5EF' },
  plausible: { vivid: '#7c5cfc', bgLight: '#EDDFFF' },
  possible:  { vivid: '#ff9f1c', bgLight: '#FFF0D9' },
};


export interface ImportanceStyle {
  label: string;
  fontWeight: number;
  fontSize: number;
  letterSpacing: string;
  textTransform: string;
  lineWidth: number;
  lineOpacity: number;
  textOpacity: number;
}

export const IMPORTANCE_STYLES: Record<Importance, ImportanceStyle> = {
  critical: { label: 'CRITICAL', fontWeight: 700, fontSize: 9, letterSpacing: '0.04em', textTransform: 'uppercase', lineWidth: 2.5, lineOpacity: 0.6, textOpacity: 1 },
  high:     { label: 'High',     fontWeight: 600, fontSize: 10, letterSpacing: '0',      textTransform: 'none',      lineWidth: 2,   lineOpacity: 0.5, textOpacity: 0.85 },
  medium:   { label: 'Medium',   fontWeight: 400, fontSize: 9,  letterSpacing: '0',      textTransform: 'none',      lineWidth: 1,   lineOpacity: 0.2, textOpacity: 0.6 },
  low:      { label: 'Low',      fontWeight: 300, fontSize: 9,  letterSpacing: '0',      textTransform: 'none',      lineWidth: 0.5, lineOpacity: 0.15, textOpacity: 0.4 },
};


export const SURFACES = {
  light: {
    app: '#FAFAFA',
    card: '#FFFFFF',
    cardAlt: '#FFFFFF',
    elevated: '#F5F5F5',
    hover: '#f5f5f5',
    active: '#e0e0e0',
    input: '#f5f5f5',
    footer: '#f5f5f5',
    text: '#1B1B1D',
    textSecondary: '#434B53',
    textMuted: '#7D858C',
    border: '#E0E0E0',
    borderSubtle: '#F0F0F0',
  },
} as const;

export const INTERACTION = {
  selection: '#3b82f6',
  connectTarget: '#22d3ee',
  connectSource: '#f59e0b',
  warning: '#f59e0b',
  newExpand: '#d69e2e',
  generating: '#a855f7',
  generatingBorder: '#a78bfa',
} as const;


export { hexToRgb, rgbToHex, rgba, lighten, darken };
