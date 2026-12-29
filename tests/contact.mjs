// Contact form test. Run with `npm test` (builds first), or `node tests/contact.mjs` against an
// existing dist/. It drives the built page with Turnstile and the mail API faked, so nothing is
// ever sent. The server's own rules are in tests/unit/contact.test.mjs.
//
//   BROWSERS=chromium,firefox,webkit npm test     (default: chromium)

import { chromium, firefox, webkit } from 'playwright';
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIST = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'dist');
if (!fs.existsSync(path.join(DIST, 'contact/index.html'))) {
  console.error('No dist/ found. Run `npm run build` first.');
  process.exit(1);
}
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.json': 'application/json', '.png': 'image/png', '.woff2': 'font/woff2' };
const server = http.createServer((req, res) => {
  let file = path.join(DIST, decodeURIComponent(req.url.split('?')[0]));
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, 'index.html');
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end(); }
  res.writeHead(200, { 'content-type': MIME[path.extname(file)] || 'application/octet-stream' });
  res.end(fs.readFileSync(file));
}).listen(0);
const ORIGIN = `http://localhost:${server.address().port}`;

const WHO = { name: 'Zebedee Quux', email: 'zebedee@example.org', message: 'Hello, I would like to talk about a role.' };
const TURNSTILE = `window.turnstile = {
  render(el, o) { this.o = o; return 'w'; }, reset() {},
  execute() { setTimeout(() => window.__check === 'fail' ? this.o['error-callback']('300030') : this.o.callback('token'), 20); },
};`;
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': 'Content-Type' };
const OK = { status: 200, json: { ok: true, id: '0123456789abcdef' } };

let failed = 0;
const check = (name, ok, detail = '') => { if (!ok) failed++; console.log(`${ok ? '  ok  ' : ' FAIL '} ${name}${ok || !detail ? '' : `  (${detail})`}`); };

for (const engine of (process.env.BROWSERS || 'chromium').split(',')) {
  const browser = await { chromium, firefox, webkit }[engine.trim()].launch();

  // One page with everything outside the site faked. `api.reply` is the next answer, or null for no network.
  const open = async (width, reducedMotion = 'no-preference') => {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion });
    const page = await ctx.newPage();
    const api = { reply: OK, got: [], errors: [], hold: null };
    page.on('pageerror', (e) => api.errors.push(e.message));
    await page.route((u) => u.origin !== ORIGIN, async (route) => {
      const url = route.request().url();
      if (url.includes('challenges.cloudflare.com')) return route.fulfill({ contentType: 'text/javascript', body: TURNSTILE });
      if (!url.endsWith('/api/contact')) return route.abort();
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS });
      api.got.push(route.request().postDataJSON());
      if (api.hold) await api.hold;
      if (!api.reply) return route.abort();
      return route.fulfill({ status: api.reply.status, headers: CORS, json: api.reply.json });
    });
    await page.goto(ORIGIN + '/contact/');
    await page.waitForTimeout(1200);
    await page.evaluate(() => { window.__events = []; window.track = (...a) => window.__events.push(a); });
    return { page, api, close: () => ctx.close() };
  };
  const fill = async (page) => { for (const [k, v] of Object.entries(WHO)) await page.fill(`#ctForm [name="${k}"]`, v); };
  const send = (page) => page.click('#ctForm button[type="submit"]');
  const log = (page) => page.textContent('#ctLog');
  const heights = (page) => page.evaluate(() => [document.documentElement.scrollHeight, ...['ctMsg', 'ctRelay'].map((id) => Math.round(document.getElementById(id).getBoundingClientRect().height))].join(' '));
  const lit = (page) => page.evaluate(() => { const c = document.getElementById('ctPrint'); if (!c.width) return 0; const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] + d[i + 1] + d[i + 2] > 60) n++; return n / (d.length / 4); });

  for (const width of [1440, 1280, 768, 375]) {
    const { page, api, close } = await open(width);
    const at = `${engine} ${width}`;
    let release; api.hold = new Promise((r) => { release = r; });
    const before = await heights(page);
    await fill(page);
    await send(page);
    await page.waitForFunction(() => document.getElementById('ctLog').textContent.includes('cooking'));
    await page.waitForTimeout(200);
    check(`${at}: no confirmation until the server answers`, await page.isHidden('#ctDone'));
    release();
    await page.waitForSelector('#ctDone:not([hidden])');
    await page.waitForTimeout(1600);
    check(`${at}: the picture is drawn`, (await lit(page)) > 0.01, String(await lit(page)));
    const inside = await page.evaluate(() => { const b = document.getElementById('ctMsg').getBoundingClientRect(); return ['ctPrint', 'ctSave', 'ctAgain', 'ctMeta'].every((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.height > 8 && r.left >= b.left - 1 && r.right <= b.right + 1 && r.bottom <= b.bottom + 1; }); });
    check(`${at}: everything fits in the card`, inside);
    check(`${at}: no card and no page changes height`, (await heights(page)) === before, `${before} → ${await heights(page)}`);
    const text = (await page.innerText('#ctDone')) + (await log(page));
    check(`${at}: the confirmation shows nothing the visitor typed`, !Object.values(WHO).some((v) => text.includes(v)), text);
    check(`${at}: one request, with the token and the small picture`, api.got.length === 1 && api.got[0].turnstile === 'token' && api.got[0].bg.startsWith('iVBORw0KGgo'));
    check(`${at}: analytics gets message_sent and nothing else`, (await page.evaluate(() => JSON.stringify(window.__events))) === '[["message_sent"]]');
    if (process.env.SHOTS) await page.locator('#ctMsg').screenshot({ path: `${process.env.SHOTS}/${engine}-${width}.png` });
    if (width === 1440) {
      const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#ctSave')]);
      check(`${at}: the picture saves as a PNG`, dl.suggestedFilename() === 'carlton-dev-field.png');
    }
    await page.click('#ctAgain');
    check(`${at}: "send another" gives an empty form back`, (await page.isHidden('#ctDone')) && (await page.inputValue('#ctForm [name="message"]')) === '' && (await heights(page)) === before);
    check(`${at}: no page errors`, api.errors.length === 0, api.errors.join(' | '));
    await close();
  }

  // Every way it can fail: no confirmation, the message is still there, and the reason is counted.
  const { page, api, close } = await open(1280);
  const FAILS = [
    ['the check fails', { check: 'fail' }, 'check'],
    ['the check is refused', { reply: { status: 403, json: { error: 'bot check failed' } } }, 'http 403'],
    ['a field is refused', { reply: { status: 400, json: { error: 'check the address', field: 'email' } } }, 'http 400'],
    ['the server fails', { reply: { status: 502, json: { error: 'send failed' } } }, 'http 502'],
    ['the network fails', { reply: null }, 'network'],
    ['a 200 with no id', { reply: { status: 200, json: { ok: true } } }, 'dropped'],
  ];
  const before = await heights(page);
  for (const [name, f, reason] of FAILS) {
    await fill(page);
    api.reply = f.reply === undefined ? OK : f.reply;
    await page.evaluate((c) => { window.__check = c; window.__events = []; }, f.check);
    await send(page);
    await page.waitForFunction(() => /state\s+(error|blocked)/.test(document.getElementById('ctLog').textContent));
    await page.waitForTimeout(150);
    const kept = (await page.isHidden('#ctDone')) && (await page.inputValue('#ctForm [name="message"]')) === WHO.message;
    check(`${engine}: ${name}: no confirmation, message kept`, kept);
    const ev = await page.evaluate(() => JSON.stringify(window.__events));
    check(`${engine}: ${name}: the relay says what to do`, f.reply?.json.field ? await page.evaluate(() => !!document.querySelector('#ctForm .bad[name="email"]')) : /email/.test((await log(page)).split('\n').slice(1).join()), await log(page));
    check(`${engine}: ${name}: counted as "${reason}"`, ev === JSON.stringify([['message_failed', { reason }]]), ev);
    check(`${engine}: ${name}: heights stay`, (await heights(page)) === before, `${before} → ${await heights(page)}`);
  }
  api.reply = OK; await page.evaluate(() => { window.__check = ''; });
  await send(page); await page.waitForSelector('#ctDone:not([hidden])');
  check(`${engine}: the same message sends after a failure`, true);
  await close();

  const calm = await open(768, 'reduce');
  await fill(calm.page); await send(calm.page); await calm.page.waitForSelector('#ctDone:not([hidden])');
  check(`${engine}: reduced motion shows the finished picture at once`, (await lit(calm.page)) > 0.01);
  check(`${engine}: reduced motion still attaches the picture`, !!calm.api.got[0].bg);
  await calm.close();
  await browser.close();
}
server.close();
console.log(failed ? `\n${failed} failed` : '\nall passed');
process.exit(failed ? 1 : 0);
