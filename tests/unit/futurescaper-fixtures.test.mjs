// The Futurescaper demo's recorded run: the build and the cards Balance adds to it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const load = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../src/data/demos/${name}`, import.meta.url)), 'utf8'));
const build = load('futurescaper-agents-build.json');
const balance = load('futurescaper-agents-balance.json');

const DIMENSIONS = ['social', 'technological', 'economic', 'environmental', 'political', 'legal', 'ethical'];
const stamp = (id) => Number(id.match(/-(\d{10,})-/)?.[1] ?? NaN);
const byId = new Map(build.consequences.map((c) => [c.id, c]));

function checkCards(cards, known) {
  for (const c of cards) {
    assert.ok(typeof c.id === 'string' && c.id, 'id');
    assert.ok(typeof c.text === 'string' && c.text.trim(), `${c.id} text`);
    assert.ok(DIMENSIONS.includes(c.category), `${c.id} category ${c.category}`);
    assert.ok(['positive', 'negative', 'neutral'].includes(c.sentiment), `${c.id} sentiment`);
    assert.ok(['critical', 'high', 'medium', 'low'].includes(c.importance), `${c.id} importance`);
    assert.ok(Number.isInteger(c.order) && c.order >= 1 && c.order <= 5, `${c.id} order`);
    assert.ok(Array.isArray(c.parentIds) && c.parentIds.length > 0, `${c.id} parents`);
    for (const p of c.parentIds) assert.ok(p === 'seed' || known.has(p), `${c.id} parent ${p} is not in the map`);
  }
}

test('both fixtures say what they are', () => {
  for (const f of [build, balance]) {
    assert.equal(f._meta.recorded, true);
    assert.equal(f._meta.sanitized, true);
  }
});

test('the build: unique ids, known parents, one order below its parent', () => {
  assert.equal(build.consequences.length, 37);
  assert.equal(byId.size, build.consequences.length, 'ids are unique');
  checkCards(build.consequences, byId);
  for (const c of build.consequences) {
    const parentOrder = c.parentIds[0] === 'seed' ? 0 : byId.get(c.parentIds[0]).order;
    assert.equal(c.order, parentOrder + 1, `${c.id} order`);
  }
});

test('the build: every card is in one batch, and a batch is one call', () => {
  const seen = build.batches.flatMap((b) => b.ids);
  assert.deepEqual([...seen].sort(), [...byId.keys()].sort());
  for (const b of build.batches) {
    for (const id of b.ids) {
      assert.equal(byId.get(id).parentIds[0], b.parent, `${id} parent`);
      assert.equal(byId.get(id).order, b.order, `${id} order`);
      assert.equal(byId.get(id).nodeType === 'action', b.kind === 'ideas', `${id} kind`);
    }
    if (b.kind !== 'ideas') assert.equal(new Set(b.ids.map(stamp)).size, 1, `batch from ${b.parent} shares one timestamp`);
  }
});

test('the build replays in the order it was made: by level, by timestamp, actions last', () => {
  const calls = build.batches.filter((b) => b.kind !== 'ideas');
  assert.equal(calls[0].t, 0);
  for (let i = 1; i < calls.length; i++) {
    assert.ok(calls[i].order >= calls[i - 1].order, 'levels in order');
    assert.ok(calls[i].t >= calls[i - 1].t, 'timestamps in order');
    assert.equal(calls[i].t, stamp(calls[i].ids[0]) - stamp(calls[0].ids[0]), 't matches the id');
  }
  const firstAction = build.batches.findIndex((b) => b.kind === 'ideas');
  assert.ok(build.batches.slice(firstAction).every((b) => b.kind === 'ideas'), 'actions come last');
  assert.equal(new Set(build.consequences.filter((c) => c.nodeType === 'action').map((c) => c.title)).size, 3, 'no action title twice');
});

test('Balance: three cards for each recorded dimension, on parents from the build', () => {
  const ids = new Set(balance.consequences.map((c) => c.id));
  assert.equal(ids.size, balance.consequences.length, 'ids are unique');
  for (const id of ids) assert.ok(!byId.has(id), `${id} is already in the build`);
  checkCards(balance.consequences, byId);
  const count = {};
  for (const c of balance.consequences) count[c.category] = (count[c.category] ?? 0) + 1;
  assert.deepEqual(count, { technological: 3, environmental: 3, ethical: 3 });
  for (const b of balance.batches) {
    for (const id of b.ids) assert.equal(balance.consequences.find((c) => c.id === id).category, b.dimension);
  }
  assert.deepEqual(balance.batches.flatMap((b) => b.ids).sort(), [...ids].sort());
});

test('the thin dimensions on the build are the ones the fixture names', () => {
  // The product's rule (utils/balanceCoverage.ts): under 60% of an even share across the seven.
  const total = build.consequences.length;
  const thin = DIMENSIONS.filter((d) => build.consequences.filter((c) => c.category === d).length < (total / 7) * 0.6);
  assert.deepEqual(thin, balance._meta.thin);
});

test('sources: real titles, no redirect links, nothing internal', () => {
  const text = JSON.stringify([build, balance]);
  assert.ok(!/news\.google\.com/.test(text), 'a Google News redirect link is left');
  assert.ok(!/job_[0-9a-f]{8}/.test(text), 'a job id is left');
  const notes = [...build.consequences, ...balance.consequences].flatMap((c) => c.notes ?? []);
  assert.ok(notes.length > 0);
  for (const n of notes) {
    assert.ok(n.title.trim(), 'title');
    if (n.url) assert.match(n.url, /^https:\/\//);
  }
});
