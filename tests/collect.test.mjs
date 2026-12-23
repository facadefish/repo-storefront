/**
 * collect.test.mjs — 采集层的回归测试。
 *
 * 为什么只测本地模式：远端模式要打网络，测试会随 GitHub 抖动而红，
 * 那样的测试没人会维护。这里用临时目录复刻真实仓库的「文件命名坑」，
 * 锁住最容易出错的一环——README 到底认哪些文件名。
 *
 * 每个用例都对应一个真实踩过的坑（sindresorhus/awesome 的 readme.md、
 * pytest 的 README.rst、Linux 内核的无扩展名 README），不是凭空造的边界。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { collectLocal, detectLanguage, detectChannel, normalizeLicense } from '../src/collect.mjs';

function withRepo(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'storefront-'));
  try {
    for (const [name, content] of Object.entries(files)) {
      const p = join(dir, name);
      if (name.includes('/')) mkdirSync(join(dir, name.split('/')[0]), { recursive: true });
      writeFileSync(p, content);
    }
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

test('小写 readme.md 也能被认出来', () => {
  withRepo({ 'readme.md': '# Awesome\n\nA curated list.\n' }, (dir) => {
    const facts = collectLocal(dir);
    const all = facts.readme.zh + facts.readme.en;
    assert.match(all, /curated list/, '小写 readme.md 应被读到');
    assert.ok(facts.readme.files.some((f) => f.toLowerCase() === 'readme.md'));
  });
});

test('README.rst 也能被认出来', () => {
  withRepo({ 'README.rst': 'pytest\n======\n\nFramework.\n' }, (dir) => {
    const facts = collectLocal(dir);
    assert.match(facts.readme.zh + facts.readme.en, /Framework/);
  });
});

test('无扩展名的 README 也能被认出来', () => {
  withRepo({ README: 'Linux kernel\n' }, (dir) => {
    const facts = collectLocal(dir);
    assert.match(facts.readme.zh + facts.readme.en, /Linux kernel/);
  });
});

test('显式语言变体优先于主文件的语言猜测', () => {
  // 主文件是英文、中文放在 README.zh-CN.md：这是最常见的双语仓库布局。
  // 如果按「README.md 就是中文」写死，这里会判成单语。
  withRepo(
    {
      'README.md': '# Tool\n\nAn English-first readme.\n',
      'README.zh-CN.md': '# 工具\n\n中文说明文档。\n',
    },
    (dir) => {
      const facts = collectLocal(dir);
      assert.match(facts.readme.zh, /中文说明文档/);
      assert.match(facts.readme.en, /English-first/);
    }
  );
});

test('没有 README 时返回空串而不是报错', () => {
  withRepo({ 'package.json': '{"name":"x"}' }, (dir) => {
    const facts = collectLocal(dir);
    assert.equal(facts.readme.zh, '');
    assert.equal(facts.readme.en, '');
  });
});

test('detectLanguage 对中英混排按占比判断', () => {
  assert.equal(detectLanguage(''), 'unknown');
  assert.equal(detectLanguage('pure english text here'), 'en');
  assert.equal(detectLanguage('这是一段完整的中文说明，包含少量 API 词汇。'), 'zh');
  // 英文为主、夹一个中文词，不应被判成中文
  assert.equal(detectLanguage('A long English paragraph about building things with a 工具 word.'), 'en');
});

test('渠道检测不吃「npx 不可用」这种否定句', () => {
  const text = '目前没有 npm 发布，所以 `npx repo-storefront` 不可用。\n\n```bash\nnpm install -g https://github.com/o/r/tarball/main\n```';
  const r = detectChannel(text);
  assert.equal(r.declared, true);
  assert.match(r.sample, /npm install -g/);
});

test('只有否定句时不算有渠道', () => {
  const r = detectChannel('There is no npm release yet, so `npx repo-storefront` does not work.');
  assert.equal(r.declared, false);
});

test('normalizeLicense 把同一份许可证的常见写法归一（大小写、全称、后缀）', () => {
  const eq = (a, b) => assert.equal(normalizeLicense(a), normalizeLicense(b), `${a} vs ${b}`);
  eq('MIT', 'MIT License');
  eq('MIT', 'The MIT License');
  eq('Apache-2.0', 'Apache License 2.0');
  eq('Apache-2.0', 'Apache License, Version 2.0');
  eq('GPL-3.0', 'GPL-3.0-or-later');
  eq('GPL-3.0', 'GNU General Public License v3.0');
  eq('MPL-2.0', 'Mozilla Public License 2.0');
  eq('BSD-3-Clause', 'BSD 3-Clause License');
});

test('normalizeLicense 不把真正不同的许可证并成一个键', () => {
  assert.notEqual(normalizeLicense('MIT'), normalizeLicense('Apache-2.0'));
  assert.notEqual(normalizeLicense('GPL-2.0'), normalizeLicense('GPL-3.0'));
  assert.notEqual(normalizeLicense('BSD-2-Clause'), normalizeLicense('BSD-3-Clause'));
});
