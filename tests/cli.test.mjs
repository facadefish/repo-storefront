/**
 * cli.test.mjs — bin/storefront.mjs 的参数解析回归。
 *
 * 只测参数层：不起网络、不碰 gh。每个用例都来自复现过的坑：
 * `--json --quiet` 把 --quiet 当文件名写出一份叫 `--quiet` 的 JSON；
 * 打错选项（--jsoon）静默通过；本地目录 plan 输出 `card undefined`。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, rmSync, existsSync } from 'node:fs';
import { join, dirname, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const bin = join(root, 'bin', 'storefront.mjs');

function withDir(fn) {
  const dir = mkdtempSync(join(tmpdir(), 'storefront-cli-'));
  try {
    writeFileSync(join(dir, 'README.md'), '# Demo\n\nA demo project.\n\n## Install\n\n```bash\nnpm i demo\n```\n');
    writeFileSync(join(dir, 'package.json'), '{"name":"demo","version":"0.1.0","license":"MIT"}');
    return fn(dir);
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

const run = (args, cwd) => spawnSync(process.execPath, [bin, ...args], { cwd, encoding: 'utf8' });

test('选项缺值时报错，不会把下一个 flag 当成文件名', () => {
  withDir((dir) => {
    const r = run(['audit', '.', '--json', '--quiet'], dir);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /缺少取值/);
    assert.ok(!existsSync(join(dir, '--quiet')), '不应写出一个叫 --quiet 的文件');
  });
});

test('未知选项直接报错，不静默吞掉', () => {
  withDir((dir) => {
    const r = run(['audit', '.', '--jsoon', 'x.json'], dir);
    assert.equal(r.status, 2);
    assert.match(r.stderr, /未知选项：--jsoon/);
  });
});

test('--flag=value 写法可用', () => {
  withDir((dir) => {
    const r = run(['audit', '.', '--json=out.json', '--quiet'], dir);
    assert.equal(r.status, 0, r.stderr);
    assert.ok(existsSync(join(dir, 'out.json')));
  });
});

test('命令后面的 --help 也能打印帮助（npm run card 就是 card --help）', () => {
  const r = run(['card', '--help'], root);
  assert.equal(r.status, 0);
  assert.match(r.stdout, /storefront — 审计并改造 GitHub 仓库门面/);
});

test('本地目录 plan 不出现 undefined，card 命令用本地路径', () => {
  withDir((dir) => {
    const r = run(['plan', '.'], dir);
    assert.equal(r.status, 0, r.stderr);
    assert.equal(r.stdout.includes('undefined'), false, r.stdout);
    assert.match(r.stdout, /node bin\/storefront\.mjs card \. --out \.\/social/);
  });
});

test('不存在的相对路径不再被当成 owner/repo', () => {
  const r = run(['plan', './a/b'], root);
  assert.equal(r.status, 2);
  assert.match(r.stderr, /无法识别目标/);
});
