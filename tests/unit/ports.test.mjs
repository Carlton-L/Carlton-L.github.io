// Ported demos: the product files in each vendor/ folder are the ones the last sync copied.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const DEMOS = fileURLToPath(new URL('../../src/components/react/demos/', import.meta.url));
const walk = (dir) => readdirSync(dir, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(join(dir, e.name)) : [join(dir, e.name)]);
const hash = (file) => createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 12);

const ports = readdirSync(DEMOS, { withFileTypes: true })
  .filter((e) => e.isDirectory() && existsSync(join(DEMOS, e.name, 'vendor.lock.json')))
  .map((e) => e.name);

for (const name of ports) {
  test(`${name}: vendor/ matches vendor.lock.json, file for file`, () => {
    const root = join(DEMOS, name);
    const lock = JSON.parse(readFileSync(join(root, 'vendor.lock.json'), 'utf8')).files;
    const onDisk = walk(join(root, 'vendor')).map((f) => f.slice(join(root, 'vendor').length + 1)).sort();
    assert.deepEqual(onDisk, Object.keys(lock).sort(), 'the same files');
    const edited = onDisk.filter((f) => hash(join(root, 'vendor', f)) !== lock[f]);
    assert.deepEqual(edited, [], 'edited after the sync');
  });

  test(`${name}: every seam in port.json has its shim`, () => {
    const root = join(DEMOS, name);
    const { seams } = JSON.parse(readFileSync(join(root, 'port.json'), 'utf8'));
    for (const [from, to] of Object.entries(seams)) assert.ok(existsSync(join(root, to)), `${from} -> ${to}`);
  });
}

test('only the Futurescaper demo document loads Chakra, Emotion and lucide', () => {
  const src = fileURLToPath(new URL('../../src/', import.meta.url));
  const users = walk(src)
    .filter((f) => /\.(astro|jsx?|tsx?|mjs)$/.test(f))
    .filter((f) => /from ['"](@chakra-ui\/|@emotion\/|lucide-react)/.test(readFileSync(f, 'utf8')))
    .map((f) => f.slice(src.length));
  const outside = users.filter((f) => !f.startsWith('components/react/demos/futurescaper/'));
  assert.deepEqual(outside, []);
});
