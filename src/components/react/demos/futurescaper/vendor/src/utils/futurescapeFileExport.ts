import {
  type FutureInput,
  type Consequence,
  type ReportData,
  STEEP_LABELS,
  HORIZON_LABELS,
  PROBABILITY_LABELS,
  TIMEFRAME_LABELS,
} from '../types';
import type { FuturescapeDataPayload } from '../api/persistence';
import { sentimentGlyphSvg } from '../components/nodes/sentimentGlyph';

/** Optional parts of the reload payload. */
export interface ReloadExtras {
  report?: ReportData | null;
  reportFingerprint?: string | null;
  mapLayout?: { nodes: Array<{ id: string; position: { x: number; y: number } }> };
}

function forExport(input: FutureInput, includeSourceContext: boolean): FutureInput {
  if (includeSourceContext || input.sourceText == null) return input;
  const copy: FutureInput = { ...input };
  delete (copy as { sourceText?: string }).sourceText;
  return copy;
}

/** Returns a copy of the report without `claimToken`, or null when there is no report. */
export function reportForExport(report: ReportData | null | undefined): ReportData | null {
  if (!report) return null;
  if (!report.claimToken) return report;
  const copy = { ...report };
  delete copy.claimToken;
  return copy;
}

// design: DR-20261130-exports-drop-source-text
/** Builds the reload payload. Drops `input.sourceText` unless `includeSourceContext` is true. */
export function buildReloadPayload(
  input: FutureInput,
  consequences: Consequence[],
  extras: ReloadExtras = {},
  includeSourceContext = false,
): FuturescapeDataPayload {
  return {
    version: 1,
    savedAt: new Date().toISOString(),
    input: forExport(input, includeSourceContext),
    consequences,
    report: reportForExport(extras.report),
    reportFingerprint: extras.reportFingerprint ?? null,
    mapLayout: {
      nodes: extras.mapLayout?.nodes ?? [],
      viewport: { x: 0, y: 0, zoom: 1 },
    },
  };
}

/** Returns a `<script id="futurescaper-data">` JSON tag for the payload, with every `<` escaped as `\u003c`. */
export function buildEmbeddedDataScript(payload: FuturescapeDataPayload): string {
  const json = JSON.stringify(payload).replace(/</g, '\\u003c');
  return `<script id="futurescaper-data" type="application/json">${json}</script>`;
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

const ORDER_TITLES: Record<number, string> = {
  1: '1st Order — Direct Effects',
  2: '2nd Order — Ripple Effects',
  3: '3rd Order — Cascade Effects',
  4: '4th Order — Systemic Shifts',
  5: '5th Order — Paradigm Shifts',
};

/**
 * Builds a standalone HTML file for the map. It renders a readable summary of the
 * consequences by order and the actions, and embeds the reload payload.
 */
export function buildMapHtmlExport(
  input: FutureInput,
  consequences: Consequence[],
  extras: ReloadExtras = {},
  includeSourceContext = false,
): string {
  const payload = buildReloadPayload(input, consequences, extras, includeSourceContext);

  const realConsequences = consequences.filter(c => !c.nodeType || c.nodeType === 'consequence');
  const actions = consequences.filter(c => c.nodeType === 'action');

  const sectionFor = (order: number): string => {
    const items = realConsequences.filter(c => c.order === order);
    if (items.length === 0) return '';
    const rows = items
      .map(c => {
        const meta = [
          STEEP_LABELS[c.category],
          c.probability ? PROBABILITY_LABELS[c.probability] : '',
          c.timeFrame ? TIMEFRAME_LABELS[c.timeFrame] : '',
          c.importance ? `impact: ${c.importance}` : '',
        ]
          .filter(Boolean)
          .join(' · ');
        return `<li><span class="glyph">${sentimentGlyphSvg(c.sentiment, 16, 3)}</span>
          <div><p class="text">${escapeHtml(c.text)}</p>
          <p class="meta">${escapeHtml(meta)}</p></div></li>`;
      })
      .join('\n');
    return `<section><h2>${escapeHtml(ORDER_TITLES[order] ?? `Order ${order}`)}</h2><ul>${rows}</ul></section>`;
  };

  const actionsSection =
    actions.length > 0
      ? `<section><h2>Actions</h2><ul>${actions
          .map(c => {
            const meta = [
              c.stance ? `stance: ${c.stance}` : '',
              c.effort ? `effort: ${c.effort}` : '',
              c.importance ? `impact: ${c.importance}` : '',
            ]
              .filter(Boolean)
              .join(' · ');
            return `<li><span class="glyph">◆</span><div><p class="text">${escapeHtml(
              c.text,
            )}</p><p class="meta">${escapeHtml(meta)}</p></div></li>`;
          })
          .join('\n')}</ul></section>`
      : '';

  const body = [1, 2, 3, 4, 5].map(sectionFor).join('\n') + actionsSection;

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${escapeHtml(input.title)} — Futurescape Map</title>
${buildEmbeddedDataScript(payload)}
<style>
  :root { color-scheme: light; }
  body { margin: 0; background: #FBFAF7; color: #15140F;
    font-family: "Helvetica Neue", Helvetica, Arial, sans-serif; line-height: 1.55; }
  .wrap { max-width: 760px; margin: 0 auto; padding: 48px 24px 80px; }
  .kicker { font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #8A8472; font-weight: 700; }
  h1 { font-size: 28px; margin: 6px 0 4px; letter-spacing: -0.02em; }
  .scenario { color: #5C5849; font-size: 15px; margin: 0 0 8px; }
  .summary-meta { color: #8A8472; font-size: 13px; margin: 0 0 28px; }
  section { margin: 0 0 28px; }
  h2 { font-size: 13px; letter-spacing: 0.04em; text-transform: uppercase; color: #5C5849;
    border-bottom: 1px solid #ECE9E1; padding-bottom: 6px; margin: 0 0 12px; }
  ul { list-style: none; margin: 0; padding: 0; }
  li { display: flex; gap: 12px; padding: 10px 0; border-bottom: 1px solid #F1EEE7; }
  .glyph { width: 18px; flex-shrink: 0; padding-top: 3px; color: #8A8472; }
  .text { margin: 0; font-size: 15px; }
  .meta { margin: 3px 0 0; font-size: 12px; color: #8A8472; }
  footer { margin-top: 40px; color: #B5AF9E; font-size: 12px; border-top: 1px solid #ECE9E1; padding-top: 16px; }
  .reopen { background: #F3F0E8; border: 1px solid #E4DFD2; border-radius: 8px;
    padding: 12px 14px; font-size: 13px; color: #5C5849; margin: 0 0 28px; }
</style>
</head>
<body>
  <div class="wrap">
    <p class="kicker">Futurescaper</p>
    <h1>${escapeHtml(input.title)}</h1>
    ${input.description ? `<p class="scenario">${escapeHtml(input.description)}</p>` : ''}
    <p class="summary-meta">${escapeHtml(HORIZON_LABELS[input.horizon])} horizon · ${
    realConsequences.length
  } consequence${realConsequences.length === 1 ? '' : 's'}${
    actions.length ? ` · ${actions.length} action${actions.length === 1 ? '' : 's'}` : ''
  }</p>
    <p class="reopen">This file can be reopened in Futurescaper via <strong>Open a saved
      Futurescape → Open HTML file</strong> to restore the full interactive map.</p>
    ${body}
    <footer>Generated with Futurescaper — “Synthesizing Futures” methodology.</footer>
  </div>
</body>
</html>`;
}
