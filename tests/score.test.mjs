/**
 * score.test.mjs — 评分引擎的回归测试。
 *
 * 为什么必须测：评分是整个工具的唯一「结论」，如果它随网络或随机
 * 输入漂移，用户就没法用两次审计的差值判断改动有没有用。这里把
 * 输入固定成手工构造的 facts 对象，只验证「同样的输入永远同样的分」。
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { describeLengthVerdict, headings, scanSecrets, score, gradeOf, RUBRIC_TOTAL, topicMatches } from '../src/score.mjs';

const BASE_FACTS = {
  repo: {
    name: 'demo',
    fullName: 'owner/demo',
    description: '一句话说清这个仓库做什么，给谁用。',
    topics: ['cli', 'nodejs', 'developer-tools', 'markdown', 'seo', 'audit', 'open-source', 'static-site'],
    homepage: 'https://example.com',
    license: 'MIT',
  },
  readme: {
    zh: [
      '# demo',
      '<p align="center"><img src="docs/images/hero.png" alt="hero" width="720"></p>',
      '![License](https://img.shields.io/badge/license-MIT-blue)',
      '![CI](https://github.com/owner/demo/actions/workflows/ci.yml/badge.svg)',
      '一句话说清这个仓库做什么。',
      '',
      '## 目录',
      '- [为什么](#why)',
      '',
      '<a id="why"></a>',
      '## 为什么做这个',
      '原来的做法要手工三遍。',
      '',
      '## 快速开始',
      '```bash',
      'npx demo-cli install',
      '```',
      '',
      '## 常见问题',
      '### 需要联网吗？',
      '不需要。',
      '',
      '## 已知限制',
      '暂不支持 Windows。',
      '',
      '## Star History',
      '[![Star History Chart](https://api.star-history.com/svg?repos=owner/demo&type=Date)](https://star-history.com/#owner/demo)',
    ].join('\n'),
    en: [
      '# demo',
      '![License](https://img.shields.io/badge/license-MIT-blue)',
      'One sentence describing what this repository does.',
      '<a id="why"></a>',
      '## Why',
      '<a id="faq"></a>',
      '## FAQ',
      '### Does it need network?',
      'No.',
    ].join('\n'),
    files: ['README.md', 'README.en.md'],
  },
  release: { tag: 'v1.0.0' },
  ci: '.github/workflows/ci.yml',
  socialPreview: { ogImage: 'https://repository-images.githubusercontent.com/1/abc' },
  metrics: { stars: 12, forks: 1, watchers: 12, openIssues: 0 },
  channels: { declared: true, sample: 'npx demo-cli install' },
  licenseMatch: true,
  collectedAt: '2026-11-30T00:00:00.000Z',
};

const clone = (o) => JSON.parse(JSON.stringify(o));

test('总权重为 100，分数不越界', () => {
  assert.equal(RUBRIC_TOTAL, 100);
  const r = score(BASE_FACTS);
  assert.ok(r.total >= 0 && r.total <= 100, `total=${r.total}`);
});

test('同样的输入得到同样的分数（无随机性）', () => {
  const a = score(clone(BASE_FACTS));
  const b = score(clone(BASE_FACTS));
  assert.equal(a.total, b.total);
  assert.deepEqual(
    a.checks.map((c) => c.id),
    b.checks.map((c) => c.id)
  );
});

test('描述长度分级：空=坏、过长=坏、160 以内=好', () => {
  assert.equal(describeLengthVerdict(0), 'fail');
  assert.equal(describeLengthVerdict(20), 'warn');
  assert.equal(describeLengthVerdict(90), 'pass');
  assert.equal(describeLengthVerdict(160), 'pass');
  assert.equal(describeLengthVerdict(200), 'warn');
  assert.equal(describeLengthVerdict(400), 'fail');
});

test('描述过长会拉低分数', () => {
  const long = clone(BASE_FACTS);
  long.repo.description = 'x'.repeat(400);
  assert.ok(score(long).total < score(clone(BASE_FACTS)).total);
});

test('缺 README、缺 topics、缺许可证会显著扣分', () => {
  const bare = {
    repo: { name: 'x', fullName: 'o/x', description: '', topics: [], homepage: '', license: null },
    readme: { zh: '# x\n', en: '', files: [] },
    release: null,
    ci: null,
    socialPreview: { ogImage: null },
    metrics: { stars: 0, forks: 0, watchers: 0, openIssues: 0 },
    channels: { declared: false, sample: '' },
    licenseMatch: null,
    collectedAt: '2026-11-30T00:00:00.000Z',
  };
  const r = score(bare);
  assert.ok(r.total < 40, `bare repo 应低于 40，实际 ${r.total}`);
  assert.equal(gradeOf(r.total), 'E');
});

test('确认是默认 og:image 才算缺，且判 fail', () => {
  const f = clone(BASE_FACTS);
  f.socialPreview = { ogImage: 'https://opengraph.githubassets.com/abc/owner/demo', status: 'default' };
  const check = score(f).checks.find((c) => c.id === 'evidence-social-preview');
  assert.equal(check.verdict, 'fail');
  assert.match(check.evidence, /默认图/);
});

test('读取失败（unknown）只判 warn，不算用户没做', () => {
  const f = clone(BASE_FACTS);
  f.socialPreview = { ogImage: null, status: 'unknown' };
  const check = score(f).checks.find((c) => c.id === 'evidence-social-preview');
  assert.equal(check.verdict, 'warn');
  assert.match(check.evidence, /未能读取/);
});

test('自定义预览图判 pass', () => {
  const f = clone(BASE_FACTS);
  f.socialPreview = { ogImage: 'https://repository-images.githubusercontent.com/1/abc', status: 'custom' };
  const check = score(f).checks.find((c) => c.id === 'evidence-social-preview');
  assert.equal(check.verdict, 'pass');
});

test('密钥扫描能抓到绝对路径与常见 token', () => {
  const hits = scanSecrets('路径 C:\\Users\\someone\\project 与 token ghp_abcdefghijklmnopqrstuvwxyz0123456789');
  assert.ok(hits.length >= 2, JSON.stringify(hits));
});

test('正斜杠的 Windows 路径也要抓到，并且不误标成 macOS', () => {
  for (const p of ['C:/Users/alice/proj', 'c:/users/bob/proj']) {
    const hits = scanSecrets(p);
    assert.deepEqual(hits.map((h) => h.label), ['Windows 用户目录绝对路径'], p);
  }
  // 原来的反斜杠与 macOS/Linux 判定不受影响
  assert.equal(scanSecrets('C:\\Users\\alice\\proj')[0].label, 'Windows 用户目录绝对路径');
  assert.equal(scanSecrets('/Users/alice/proj')[0].label, 'macOS 用户目录绝对路径');
});

test('标题解析忽略代码块内的 #', () => {
  const md = '# title\n\n```bash\n# not a heading\n```\n\n## real heading\n';
  const hs = headings(md);
  assert.ok(hs.some((h) => h.text === 'real heading'));
  assert.ok(!hs.some((h) => h.text === 'not a heading'));
});

test('每个检查项都带证据与改法', () => {
  const r = score(clone(BASE_FACTS));
  for (const c of r.checks) {
    assert.ok(c.id && c.title && c.evidence && c.fix, `缺少字段：${c.id}`);
    assert.ok(['pass', 'warn', 'fail'].includes(c.verdict));
  }
});

test('所有检查项权重之和恰好是 100', () => {
  const r = score(clone(BASE_FACTS));
  const sum = r.checks.reduce((s, c) => s + c.weight, 0);
  assert.equal(sum, RUBRIC_TOTAL, `权重和 = ${sum}`);
});

test('topicMatches 命中英文整词与连字符拆分', () => {
  const a = topicMatches({ name: 'x', description: 'A README auditor for repositories', topics: ['readme', 'cli'] });
  assert.deepEqual(a.matched, ['readme']);
  const b = topicMatches({ name: 'x', description: '三维地图', topics: ['3d-map'] });
  assert.deepEqual(b.matched, ['3d-map']);
});

test('topicMatches 用桥接表对上中文描述与英文 topic', () => {
  const r = topicMatches({ name: 'x', description: '把每天的水务信息流压成简报', topics: ['water', 'python'] });
  assert.deepEqual(r.matched, ['water']);
});

test('topicMatches 忽略通用词、与仓库名同名的 topic', () => {
  const r = topicMatches({ name: 'deno', description: 'A modern runtime for JavaScript and TypeScript.', topics: ['deno', 'javascript', 'typescript', 'cli'] });
  assert.deepEqual(r.considered, []);
  assert.deepEqual(r.matched, []);
});

test('topicMatches 对口号式描述判不匹配', () => {
  const r = topicMatches({ name: 'x', description: 'Empowering everyone to build reliable software.', topics: ['rust', 'compiler'] });
  assert.equal(r.matched.length, 0);
  assert.ok(r.considered.includes('compiler'));
});

test('topicMatches 把语言名当作通用词（实现语言不算类别词）', () => {
  const r = topicMatches({
    name: 'deno',
    description: 'A modern runtime for JavaScript and TypeScript.',
    topics: ['deno', 'rust', 'typescript', 'javascript', 'v8', 'runtime'],
  });
  assert.deepEqual(r.considered, ['v8', 'runtime']);
  assert.deepEqual(r.matched, ['runtime']);
});
