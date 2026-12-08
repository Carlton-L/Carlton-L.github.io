// The Futurescaper demo's in-page backend: each call the product's build makes gets the cards the
// real backend sent for that call when the run was recorded.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { makeRecording } from '../../src/components/react/demos/futurescaper/runtime/recording-core.js';

const load = (name) => JSON.parse(readFileSync(fileURLToPath(new URL(`../../src/data/demos/${name}`, import.meta.url)), 'utf8'));
const build = load('futurescaper-agents-build.json');
const balance = load('futurescaper-agents-balance.json');
const rec = makeRecording(build, balance);
const ids = (cards) => cards.map((c) => c.id);

test('each recorded batch is the answer to its own call', () => {
  for (const b of build.batches) {
    const got = b.kind === 'generate' ? rec.firstOrder(b.ids.length).consequences
      : b.kind === 'expand' ? rec.childrenOf(b.parent, b.ids.length).consequences
      : rec.actionsFor(b.parent, b.ids.length).ideas;
    assert.deepEqual(ids(got), b.ids, `${b.kind} from ${b.parent}`);
  }
});

test('the calls of one build deliver every card once', () => {
  const seen = build.batches.flatMap((b) => (b.kind === 'generate' ? ids(rec.firstOrder().consequences)
    : b.kind === 'expand' ? ids(rec.childrenOf(b.parent, 99).consequences)
    : ids(rec.actionsFor(b.parent, 99).ideas)));
  assert.deepEqual([...seen].sort(), ids(build.consequences).sort());
});

test('a call never gets more cards than it asked for', () => {
  const parent = build.batches.find((b) => b.kind === 'expand' && b.ids.length > 2).parent;
  assert.equal(rec.childrenOf(parent, 2).consequences.length, 2);
  assert.equal(rec.firstOrder(3).consequences.length, 3);
});

test('a card with no recorded action gets none, and build children never include actions', () => {
  assert.deepEqual(rec.actionsFor('c1-not-a-card', 1).ideas, []);
  for (const b of build.batches.filter((x) => x.kind === 'expand')) {
    assert.ok(rec.childrenOf(b.parent, 99).consequences.every((c) => c.nodeType !== 'action'));
  }
});

test('Balance on the thin dimensions adds the six recorded cards', () => {
  const added = [];
  for (const dimension of balance._meta.thin) {
    for (const b of balance.batches.filter((x) => x.dimension === dimension)) {
      const got = rec.balanceFor(b.parent, dimension, b.ids.length).consequences;
      assert.deepEqual(ids(got), b.ids);
      assert.ok(got.every((c) => c.category === dimension));
      added.push(...got);
    }
  }
  assert.equal(added.length, 6);
});

test('Balance on a dimension the recording did not balance adds nothing', () => {
  const parent = balance.batches[0].parent;
  assert.deepEqual(rec.balanceFor(parent, 'social', 3).consequences, []);
});

test('with less motion the map is the whole recorded build', () => {
  assert.equal(rec.finished.consequences.length, build.consequences.length);
  assert.deepEqual(rec.scenario.input, build.input);
});
