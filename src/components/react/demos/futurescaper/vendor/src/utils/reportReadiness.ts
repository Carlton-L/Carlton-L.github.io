import type { Consequence } from '../types';

// design: DR-20261130-report-minimum-map
/** Fewest consequences a map needs for a report. Matches the backend's `REPORT_MIN_CONSEQUENCES`. */
export const MIN_REPORT_CONSEQUENCES = 5;

/** Counts consequence nodes with text, excluding action nodes. */
export function reportConsequenceCount(consequences: Consequence[]): number {
  return consequences.filter(
    (c) => c.text && c.text.trim().length > 0 && (!c.nodeType || c.nodeType === 'consequence'),
  ).length;
}

/** True when the map has at least `MIN_REPORT_CONSEQUENCES` consequences. */
export function isReportReady(consequences: Consequence[]): boolean {
  return reportConsequenceCount(consequences) >= MIN_REPORT_CONSEQUENCES;
}

/** Returns how many more consequences the report needs, as a sentence, or null when it is ready. */
export function reportGateNote(consequences: Consequence[]): string | null {
  const n = reportConsequenceCount(consequences);
  if (n >= MIN_REPORT_CONSEQUENCES) return null;
  const need = MIN_REPORT_CONSEQUENCES - n;
  return `Add ${need} more consequence${need === 1 ? '' : 's'} for a meaningful report (${n}/${MIN_REPORT_CONSEQUENCES}).`;
}
