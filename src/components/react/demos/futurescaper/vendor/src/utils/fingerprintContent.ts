import type { FutureInput, Consequence, ReportData } from '../types';

/** Hashes the input, consequences and report (djb2 over JSON, with the length). */
export function fingerprintContent(
  input: FutureInput, consequences: Consequence[], report: ReportData | null,
): string {
  const s = JSON.stringify({ input, consequences, report });
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `${h}:${s.length}`;
}
