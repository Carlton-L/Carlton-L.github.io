// design: DR-20261129-sentiment-glyphs
export const SENTIMENT_GLYPH_PATHS: Record<string, string[]> = {
  positive: ['M7 7h10v10', 'M7 17 17 7'],
  negative: ['m7 7 10 10', 'M17 7v10H7'],
  neutral: ['M4 9.5q2.5-3 5 0t5 0 5 0', 'M4 15.5q2.5-3 5 0t5 0 5 0'],
};

/** Returns the sentiment glyph as an SVG string with an accessible label. */
export function sentimentGlyphSvg(sentiment: string, size: number, strokeWidth: number): string {
  const label = sentiment in SENTIMENT_GLYPH_PATHS ? sentiment : 'neutral';
  const paths = SENTIMENT_GLYPH_PATHS[label].map((d) => `<path d="${d}"/>`).join('');
  return `<svg role="img" aria-label="${label[0].toUpperCase()}${label.slice(1)}" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="${strokeWidth}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;
}
