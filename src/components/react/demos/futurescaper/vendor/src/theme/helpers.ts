import type { STEEPCategory, Sentiment, Probability, Importance, NodeType } from '../types';
import {
  STEEP_COLORS,
  SENTIMENT_COLORS,
  PROBABILITY_COLORS,
  IMPORTANCE_STYLES,
  SURFACES,
  type CategoryColors,
  type ImportanceStyle,
  darken,
  rgba,
} from './tokens/colors';



export function getCategoryColors(category: STEEPCategory): CategoryColors {
  return STEEP_COLORS[category];
}

/** Light background tint of a category. */
export function getSteepMutedBg(category: STEEPCategory): string {
  const c = STEEP_COLORS[category];
  return c.mutedBgLight;
}

/** Text color of a category, for use on its light tint. */
export function getSteepTextColor(category: STEEPCategory): string {
  const c = STEEP_COLORS[category];
  return c.textLight;
}

/** Base color of a category. */
export function getSteepVivid(category: STEEPCategory): string {
  return STEEP_COLORS[category].vivid;
}



/** Text, background and border colors for a sentiment chip. */
export function getSentimentChip(sentiment: Sentiment): { text: string; bg: string; border: string } {
  const vivid = (SENTIMENT_COLORS[sentiment] ?? SENTIMENT_COLORS.neutral).vivid;
  return { text: darken(vivid, 0.35), bg: rgba(vivid, 0.08), border: rgba(vivid, 0.15) };
}

/** Vivid color of a sentiment. Unknown values fall back to neutral. */
export function getSentimentVivid(sentiment: Sentiment): string {
  return (SENTIMENT_COLORS[sentiment] ?? SENTIMENT_COLORS.neutral).vivid;
}



export function getProbabilityBg(probability: Probability): string {
  const c = PROBABILITY_COLORS[probability];
  return c.bgLight;
}

export function getProbabilityVivid(probability: Probability): string {
  return PROBABILITY_COLORS[probability].vivid;
}



/** Type and line style for an importance level. Unknown values fall back to medium. */
export function getImportanceStyle(importance: Importance): ImportanceStyle {
  return IMPORTANCE_STYLES[importance] ?? IMPORTANCE_STYLES.medium;
}

/**
 * Line and text colors for an importance indicator.
 * Action nodes take the category color. Consequence nodes take a muted gray, or brown when critical.
 */
export function getImportanceColors(
  importance: Importance,
  nodeType: NodeType = 'consequence',
  category?: STEEPCategory,
): { lineColor: string; textColor: string } {
  const style = IMPORTANCE_STYLES[importance] ?? IMPORTANCE_STYLES.medium;

  if (nodeType === 'action') {
    const catColor = category ? STEEP_COLORS[category].vivid : '#56B4E9';
    return {
      lineColor: catColor,
      textColor: `rgba(0,0,0,${style.textOpacity})`,
    };
  }

  if (importance === 'critical') {
    return { lineColor: '#92400e', textColor: '#92400e' };
  }
  const base = SURFACES.light.textMuted;
  return { lineColor: base, textColor: base };
}



// design: DR-20261128-light-only
export function surface() {
  return SURFACES.light;
}

/** Card colors for a node type. Action nodes get a dark card. */
export function getNodeCardColors(nodeType: NodeType) {
  const s = surface();

  if (nodeType === 'action') {
    return {
      bg: '#111114',
      text: '#FFFFFF',
      textMuted: 'rgba(255,255,255,0.6)',
      border: 'rgba(255,255,255,0.2)',
      inputBg: 'rgba(255,255,255,0.08)',
      inputBorder: 'rgba(255,255,255,0.2)',
      btnBg: 'rgba(255,255,255,0.1)',
      btnActiveBg: '#FFFFFF',
      btnActiveText: s.text,
    };
  }

  return {
    bg: s.cardAlt,
    text: s.text,
    textMuted: s.textMuted,
    border: s.border,
    inputBg: s.input,
    inputBorder: s.border,
    btnBg: s.input,
    btnActiveBg: s.text,
    btnActiveText: '#FFFFFF',
  };
}



export { STEEP_COLORS, SENTIMENT_COLORS, SENTIMENT_DOT_COLORS, PROBABILITY_COLORS, IMPORTANCE_STYLES, SURFACES, INTERACTION } from './tokens/colors';
