export interface AuthUser {
  id: string;
  email?: string;
  name?: string;
  picture?: string;
  tier: string;
  /** Marketing-consent status per topic. Absent on older backends, which means "unasked". */
  marketing?: { other_products?: MarketingStatus };
}

export type MarketingStatus = 'granted' | 'declined' | 'unasked';
export type MarketingTopic = 'other_products';

function backendBase(): string {
  const raw = (import.meta.env.VITE_FUTURITY_API_URL as string | undefined) || '';
  return raw === 'same-origin' ? '' : raw;
}

/** Milliseconds before `fetchMe` aborts and resolves null. */
export const ME_TIMEOUT_MS = 8000;

/** The signed-in user, or null when signed out, on any error, or after `ME_TIMEOUT_MS`. */
export async function fetchMe(): Promise<AuthUser | null> {
  const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = ctrl ? setTimeout(() => ctrl.abort(), ME_TIMEOUT_MS) : null;
  try {
    const r = await fetch(`${backendBase()}/api/auth/me`, { credentials: 'include', signal: ctrl?.signal });
    if (!r.ok) return null;
    const data = (await r.json()) as { user: AuthUser | null };
    return data.user ?? null;
  } catch {
    return null;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Ends the server session. Resolves even when the request fails. */
export async function logout(): Promise<void> {
  try {
    await fetch(`${backendBase()}/api/auth/logout`, { method: 'POST', credentials: 'include' });
  } catch {
    /* ignored */
  }
}

/** Deletes the account and its sessions. Returns true on success. */
export async function deleteAccount(): Promise<boolean> {
  try {
    const r = await fetch(`${backendBase()}/api/auth/me`, {
      method: 'DELETE', credentials: 'include',
    });
    return r.ok;
  } catch {
    return false;
  }
}

/** The OAuth providers the backend has configured, e.g. `['google']`. Throws on a network error or a non-2xx. */
export async function fetchAuthProviders(): Promise<string[]> {
  const r = await fetch(`${backendBase()}/api/auth/providers`, { credentials: 'include' });
  if (!r.ok) throw new Error(`auth/providers ${r.status}`);
  const data = (await r.json()) as { providers?: string[] };
  return data.providers ?? [];
}

/** The provider login URL, for a full-page navigation.
 * @param next Relative path and search to return to after sign-in, sent as `?next=`.
 * @param opts.marketing Adds `marketing=1` for an explicit opt-in. */
export function loginUrl(
  provider: 'google' | 'linkedin' = 'google',
  next?: string,
  opts: { marketing?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (next) params.set('next', next);
  // The backend reads a missing marketing param as "unasked".
  if (opts.marketing) params.set('marketing', '1');
  const q = params.toString();
  return `${backendBase()}/api/auth/${provider}/login${q ? `?${q}` : ''}`;
}

/** Grants or withdraws one marketing topic. Returns the refreshed user, or throws on a non-2xx. */
export async function updateMarketingPreference(topic: MarketingTopic, status: 'granted' | 'declined'): Promise<AuthUser> {
  const res = await fetch(`${backendBase()}/api/auth/me/preferences`, {
    method: 'PATCH', credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ topic, status }),
  });
  if (!res.ok) throw new Error(`preferences: HTTP ${res.status}`);
  const data = (await res.json()) as { user: AuthUser };
  return data.user;
}

/** Up to two uppercase initials from the user's name, or email when there is no name. */
export function userInitials(user: AuthUser): string {
  const src = (user.name || user.email || '?').trim();
  const parts = src.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return src.slice(0, 2).toUpperCase();
}
