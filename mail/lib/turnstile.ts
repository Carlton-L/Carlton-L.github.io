/**
 * Cloudflare Turnstile, the server half. The form gets a token from the widget and sends it as
 * `turnstile`; this asks Cloudflare whether it is real. A token works once and for five minutes.
 *
 *   passed  Cloudflare says yes, for this form and this site
 *   failed  no token, a used or made-up one, or one from another form or site
 *   down    Cloudflare didn't answer, or our secret is wrong. Not the visitor's fault
 *
 * The visitor's IP address isn't sent; Cloudflare lists it as optional.
 */
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
const ACTION = 'contact';

// Sites a token may come from. Never add localhost in production.
const hostnames = (process.env.TURNSTILE_HOSTNAMES ?? 'carlton.dev').split(',').map((s) => s.trim()).filter(Boolean);

type Answer = { success?: boolean; action?: string; hostname?: string; 'error-codes'?: string[] };

export async function checkTurnstile(token: unknown, secret: string): Promise<'passed' | 'failed' | 'down'> {
  if (typeof token !== 'string' || !token || token.length > 2048) return 'failed';
  let a: Answer;
  try {
    const r = await fetch(VERIFY, {
      method: 'POST',
      body: new URLSearchParams({ secret, response: token }),
      signal: AbortSignal.timeout(5000),
    });
    a = (await r.json()) as Answer;
  } catch (e) {
    console.error('turnstile: no answer', (e as Error).message);
    return 'down';
  }
  const codes = a.success ? [] : a['error-codes'] ?? [];
  if (codes.some((c) => c.endsWith('-input-secret') || c === 'internal-error')) {
    console.error('turnstile: check failed on our side', codes);
    return 'down';
  }
  if (a.success && a.action === ACTION && hostnames.includes(a.hostname ?? '')) return 'passed';
  console.warn('turnstile: refused', { codes, action: a.action, hostname: a.hostname });
  return 'failed';
}
