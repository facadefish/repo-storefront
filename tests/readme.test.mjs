import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const ZH = read('README.md');
const EN = read('README.en.md');

function ids(md) {
  return [...md.matchAll(/<a id="([^"]+)"><\/a>/g)].map((m) => m[1]).sort();
}

test('zh and en README expose the same anchor ids', () => {
  const zh = ids(ZH);
  const en = ids(EN);
  assert.ok(zh.length >= 10, `expected at least 10 anchors, got ${zh.length}`);
  assert.deepEqual(zh, en);
});

test('every internal anchor link points at an existing id', () => {
  for (const [name, md] of [['README.md', ZH], ['README.en.md', EN]]) {
    const declared = new Set(ids(md));
    const links = [...md.matchAll(/\]\(#([a-z0-9-]+)\)/g)].map((m) => m[1]);
    const missing = links.filter((id) => !declared.has(id));
    assert.deepEqual(missing, [], `${name} has dangling anchors: ${missing.join(', ')}`);
  }
});

test('every referenced local file exists', () => {
  for (const [name, md] of [['README.md', ZH], ['README.en.md', EN]]) {
    const refs = [...md.matchAll(/(?:src|href)="(?!https?:|#)([^"]+)"/g)]
      .map((m) => m[1])
      .concat([...md.matchAll(/\]\((?!https?:|#)([^)]+)\)/g)].map((m) => m[1]));
    const missing = [...new Set(refs)]
      .map((r) => r.split('#')[0])
      .filter((r) => r && !fs.existsSync(path.join(root, r)));
    assert.deepEqual(missing, [], `${name} references missing files: ${missing.join(', ')}`);
  }
});

test('no machine-local absolute paths leak into the docs', () => {
  for (const [name, md] of [['README.md', ZH], ['README.en.md', EN]]) {
    assert.ok(!/[A-Za-z]:\\\\?Users|\\\/(home|Users)\/[a-z0-9._-]+\\\//i.test(md), `${name} leaks a local path`);
  }
});

test('both READMEs carry the first-screen contract', () => {
  for (const [name, md] of [['README.md', ZH], ['README.en.md', EN]]) {
    assert.match(md, /docs\/images\/hero\.png/, `${name} misses the hero image`);
    assert.match(md, /<a id="quickstart"><\/a>/, `${name} misses the quickstart anchor`);
    assert.match(md, /(npx repo-storefront|node bin\/storefront\.mjs)/, `${name} misses the install command`);
  }
});

test('README 写的测试数量与实际用例数一致', () => {
  const files = fs.readdirSync(path.join(root, 'tests')).filter((f) => f.endsWith('.test.mjs'));
  const actual = files.reduce(
    (n, f) => n + (fs.readFileSync(path.join(root, 'tests', f), 'utf8').match(/^test\(/gm) || []).length,
    0
  );
  const counts = [...ZH.matchAll(/(\d+)\s*(?:个测试|个用例)/g), ...EN.matchAll(/(\d+)\s+tests\b/g)].map((m) =>
    Number(m[1])
  );
  assert.ok(counts.length >= 3, `expected >=3 stated counts, got ${counts.join(', ')}`);
  for (const n of counts) assert.equal(n, actual, `README 写 ${n}，实际 ${actual}`);
});
