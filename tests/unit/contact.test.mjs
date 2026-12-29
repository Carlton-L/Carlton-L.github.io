// The contact endpoint (mail/api/contact.ts), run with a stand-in for Resend that records every
// send. The case that matters: an address nobody has proven is theirs never gets the visitor's words.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '../..');
Object.assign(process.env, {
  RESEND_API_KEY: 're_test', CONTACT_TO: 'owner@example.com', CONTACT_FROM: 'Site <contact@example.com>',
  UNSUB_SECRET: 'test', ALLOWED_ORIGINS: 'https://carlton.dev', AUTOREPLY_ENABLED: '1', TURNSTILE_SECRET_KEY: 'ts_test',
});

const FAKE = `export class Resend {
  suppressions = { get: async () => ({ data: null }) };
  emails = { send: async (m) => { globalThis.__sent.push(m); return { data: { id: 'id-' + globalThis.__sent.length } }; } };
}`;
const out = await build({
  stdin: { contents: "export { default as handler } from './mail/api/contact.ts'; export { hasLink } from './mail/lib/validate.ts';", resolveDir: ROOT },
  bundle: true, write: false, format: 'esm', platform: 'node', logLevel: 'silent',
  plugins: [{ name: 'fake-resend', setup(b) {
    b.onResolve({ filter: /^resend$/ }, () => ({ path: 'resend', namespace: 'fake' }));
    b.onLoad({ filter: /.*/, namespace: 'fake' }, () => ({ contents: FAKE }));
  } }],
});
const { handler, hasLink } = await import('data:text/javascript;base64,' + Buffer.from(out.outputFiles[0].text).toString('base64'));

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

test('a plain message sends a notification and a receipt', async () => {
  const r = await post(GOOD);
  assert.equal(r.code, 200);
  assert.deepEqual(r.sent.map((m) => m.to), ['owner@example.com', GOOD.email]);
  assert.equal(r.json.ack, 'id-2');
  assert.equal(r.sent[0].subject, 'carlton.dev: Zebedee');
});

test('the receipt carries nothing the visitor sent', async () => {
  const bg = 'iVBORw0KGgoAAAA';
  const r = await post({ ...GOOD, bg, field: 'GRN visit evil.example' });
  const [notify, receipt] = r.sent;
  assert.equal(notify.attachments.length, 1);
  assert.equal(receipt.attachments, undefined);
  for (const w of ['Zebedee', 'Marmalade', 'evil.example', bg, 'cid:']) assert.ok(!JSON.stringify(receipt).includes(w), w);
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

test('a link in the message reaches the inbox, labelled, with no receipt', async () => {
  const r = await post({ ...GOOD, message: 'The role is at https://example.com/jobs' });
  assert.equal(r.code, 200);
  assert.equal(r.sent.length, 1);
  assert.equal(r.sent[0].to, 'owner@example.com');
  assert.equal(r.sent[0].subject, '[link] carlton.dev: Zebedee');
  assert.match(r.sent[0].text, /example\.com\/jobs/);
  assert.equal(r.json.ack, undefined);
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
