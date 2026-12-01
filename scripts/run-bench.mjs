#!/usr/bin/env node
/**
 * run-bench.mjs — 用同一把尺子跑固定仓库，产出可复现的基准。
 *
 * 为什么必须脚本化：README 里的分数是仓库的「对比证据」。手抄的分数
 * 会随 rubric 改版悄悄过期；这里每次从真实审计重算，并把原始结果
 * 留在 .bench/（gitignore），汇总写进 docs/benchmark.json（提交）。
 *
 * 用法：
 *   HTTPS_PROXY=http://127.0.0.1:7897 node scripts/run-bench.mjs
 *   node scripts/run-bench.mjs --no-proxy   # 直连（og:image 可能读成 unknown）
 */

import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, '.bench');
const REPORTS = join(OUT, 'reports');
mkdirSync(REPORTS, { recursive: true });

const REPOS = [
  'facadefish/xhs-card-studio',
  'facadefish/foods-map',
  'facadefish/wx-md-publisher',
  'facadefish/dsh-use-kimi',
  'facadefish/rag-for-writing',
  'facadefish/water-radar',
  'facadefish/prune-skill',
  'facadefish/ccgp-monitor',
];

// 未改过的知名仓库，用来证明尺子不是只对自建门面友好。
const THIRD_PARTY = [
  'denoland/deno',
  'vercel/next.js',
  'pytest-dev/pytest',
  'microsoft/vscode',
  'sindresorhus/awesome',
  'rust-lang/rust',
  'nodejs/node',
  'golang/go',
  'torvalds/linux',
];

const thirdParty = process.argv.includes('--third-party');
const targets = thirdParty ? THIRD_PARTY : REPOS;

const noProxy = process.argv.includes('--no-proxy');
const env = { ...process.env };
if (!noProxy) {
  env.HTTPS_PROXY ||= 'http://127.0.0.1:7897';
  env.HTTP_PROXY ||= env.HTTPS_PROXY;
} else {
  delete env.HTTPS_PROXY;
  delete env.HTTP_PROXY;
}

const rows = [];
for (const repo of targets) {
  const name = repo.split('/').pop().replace(/\./g, '-');
  const jsonPath = join(REPORTS, `${name}.json`);
  process.stdout.write(`→ ${repo} … `);
  try {
    execFileSync(
      'node',
      ['bin/storefront.mjs', 'audit', repo, '--quiet', '--out', REPORTS, '--json', jsonPath],
      { stdio: 'ignore', timeout: 240000, env }
    );
    const { facts, result } = JSON.parse(readFileSync(jsonPath, 'utf8'));
    const social = result.checks.find((c) => c.id === 'evidence-social-preview');
    const row = {
      repo,
      name,
      total: result.total,
      grade: result.grade,
      version: facts?.pkg?.version || null,
      socialPreview: social ? social.verdict : null,
      collectedAt: facts?.collectedAt || new Date().toISOString(),
    };
    writeFileSync(join(OUT, `${name}.json`), JSON.stringify(row, null, 2) + '\n', 'utf8');
    rows.push(row);
    console.log(`${row.total} ${row.grade}`);
  } catch (err) {
    console.log(`失败：${err.message.split('\n')[0]}`);
  }
}

rows.sort((a, b) => b.total - a.total);
const payload = thirdParty
  ? {
      note: '未改过的知名仓库，用来证明尺子不是只对自建门面友好',
      rubric: '24 checks / 7 dimensions / 100 points',
      rows,
    }
  : {
      note: '同一把尺子的实测基线：分数 = 门面完整度，不是项目质量',
      rubric: '24 checks / 7 dimensions / 100 points',
      rows,
    };
const outFile = thirdParty ? 'benchmark-thirdparty.json' : 'benchmark.json';
writeFileSync(join(ROOT, 'docs', outFile), JSON.stringify(payload, null, 2) + '\n', 'utf8');

console.log(`\n写入 docs/${outFile}`);
for (const r of rows) console.log(`  ${String(r.total).padStart(5)} ${r.grade}  ${r.repo}`);
