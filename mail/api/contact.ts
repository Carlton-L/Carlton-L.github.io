import type { VercelRequest, VercelResponse } from '../lib/vercel';
import { Resend } from 'resend';
import { cors, originAllowed } from '../lib/cors.js';
import { hasLink, validateContact } from '../lib/validate.js';
import { checkTurnstile } from '../lib/turnstile.js';
import { notifyHtml, notifyText, PALETTE_HOT, type Ctx } from '../lib/templates.js';

/**
 * POST /api/contact
 * Body: { name, email, message, turnstile, website?, bg?, field? }
 *   turnstile = the widget's token, checked with Cloudflare before anything is sent
 *   website   = honeypot, must be empty
 *   bg        = base64 PNG, one 600x120 frame of the visitor's dither field, shown as a VIEW op (cid:hero)
 *   field     = short label of their settings, e.g. "GRN · RIDGE · BAYER2 · density 0.77"
 *
 * Sends one email, to CONTACT_TO. from = our verified domain, reply_to = the visitor, so
 * "Reply" goes straight back to them. The visitor is never emailed: their address is unproven,
 * and in December 2026 a bot used the old receipt to send links to strangers (see README).
 * Their confirmation is on the page.
 *
 * Why `from` can't be the visitor: SPF/DKIM/DMARC authenticate the From domain;
 * we can only sign for carlton.dev. reply_to carries no such rule.
 *
 * Logs never hold a visitor's name, address or message.
 */
const BG_MAX = 60 * 1024; // base64 chars (~45 KB of PNG)
const PNG_B64 = /^iVBORw0KGgo/; // base64 of the PNG signature

export default async function handler(req: VercelRequest, res: VercelResponse) {
  if (cors(req, res)) return;
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  if (!originAllowed(req)) return res.status(403).json({ error: 'Origin not allowed.' });

  const apiKey = process.env.RESEND_API_KEY;
  const to = process.env.CONTACT_TO;
  const from = process.env.CONTACT_FROM;
  const turnstileSecret = process.env.TURNSTILE_SECRET_KEY;
  if (!apiKey || !to || !from || !turnstileSecret) {
    console.error('contact: missing env', { apiKey: !!apiKey, to: !!to, from: !!from, turnstile: !!turnstileSecret });
    return res.status(500).json({ error: 'Mail is not configured.' });
  }

  const body = (typeof req.body === 'string' ? safeJson(req.body) : req.body) as Record<string, unknown> | null;

  // Honeypot: a hidden field real users never see. Bots fill every field.
  // Return 200 so the bot believes it succeeded and does not retry/adapt.
  if (body && body.website) {
    console.warn('contact: honeypot tripped');
    return res.status(200).json({ ok: true });
  }

  const v = validateContact(body);
  if (!v.ok) return res.status(400).json({ error: v.error, field: v.field });
  const { name, email, message } = v.data;

  // After validation, so a typo doesn't use up the token
  const human = await checkTurnstile(body?.turnstile, turnstileSecret);
  if (human === 'failed') return res.status(403).json({ error: 'Bot check failed. Try again.' });
  if (human === 'down') return res.status(503).json({ error: 'Could not send right now. Email me directly instead.' });

  // Optional field snapshot: strictly a PNG, strictly small, or dropped.
  let bg: string | null = null;
  if (typeof body?.bg === 'string' && body.bg.length <= BG_MAX && PNG_B64.test(body.bg) && /^[A-Za-z0-9+/=]+$/.test(body.bg)) bg = body.bg;
  const field = typeof body?.field === 'string' ? body.field.replace(/[^\w .·:-]/g, '').slice(0, 60) : '';
  const palName = (field.match(/^(GRN|AMB|CYN|MONO)/) || [])[1] || 'GRN';
  const sig = PALETTE_HOT[palName] || PALETTE_HOT.GRN;

  const when = new Date().toLocaleString('en-GB', { timeZone: 'Europe/Madrid', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit', timeZoneName: 'short' });
  // Unique per message, so threading never collapses two visitors into one conversation
  const ref = globalThis.crypto.randomUUID();
  const ctx: Ctx = { name, email, message, id: ref, when, field, sig, bg: !!bg };

  const sent = await new Resend(apiKey).emails.send({
    from,
    to,
    replyTo: email,
    subject: `${hasLink(message) ? '[link] ' : ''}carlton.dev: ${name}`,
    text: notifyText(ctx),
    html: notifyHtml(ctx),
    headers: { 'X-Entity-Ref-ID': ref },
    tags: [{ name: 'kind', value: 'contact-notify' }],
    attachments: bg ? [{ filename: 'field.png', content: bg, contentType: 'image/png', contentId: 'hero' }] : undefined,
  });

  if (sent.error) {
    // The error's name says what went wrong. Its message can quote the address, so it stays out.
    console.error('contact: send failed', sent.error.name);
    return res.status(502).json({ error: 'Could not send right now. Email me directly instead.' });
  }
  return res.status(200).json({ ok: true, id: sent.data?.id ?? ref });
}

function safeJson(s: string): unknown {
  try { return JSON.parse(s); } catch { return null; }
}
