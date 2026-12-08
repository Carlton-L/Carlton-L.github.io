// design: DR-20261129-anon-preview-report
const KEY = 'fs_anon_report_used';

export function hasUsedAnonReport(): boolean {
  try {
    return localStorage.getItem(KEY) === '1';
  } catch {
    return false;
  }
}

export function markAnonReportUsed(): void {
  try {
    localStorage.setItem(KEY, '1');
  } catch {
    // Browsers can block storage access.
  }
}
