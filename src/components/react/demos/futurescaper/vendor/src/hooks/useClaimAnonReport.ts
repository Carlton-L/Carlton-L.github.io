import { useEffect, useRef } from 'react';
import type { ReportData } from '../types';
import { useAuth } from '../context/AuthContext';
import { claimReportViaProxy } from '../api/proxy';

/** Returns the report without its `claimToken`. */
export function withoutClaimToken(report: ReportData): ReportData {
  if (!report.claimToken) return report;
  const copy = { ...report };
  delete copy.claimToken;
  return copy;
}

/** Claims an anonymous report once a user is signed in, then calls `onClaimed` with the report minus its claim token. */
export function useClaimAnonReport(
  report: ReportData | null | undefined,
  onClaimed: (report: ReportData) => void,
): void {
  const { user } = useAuth();
  const attemptedRef = useRef<Set<string>>(new Set());
  const onClaimedRef = useRef(onClaimed);
  useEffect(() => { onClaimedRef.current = onClaimed; });

  const reportId = report?.reportId;
  const claimToken = report?.claimToken;
  useEffect(() => {
    if (!user || !reportId || !claimToken) return;
    if (attemptedRef.current.has(reportId)) return;
    attemptedRef.current.add(reportId);
    let alive = true;
    void claimReportViaProxy(reportId, claimToken).then((owned) => {
      if (!alive) return;
      if (owned && report) onClaimedRef.current(withoutClaimToken(report));
      else attemptedRef.current.delete(reportId);
    });
    return () => { alive = false; };
    // Keyed on reportId and claimToken; the report object changes identity between renders.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, reportId, claimToken]);
}
