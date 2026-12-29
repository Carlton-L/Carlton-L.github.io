/**
 * Email templates in the site's patch grammar: a stack of operator cards
 * (TXT / VIEW / DATA / SYS) on a #0a0a0b ground, 600px, tables + inline styles.
 *
 * Two emails share one shell:
 *   receiptHtml  → the visitor: note, channels, receipt strip
 *   notifyHtml   → Carlton: the message (reply-to is the visitor), their field,
 *                  input readout, relay strip
 * Each has a plain-text twin (receiptText / notifyText) for the multipart body.
 *
 * The receipt carries nothing the visitor sent (see Receipt below).
 *
 * The visitor's field: the contact page renders one 600x120 frame of the
 * dither background with the visitor's own settings and sends it as base64;
 * contact.ts attaches it to the notification as cid:hero and viewOp() frames it
 * as a VIEW operator. No image → same-height dark box, nothing shifts.
 *
 * Client constraints baked in (learned the hard way, see mail/README.md):
 *   - no CSS backgrounds on cells (Outlook web drops them); art is an <img>
 *   - dividers are 1px bgcolor rows, not borders (Outlook dark mode inverts borders)
 *   - spacing is spacer rows, not margins/padding on wrappers (same reason)
 *   - color-scheme meta + bgcolor attrs + !important pins keep Apple Mail and
 *     Proton from lightening the dark ground; p.pm-muted keeps muted text muted
 *   - <img> carries a dark background so a slow load never flashes white
 *   - no emoji: the stop marker is a CSS square, identical everywhere
 */
const F_SANS = "'proxima-nova','Inter',Helvetica,Arial,sans-serif";
const F_MONO = "'IBM Plex Mono','SFMono-Regular',Menlo,Consolas,monospace";
const C = { bg: '#0a0a0b', el: '#101013', sur: '#161619', text: '#e6e6e2', muted: '#8f8f8a', dim: '#5c5c58', border: '#232326', bad: '#ff6b60' };
const TYP: Record<string, [string, string]> = { view: ['#123c24', '#3dff88'], txt: ['#2a2a20', '#e6e6d8'], data: ['#0f2c3d', '#56b4e9'], sys: ['#232326', '#8f8f8a'] };
export const PALETTE_HOT: Record<string, string> = { GRN: '#3dff88', AMB: '#e8a317', CYN: '#56b4e9', MONO: '#9f9f98' };

export const esc = (s: string) =>
  String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** 1px divider drawn as a cell background (not a CSS border): Outlook dark mode treats
 *  cell borders as foreground and inverts them to white; backgrounds it greys evenly. */
const rule = (bg = C.border) => `<tr><td bgcolor="${bg}" height="1" style="height:1px;line-height:1px;font-size:0;padding:0;background-color:${bg};">&nbsp;</td></tr>`;

function op(name: string, typ: keyof typeof TYP, body: string) {
  const [tb, tf] = TYP[typ];
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pm-op" bgcolor="${C.el}" style="border-collapse:separate;background:${C.el};background-color:${C.el};border:1px solid ${C.border};border-radius:7px;margin:0;">
  <tr><td bgcolor="${C.el}" style="padding:6px 10px;background-color:${C.el};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;color:${C.muted};">${esc(name)}</td>
      <td align="right" style="font-family:${F_MONO};font-size:9px;letter-spacing:1.5px;"><span style="display:inline-block;padding:1px 6px;border-radius:3px;background:${tb};color:${tf};font-weight:700;">${typ.toUpperCase()}</span></td>
    </tr></table>
  </td></tr>
  ${rule()}
  <tr><td class="pm-text" bgcolor="${C.el}" style="padding:12px 14px;font-family:${F_SANS};font-size:14px;line-height:1.6;color:${C.text};background-color:${C.el};">${body}</td></tr>
</table>`;
}

const readout = (rows: [string, string, boolean?][], sig: string, valueColor = C.text) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="font-family:${F_MONO};font-size:11px;line-height:1.75;">${rows
    .map(([k, v, hot]) => `<tr><td style="padding:0 14px 0 0;color:${C.dim};font-family:${F_MONO};font-size:11px;">${esc(k)}</td><td style="font-family:${F_MONO};font-size:11px;color:${hot ? sig : valueColor};">${v}</td></tr>`)
    .join('')}</table>`;

/* stop marker: a small red block, no emoji (renders identically in every client) */
const STOP = `<span style="display:inline-block;width:8px;height:8px;background:${C.bad};border-radius:2px;vertical-align:0;margin-right:7px;"></span>`;
const linkRow = (href: string, label: string, hint: string, col: string, icon = '') =>
  `<tr><td style="padding:4px 0;font-family:${F_MONO};font-size:11px;">${icon}<a href="${href}" style="color:${col};text-decoration:none;">${label} &rarr;</a> <span style="color:${C.dim};">${hint}</span></td></tr>`;

const statusLine = (sig: string, k: string, v: string, id: string, when: string, field: string) =>
  `<div bgcolor="${C.bg}" style="margin:0;padding:0;background-color:${C.bg};font-family:${F_MONO};font-size:10px;letter-spacing:1px;color:${C.dim};">${k} <span style="color:${sig};">${v}</span> &middot; ${esc(id.slice(0, 8))}&hellip; &middot; ${esc(when)}${field ? ' &middot; ' + esc(field) : ''}</div>`;

const channels = () =>
  op('data · channels', 'data', `<table role="presentation" cellpadding="0" cellspacing="0" style="font-family:${F_MONO};font-size:11px;line-height:1.9;">
<tr><td style="padding-right:18px;color:${C.dim};font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;">EMAIL</td><td><a href="mailto:carlton@carlton.dev" style="color:${C.text};text-decoration:none;font-family:${F_MONO};font-size:11px;">carlton@carlton.dev &rarr;</a></td></tr>
<tr><td style="padding-right:18px;color:${C.dim};font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;">LINKEDIN</td><td><a href="https://linkedin.com/in/carltonl" style="color:${C.text};text-decoration:none;font-family:${F_MONO};font-size:11px;">linkedin.com/in/carltonl &rarr;</a></td></tr>
<tr><td style="padding-right:18px;color:${C.dim};font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;">WORK</td><td><a href="https://carlton.dev/projects/" style="color:${C.text};text-decoration:none;font-family:${F_MONO};font-size:11px;">carlton.dev/projects/ &rarr;</a></td></tr></table>`);

/** The visitor's field as a VIEW operator: one 600x120 frame (cid:hero) framed with
 *  op chrome and the settings as its footer line. A plain <img>, so it renders in
 *  every client that shows images (Outlook included); blocked images leave a
 *  same-height dark box so nothing shifts. */
export const HERO_H = 120;
const SIDE = 22, GAP = 26;
function viewOp(field: string, has: boolean) {
  const [tb, tf] = TYP.view;
  const art = has
    ? `<img src="cid:hero" width="600" height="${HERO_H}" alt="" border="0" style="display:block;width:100%;height:auto;border:0;outline:0;background:${C.bg};background-color:${C.bg};color:${C.bg};" />`
    : `<div style="height:${HERO_H}px;line-height:${HERO_H}px;font-size:0;">&nbsp;</div>`;
  return `
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pm-op" bgcolor="${C.el}" style="border-collapse:separate;background:${C.el};background-color:${C.el};border:1px solid ${C.border};border-radius:7px;margin:0;">
  <tr><td bgcolor="${C.el}" style="padding:6px 10px;background-color:${C.el};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;color:${C.muted};">view · their_field</td>
      <td align="right" style="font-family:${F_MONO};font-size:9px;letter-spacing:1.5px;"><span style="display:inline-block;padding:1px 6px;border-radius:3px;background:${tb};color:${tf};font-weight:700;">VIEW</span></td>
    </tr></table>
  </td></tr>
  ${rule()}
  <tr><td bgcolor="${C.bg}" style="padding:0;font-size:0;line-height:0;background-color:${C.bg};">${art}</td></tr>
  ${rule()}
  <tr><td bgcolor="${C.el}" style="padding:6px 10px;font-family:${F_MONO};font-size:10px;letter-spacing:1px;color:${C.dim};background-color:${C.el};">${esc(field || 'default field')} &middot; the settings they left the site on</td></tr>
</table>`;
}
const stack = (blocks: string[]) =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${C.bg}" style="background-color:${C.bg};">${blocks
    .map((b, i) => (i ? `<tr><td bgcolor="${C.bg}" height="${GAP}" style="height:${GAP}px;line-height:${GAP}px;font-size:0;padding:0;background-color:${C.bg};">&nbsp;</td></tr>` : '') + `<tr><td bgcolor="${C.bg}" style="padding:0;background-color:${C.bg};">${b}</td></tr>`)
    .join('')}</table>`;

function shell(o: { preheader: string; sig: string; blocks: string[]; footer: string }) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width">
<meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark">
<title>carlton.dev</title>
<style>
  :root { color-scheme: dark; supported-color-schemes: dark; }
  @media (prefers-color-scheme: dark) {
    .pm-ground, .pm-ground td.pm-g { background-color: ${C.bg} !important; }
    .pm-op { background-color: ${C.el} !important; border-color: ${C.border} !important; }
    .pm-text, .pm-text p, .pm-text div { color: ${C.text} !important; }
    .pm-text p.pm-muted, .pm-muted { color: ${C.muted} !important; }
  }
  /* Outlook.com dark mode: the new engine ignores the old data-ogsb background hooks and
     recolours every cell to its own grey; we keep the layout uniform so it greys evenly. */
  [data-ogsc] .pm-text, [data-ogsc] .pm-text p, [data-ogsc] .pm-text div { color: ${C.text} !important; }
  [data-ogsc] .pm-text p.pm-muted, [data-ogsc] .pm-muted { color: ${C.muted} !important; }
</style>
</head>
<body class="pm-ground" bgcolor="${C.bg}" style="margin:0;padding:0;background:${C.bg};background-color:${C.bg};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${esc(o.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" class="pm-ground" bgcolor="${C.bg}" style="background:${C.bg};background-color:${C.bg};">
<tr><td align="center" class="pm-g" bgcolor="${C.bg}" style="padding:18px 8px;background-color:${C.bg};">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" class="pm-ground" bgcolor="${C.bg}" style="width:600px;max-width:600px;border:1px solid ${C.border};border-radius:9px;overflow:hidden;background:${C.bg};background-color:${C.bg};">
  <tr><td class="pm-g" bgcolor="${C.bg}" style="padding:9px 14px;background:${C.bg};background-color:${C.bg};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${F_SANS};font-size:13px;font-weight:700;letter-spacing:1px;color:${C.text};">CARLTON.DEV <span style="display:inline-block;margin-left:8px;padding:2px 7px;border:1px solid ${C.border};border-radius:3px;font-family:${F_MONO};font-size:10px;font-weight:400;letter-spacing:1px;color:${C.muted};">/contact</span></td>
      <td align="right" style="font-family:${F_MONO};font-size:10px;letter-spacing:1.5px;color:${o.sig};">&#9679; COOKED</td>
    </tr></table>
  </td></tr>
  ${rule()}
  <tr><td class="pm-g" bgcolor="${C.bg}" style="padding:${GAP}px ${SIDE}px;background-color:${C.bg};">${stack(o.blocks)}</td></tr>
  ${rule()}
  <tr><td class="pm-g" bgcolor="${C.bg}" style="padding:10px 14px;background:${C.bg};background-color:${C.bg};">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
      <td style="font-family:${F_MONO};font-size:10px;letter-spacing:1px;color:${C.dim};">${o.footer}</td>
      <td align="right" style="font-family:${F_MONO};font-size:10px;letter-spacing:1px;"><a href="https://carlton.dev" style="color:${o.sig};text-decoration:none;">carlton.dev &rarr;</a></td>
    </tr></table>
  </td></tr>
</table>
</td></tr></table>
</body></html>`;
}

const viaResend = `sent via <a href="https://resend.com" style="color:${C.dim};text-decoration:underline;">resend</a> &middot; eu-west-1 &middot; no tracking`;

export type Ctx = { name: string; email: string; message: string; id: string; when: string; field: string; sig: string; bg: boolean; unsubUrl: string; blockUrl: string };

/** What the receipt may use. The address it goes to is unproven: anyone can type a stranger's.
 *  Bots put a link in the name field so that "Hi <name>" delivered it from this domain, so the
 *  receipt gets no name, message, field label or image. Don't add one here. */
export type Receipt = Pick<Ctx, 'id' | 'when' | 'sig' | 'unsubUrl'>;

/** Receipt → the visitor. Note first, options list, channels, receipt strip. */
export function receiptHtml(c: Receipt) {
  const note = `<p style="margin:0 0 12px;font-size:17px;line-height:1.5;">Hi,</p>
<p style="margin:0 0 12px;font-size:15px;">Your message reached me on carlton.dev. I read everything and reply to most things within a couple of days. If it&rsquo;s time-sensitive, reply to this email and it lands in the same inbox.</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:12px;">
${linkRow('mailto:carlton@carlton.dev?subject=' + encodeURIComponent('Re: my message on carlton.dev'), 'Reply to add to your message', 'same thread, same inbox', c.sig)}
${linkRow('https://carlton.dev/carlton.vcf', 'Save my contact', 'vCard', c.sig)}
${linkRow(c.unsubUrl, 'This wasn&rsquo;t me', 'stops any further email to this address', C.bad, STOP)}
</table>`;
  const blocks = [op('txt · from_carlton', 'txt', note), channels(), statusLine(c.sig, 'receipt', '&#10003; received', c.id, c.when, '')];
  return shell({ preheader: 'Your message reached Carlton. Receipt inside.', sig: c.sig, blocks, footer: viaResend });
}

export function receiptText(c: Receipt) {
  return `Hi,\n\nYour message reached me on carlton.dev. I read everything and reply to most things within a couple of days. If it's time-sensitive, reply to this email and it lands in the same inbox.\n\nReply to add to your message: carlton@carlton.dev\nSave my contact: https://carlton.dev/carlton.vcf\nThis wasn't me (stops any further email to this address): ${c.unsubUrl}\n\nEmail    carlton@carlton.dev\nLinkedIn https://linkedin.com/in/carltonl\nWork     https://carlton.dev/projects/\n\nreceipt ${c.id.slice(0, 8)}… · ${c.when}\nsent via resend · carlton.dev`;
}

/** Notification → Carlton. Message first, options list, greyed form details, relay strip. */
export function notifyHtml(c: Ctx & { ackId?: string; ackState: string; resendUrl: string }) {
  const msg = `<p style="margin:0 0 10px;font-size:15px;"><strong>${esc(c.name)}</strong> <span style="color:${C.muted};font-family:${F_MONO};font-size:11px;">&lt;${esc(c.email)}&gt;</span></p>
<div style="border-left:3px solid ${c.sig};padding:2px 0 2px 12px;white-space:pre-wrap;font-size:15px;line-height:1.6;">${esc(c.message)}</div>
<p class="pm-muted" style="margin:10px 0 0;color:${C.muted};font-size:12px;">Reply to this email to answer them (reply-to is set).</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="margin-top:8px;">
${linkRow(c.resendUrl, 'Open in Resend', 'events, headers, receipt status', C.muted)}
${linkRow(c.blockUrl, 'Block this sender', 'they can&rsquo;t use the form again; undo in Resend &rarr; Suppressions', C.bad, STOP)}
</table>`;
  const blocks = [
    op('txt · message', 'txt', msg),
    viewOp(c.field, c.bg),
    op('input · send_message', 'txt', readout([['name', esc(c.name)], ['email', esc(c.email)], ['reply_to', 'set &rarr; them']], c.sig, C.muted)),
    statusLine(c.sig, 'relay', `&#10003; sent &middot; receipt ${esc(c.ackState)}`, c.id, c.when, ''),
  ];
  return shell({ preheader: `${c.name} wrote via carlton.dev`, sig: c.sig, blocks, footer: 'reply to answer them directly' });
}

export function notifyText(c: Ctx & { ackState: string }) {
  return `From: ${c.name} <${c.email}>\n\n${c.message}\n\n---\nreply_to set to them · receipt ${c.ackState}${c.field ? ' · field ' + c.field : ''}\nBlock this sender: ${c.blockUrl}`;
}
