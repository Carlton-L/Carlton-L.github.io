// The contact endpoint (mail/api/contact.ts), run with a stand-in for Resend that records every
// send. The case that matters: whatever the request says, one email goes out, and only to the owner.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
Object.assign(process.env, {
  RESEND_API_KEY: 're_test', CONTACT_TO: 'owner@example.com', CONTACT_FROM: 'Site <contact@example.com>',
  ALLOWED_ORIGINS: 'https://carlton.dev', TURNSTILE_SECRET_KEY: 'ts_test',
});

const FAKE = `export class Resend {
  emails = { send: async (m) => { globalThis.__sent.push(m); if (globalThis.__refuse) return { error: { name: 'validation_error', message: 'bad ' + m.replyTo } }; return { data: { id: 'id-' + globalThis.__sent.length } }; } };
}`;
const out = await build({
  stdin: { contents: "export { default as handler } from './mail/api/contact.ts'; export { hasLink } from './mail/lib/validate.ts'; export { default as unsubscribe } from './mail/api/unsubscribe.ts';", resolveDir: ROOT },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
  plugins: [{ name: 'fake-resend', setup(b) {
    b.onResolve({ filter: /^resend$/ }, () => ({ path: 'resend', namespace: 'fake' }));
    b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: FAKE }));
  } }],
});
const { handler, hasLink, unsubscribe } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

// Cloudflare's answer to the token. A test can swap it; null means no answer.
const PASS = { success: true, action: 'contact', hostname: 'carlton.dev' };
let verdict = PASS, asked = [];
globalThis.fetch = async (url, init) => {
  asked.push({ url, body: Object.fromEntries(init.body) });
  if (!verdict) throw new Error('down');
  return { json: async () => verdict };
};

async function post(body, origin = 'https://carlton.dev') {
  globalThis.__sent = [];
  const r = { code: 0, json: null };
  const res = { setHeader() {}, end() {}, status(c) { r.code = c; return res; }, json(j) { r.json = j; return res; } };
  await handler({ method: 'POST', headers: origin ? { origin } : {}, query: {}, body }, res);
  return { ...r, sent: globalThis.__sent };
}
const GOOD = { name: 'Zebedee', email: 'someone@example.org', message: 'Marmalade question about a role', turnstile: 'token-1' };

test('a message sends one email, to the owner, with reply-to set to the visitor', async () => {
  const r = await post(GOOD);
  assert.equal(r.code, 200);
  assert.deepEqual(r.json, { ok: true, id: 'id-1' });
  assert.equal(r.sent.length, 1);
  const [m] = r.sent;
  assert.equal(m.to, 'owner@example.com');
  assert.equal(m.from, 'Site <contact@example.com>');
  assert.equal(m.replyTo, GOOD.email);
  assert.equal(m.subject, 'carlton.dev: Zebedee');
});

test('nothing in the request can add or change a recipient or the sender', async () => {
  const r = await post({ ...GOOD, to: 'x@evil.example', from: 'x@evil.example', cc: 'x@evil.example', bcc: ['x@evil.example'], replyTo: 'x@evil.example', headers: { Bcc: 'x@evil.example' }, name: 'Zeb\r\nBcc: x@evil.example' });
  assert.equal(r.sent.length, 1);
  const [m] = r.sent;
  assert.deepEqual([m.to, m.from, m.replyTo, m.cc, m.bcc], ['owner@example.com', 'Site <contact@example.com>', GOOD.email, undefined, undefined]);
  assert.deepEqual(Object.keys(m.headers), ['X-Entity-Ref-ID']);
  assert.ok(!/[\r\n]/.test(m.subject));
});

test('reply-to takes one plain address', async () => {
  for (const email of ['x,y@b.co', 'a@b.co,c@d.co', '<a@b.co>', 'a@b.co>', '"q"@b.co', 'a;b@c.co', 'a@b', 'a@b..co', 'a b@c.co', 'a@b.co\nBcc: x@y.co']) {
    const r = await post({ ...GOOD, email });
    assert.equal(r.code, 400, email);
    assert.equal(r.json.field, 'email');
    assert.equal(r.sent.length, 0);
  }
  for (const email of ['first.last+jobs@mail.example.co.uk', "o'neil@example.org", 'josé@exämple.de']) assert.equal((await post({ ...GOOD, email })).code, 200, email);
});

test('what the visitor typed is text in the email, and no link in it acts on anything', async () => {
  const r = await post({ ...GOOD, name: '<b>Zeb</b>', message: '<img src=x onerror=alert(1)> hello', field: 'GRN <script>' });
  const { html } = r.sent[0];
  assert.ok(!/<b>Zeb|<img src=x|<script/.test(html));
  assert.match(html, /&lt;img src=x/);
  const links = [...html.matchAll(/href="([^"]+)"/g)].map((l) => l[1]);
  assert.deepEqual([...new Set(links)].sort(), ['https://carlton.dev', 'https://resend.com/emails']);
});

test('only a small PNG is attached', async () => {
  assert.equal((await post({ ...GOOD, bg: 'iVBORw0KGgoAAAA' })).sent[0].attachments.length, 1);
  for (const bg of ['PHN2Zz4=', 'iVBORw0KGgo"><b', 'iVBORw0KGgo' + 'A'.repeat(61 * 1024), { a: 1 }]) assert.equal((await post({ ...GOOD, bg })).sent[0].attachments, undefined);
});

test('the wrong types, or no body, are refused', async () => {
  for (const b of [null, 'not json', [], { ...GOOD, name: { a: 1 } }, { ...GOOD, email: ['a@b.co'] }, { ...GOOD, message: 42 }]) {
    const r = await post(b);
    assert.equal(r.code, 400);
    assert.equal(r.sent.length, 0);
  }
});

test('the trap field answers 200 with no id, and sends nothing', async () => {
  const r = await post({ ...GOOD, website: 'x' });
  assert.deepEqual([r.code, r.json, r.sent.length], [200, { ok: true }, 0]);
});

test('no name, address, message or token reaches the logs', async (t) => {
  t.after(() => { verdict = PASS; globalThis.__refuse = false; });
  const lines = [];
  for (const k of ['log', 'warn', 'error']) t.mock.method(console, k, (...a) => lines.push(JSON.stringify(a)));
  await post(GOOD);
  await post({ ...GOOD, website: 'x' });
  globalThis.__refuse = true;
  assert.equal((await post(GOOD)).code, 502);
  verdict = { success: false, 'error-codes': ['invalid-input-response'] };
  await post(GOOD);
  assert.ok(lines.length >= 3);
  for (const w of [GOOD.name, GOOD.email, GOOD.message, GOOD.turnstile]) assert.ok(!lines.join().includes(w), w);
});

test('the links in old receipts open a page and change nothing', () => {
  for (const [method, code] of [['GET', 200], ['POST', 200], ['PUT', 405]]) {
    const r = { code: 0, body: '' };
    const res = { setHeader() {}, end() { return res; }, status(c) { r.code = c; return res; }, send(b) { r.body = b; return res; } };
    unsubscribe({ method, headers: {}, query: { t: '<script>' } }, res);
    assert.equal(r.code, code);
    if (method === 'GET') { assert.match(r.body, /no longer sends automatic emails/); assert.ok(!/<form|<script/.test(r.body)); }
  }
});

test('a link in the name is refused and nothing is sent', async () => {
  for (const name of ['https://share.google/1Yx6C06hpDxrbFsrx', 'www.example.net', 'Win at evil.ru', 'bit.ly/abc']) {
    const r = await post({ ...GOOD, name });
    assert.equal(r.code, 400, name);
    assert.equal(r.json.field, 'name');
    assert.equal(r.sent.length, 0);
  }
  for (const name of ['J.R. Smith', "Seán O'Neill-García", 'Dr. St.John', '山田 太郎', 'Carlton L.']) assert.equal((await post({ ...GOOD, name })).code, 200, name);
});

test('a link in the message reaches the inbox, labelled', async () => {
  const r = await post({ ...GOOD, message: 'The role is at https://example.com/jobs' });
  assert.equal(r.code, 200);
  assert.equal(r.sent.length, 1);
  assert.equal(r.sent[0].to, 'owner@example.com');
  assert.equal(r.sent[0].subject, '[link] carlton.dev: Zebedee');
  assert.match(r.sent[0].text, /example\.com\/jobs/);
});

test('an email address or a file name in a message is not a link', () => {
  for (const s of ['Reach me at jane@acme.com', 'We use Node.js and Next.js', 'See README.md. Thanks.']) assert.ok(!hasLink(s), s);
  for (const s of ['acme.com', 'medium.com/@me', 'https://user@evil.example']) assert.ok(hasLink(s), s);
});

test('a request from another origin, or with none, is refused', async () => {
  for (const o of ['https://evil.example', '']) {
    const r = await post(GOOD, o);
    assert.equal(r.code, 403);
    assert.equal(r.sent.length, 0);
  }
});

test('the token is checked with Cloudflare before anything is sent', async () => {
  asked = [];
  assert.equal((await post(GOOD)).code, 200);
  assert.deepEqual(asked, [{ url: 'https://challenges.cloudflare.com/turnstile/v0/siteverify', body: { secret: 'ts_test', response: 'token-1' } }]);
});

test('a missing, refused or borrowed token sends nothing', async (t) => {
  t.after(() => { verdict = PASS; });
  for (const turnstile of [undefined, '', 42, 'x'.repeat(2049)]) {
    const r = await post({ ...GOOD, turnstile });
    assert.equal(r.code, 403);
    assert.equal(r.sent.length, 0);
  }
  for (const v of [{ success: false, 'error-codes': ['timeout-or-duplicate'] }, { ...PASS, action: 'login' }, { ...PASS, hostname: 'localhost' }]) {
    verdict = v;
    const r = await post(GOOD);
    assert.equal(r.code, 403, JSON.stringify(v));
    assert.equal(r.sent.length, 0);
  }
});

test('when the check itself is broken the visitor is told to email', async (t) => {
  t.after(() => { verdict = PASS; });
  for (const v of [null, { success: false, 'error-codes': ['invalid-input-secret'] }]) {
    verdict = v;
    const r = await post(GOOD);
    assert.equal(r.code, 503);
    assert.match(r.json.error, /Email me directly/);
    assert.equal(r.sent.length, 0);
  }
});
