/** The `/api/futurescape/usage` response: daily limits and plan entitlements. Optional fields are absent on older backends. */
/** The limited-plan map cap to use until /usage has answered. */
export const DEFAULT_LIMITED_NODE_CAP = 16;

export interface Usage {
  tier: string;
  maps_used: number;
  maps_limit: number;
  reports_used: number;
  reports_limit: number;
  nodes_used: number;
  nodes_limit: number;
  captcha_cleared: boolean;
  resets_in_seconds: number;
  /** Daily counts per account: `research` for search planning and ranking, `academic` for paper searches. */
  research_used?: number;
  research_limit?: number;
  academic_used?: number;
  academic_limit?: number;
  /** True when no upgraded map slots are left. Always true when signed out. */
  limited?: boolean;
  /** Whether the next report is full or a preview. */
  report_mode?: 'full' | 'preview';
  /** Per-map node cap for new work on the current plan. */
  node_cap?: number;
  /** Maps below this node count are free on every tier. */
  limited_node_cap?: number;
  /** Allowance left plus credits. -1 means unmetered. */
  upgraded_maps_remaining?: number;
  full_reports_remaining?: number;
  /** Plan totals. -1 means unmetered. */
  maps_allowance?: number;
  reports_allowance?: number;
  maps_allowance_used?: number;
  reports_allowance_used?: number;
  map_credits?: number;
  report_credits?: number;
  can_save?: boolean;
  can_publish?: boolean;
  can_go_private?: boolean;
  /** True when the request sent a session cookie the server could not resolve. */
  session_stale?: boolean;
  /** Download, export and share are allowed. False when signed out. */
  can_export?: boolean;
  /** Web research is allowed. False when signed out. */
  web_research?: boolean;
  /** Max uploadable context docs. -1 means unbounded. */
  context_doc_limit?: number;
  /** Total characters of extracted context allowed. -1 means unbounded. */
  context_char_budget?: number;
}

function backendUrl(): string {
  const raw = (import.meta.env.VITE_FUTURITY_API_URL as string | undefined) || '';
  return raw === 'same-origin' ? '' : raw;
}

const USAGE_TTL_MS = 1000;
const USAGE_EVENT_COALESCE_MS = 250;

let generation = 0;
let cached: { at: number; gen: number; value: Usage | null } | null = null;
let inFlight: { gen: number; promise: Promise<Usage | null> } | null = null;
let coalesceTimer: ReturnType<typeof setTimeout> | undefined;

/** Drops the cached snapshot so the next fetch reaches the server. */
export function invalidateUsage(): void {
  generation += 1;
  cached = null;
}

/** Clears the cache, the shared in-flight request and any pending event. For tests. */
export function __resetUsageCache(): void {
  invalidateUsage();
  inFlight = null;
  if (coalesceTimer !== undefined) {
    clearTimeout(coalesceTimer);
    coalesceTimer = undefined;
  }
}

async function requestUsage(): Promise<Usage | null> {
  try {
    const r = await fetch(`${backendUrl()}/api/futurescape/usage`, {
      credentials: 'include',
    });
    if (!r.ok) return null;
    return (await r.json()) as Usage;
  } catch {
    return null;
  }
}

/** Today's usage, or null on any failure. Calls within `USAGE_TTL_MS` share one request; `force` skips the cache. */
export async function fetchUsage(options: { force?: boolean } = {}): Promise<Usage | null> {
  if (options.force) invalidateUsage();

  if (cached && cached.gen === generation && Date.now() - cached.at < USAGE_TTL_MS) {
    return cached.value;
  }
  if (inFlight && inFlight.gen === generation) return inFlight.promise;

  const gen = generation;
  const promise = requestUsage().then((value) => {
    if (gen === generation) cached = { at: Date.now(), gen, value };
    return value;
  });
  inFlight = { gen, promise };
  void promise.finally(() => { if (inFlight?.promise === promise) inFlight = null; });
  return promise;
}

/** Window event dispatched after a metered job settles. */
export const USAGE_CHANGED_EVENT = 'futurescape:usage-changed';
/** Invalidates the cache and dispatches `USAGE_CHANGED_EVENT` once per burst of calls within `USAGE_EVENT_COALESCE_MS`. */
export function notifyUsageChanged(): void {
  invalidateUsage();
  if (typeof window === 'undefined') return;
  if (coalesceTimer !== undefined) return;
  coalesceTimer = setTimeout(() => {
    coalesceTimer = undefined;
    invalidateUsage();
    window.dispatchEvent(new Event(USAGE_CHANGED_EVENT));
  }, USAGE_EVENT_COALESCE_MS);
}

/** Window event dispatched when a metered action starts. `detail.meter` names the meter. */
export const USAGE_PENDING_EVENT = 'futurescape:usage-pending';
export type UsageMeter = 'map' | 'report';
/** Dispatches `USAGE_PENDING_EVENT` for one meter. */
export function notifyUsagePending(meter: UsageMeter): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(USAGE_PENDING_EVENT, { detail: { meter } }));
  }
}

/** Formats seconds as `5h 12m`, `12m`, or `soon` under a minute. */
export function formatResetIn(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h <= 0 && m <= 0) return 'soon';
  if (h <= 0) return `${m}m`;
  return `${h}h ${m}m`;
}
