#!/usr/bin/env node
/**
 * storefront — GitHub 仓库门面审计与改造工具。
 *
 * 职责边界：命令编排层。所有判断在 src/score.mjs，所有抓取在
 * src/collect.mjs，所有渲染在 src/report.mjs 与 src/card.mjs。
 * 这里只负责解析参数、串联流程、决定输出到哪儿。
 *
 * 安全设计：默认全部只读。`plan` 只打印建议的 gh 命令，不执行；
 * 想真正写入必须自己复制命令去跑。理由——仓库元数据是公开门面，
 * 一次误改的代价远高于省下的几次回车。
 */

import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { collect, ghJson } from '../src/collect.mjs';
import { score, prioritizedFixes, RUBRIC_TOTAL } from '../src/score.mjs';
import { renderMarkdown, renderTerminal } from '../src/report.mjs';
import { makeCard, findChrome } from '../src/card.mjs';

const HELP = `
storefront — 审计并改造 GitHub 仓库门面

用法
  storefront audit <owner/repo | 本地目录> [选项]
  storefront plan  <owner/repo | 本地目录> [选项]
  storefront card  <owner/repo | 本地目录> [选项]
  storefront doctor

选项
  --json <文件>     额外输出机器可读结果（用于复测 diff）
  --md <文件>       把 Markdown 报告写到指定文件
  --out <目录>      报告与卡片输出目录（默认 ./storefront-out）
  --slug <owner/repo>  本地目录时，补充远端元数据
  --quiet           只输出终端摘要

示例
  storefront audit facadefish/foods-map
  storefront audit . --slug facadefish/repo-storefront
  storefront card facadefish/water-radar --out ./social

设计说明
  默认只读：plan 只打印建议的 gh 命令，不执行任何写操作。
  社交预览图无法通过 API 设置，卡片生成后需手动上传到
  Settings → Social preview。
`;

// 带取值的选项。不在表里的 --xxx 一律报错：以前会被静默当成「上一个选项的值」，
// 打错一个字母（--jsoon x.json）什么也不发生，用户还以为 JSON 写了。
const VALUE_FLAGS = new Set(['json', 'md', 'out', 'slug']);
const BOOL_FLAGS = new Set(['quiet']);

function parseArgs(argv) {
  const [command, target, ...rest] = argv;
  const opts = { command, target, flags: {} };
  for (let i = 0; i < rest.length; i++) {
    const a = rest[i];
    if (!a.startsWith('--')) continue;
    let key = a.slice(2);
    let value;
    const eq = key.indexOf('=');
    if (eq !== -1) {
      value = key.slice(eq + 1);
      key = key.slice(0, eq);
    }
    if (BOOL_FLAGS.has(key)) {
      opts.flags[key] = true;
      continue;
    }
    if (!VALUE_FLAGS.has(key)) {
      console.error(`未知选项：--${key}\n`);
      console.log(HELP);
      process.exit(2);
    }
    if (value === undefined) {
      value = rest[i + 1];
      // 取值必须是下一个词。`--json --quiet` 这种写法以前会把 --quiet 当成
      // 文件名，写出一份叫 `--quiet` 的 JSON，quiet 本身也不生效。
      if (value === undefined || value.startsWith('--')) {
        console.error(`选项 --${key} 缺少取值。\n`);
        console.log(HELP);
        process.exit(2);
      }
      i++;
    }
    opts.flags[key] = value;
  }
  return opts;
}

/** 判断 target 是本地目录还是 owner/repo。 */
function resolveTarget(target) {
  if (!target) return null;
  if (existsSync(target)) return { dir: resolve(target) };
  // 合法 owner/repo 只有这两段，且不能以 . 开头——否则 ./a/b 这种不存在的
  // 相对路径会被当成 slug 发给 gh api，报错反而说「没读到任何 README」。
  if (/^[A-Za-z0-9][\w.-]*\/[\w.-]+$/.test(target)) return { slug: target };
  return null;
}

async function cmdAudit(opts) {
  const t = resolveTarget(opts.target);
  if (!t) {
    console.error('无法识别目标。给 owner/repo 或一个存在的本地目录。');
    process.exit(2);
  }
  const facts = collect({ slug: t.slug || opts.flags.slug, dir: t.dir });
  if (!facts.readme.zh && !facts.readme.en) {
    console.error('没读到任何 README，无法评分。检查路径或 gh 登录状态（gh auth status）。');
    process.exit(3);
  }
  const result = score(facts);
  console.log(renderTerminal(result, facts));

  const outDir = resolve(opts.flags.out || 'storefront-out');
  mkdirSync(outDir, { recursive: true });
  const base = (facts.repo.fullName || facts.slug || 'repo').replace(/\//g, '__');

  if (!opts.flags.quiet) {
    const mdPath = resolve(opts.flags.md || join(outDir, `${base}.audit.md`));
    writeFileSync(mdPath, renderMarkdown(result, facts), 'utf8');
    console.log(`  Markdown 报告 → ${mdPath}`);
  }
  if (opts.flags.json) {
    const jsonPath = resolve(opts.flags.json);
    writeFileSync(jsonPath, JSON.stringify({ facts, result }, null, 2), 'utf8');
    console.log(`  JSON → ${jsonPath}`);
  }
  return { facts, result };
}

function cmdPlan(opts) {
  const { facts, result } = cmdAuditSync(opts);
  // 本地目录审计且没给 --slug 时没有 owner/repo：以前会把 undefined 直接拼进
  // 建议命令（`card undefined`、`gh repo edit undefined`），复制出去必报错。
  const slug = facts.repo.fullName || opts.flags.slug || '';
  const cardTarget = slug || opts.target || '.';
  const lines = ['', '  建议执行的命令（复制后自行运行；本工具不会替你改仓库）：', ''];
  if (!slug) {
    lines.push('  # 没给 owner/repo（当前是本地目录审计）：加 --slug <owner/repo> 重跑 plan 才有 gh 命令。', '');
  }
  const desc = facts.repo.description || '';
  if (slug && desc.length > 160) {
    lines.push(`  # 描述 ${desc.length} 字符，超出搜索摘要长度`);
    lines.push(`  gh repo edit ${slug} --description "<压到 160 字符内的定位句>"`, '');
  }
  const topics = facts.repo.topics || [];
  if (slug && topics.length < 8) {
    lines.push(`  # topics 只有 ${topics.length} 个`);
    lines.push(`  gh repo edit ${slug} --add-topic <topic1> --add-topic <topic2>`, '');
  }
  if (slug && !facts.release) {
    lines.push('  # 没有 Release');
    lines.push(`  gh release create v1.0.0 --target main --title "v1.0.0" --notes-file NOTES.md`, '');
  }
  if (facts.licenseMatch === false) {
    lines.push('  # package.json 的 license 与仓库许可证不一致');
    lines.push('  # 先统一 package.json 的 license 字段与 LICENSE 文件，再回来复测', '');
  }
  const og = facts.socialPreview?.ogImage || '';
  const ogStatus = facts.socialPreview?.status || (!og ? 'unknown' : og.includes('opengraph.githubassets.com') ? 'default' : 'custom');
  if (ogStatus !== 'custom') {
    lines.push(
      ogStatus === 'default'
        ? '  # 社交预览仍是默认图（无 API，必须手动）'
        : '  # 未能读取 og:image（网络/代理）；先重跑确认，若确实没设置：'
    );
    // 这里必须写完整可执行的命令：用户是复制粘贴执行的，
    // 只写 `storefront card` 在没做 npm link 的机器上会 command not found。
    lines.push(`  node bin/storefront.mjs card ${cardTarget} --out ./social`);
    lines.push('  # 然后把生成的 PNG 上传到 Settings → Social preview', '');
  }
  // 只有 README 正文类的问题才列进「需人工改写」。
  // 元数据类（描述长度、topics、homepage、license）已经在上面给了可直接粘贴的
  // gh 命令，再列一遍只会让同一件事出现两次，用户会以为要改两个地方。
  // 社交预览图也在上面单列了（生成 + 手动上传），它改不了 README，
  // 混进「需人工改写」会让用户去改一段本来就不该改的文字。
  const METADATA_HANDLED = new Set([
    'desc-length',
    'topics-count',
    'homepage-or-release',
    'license-recognized',
    'hygiene-license-match',
    'evidence-social-preview',
  ]);
  // dist-channels 是 README 正文问题（写清从哪装），不是 gh 命令能改的；
  // 其余 dist-* 与 measure-* 要么已有上面的 gh 命令，要么需要外部数据，
  // 都不该混进「需人工改写」。
  const NON_README = new Set(['dist-release', 'dist-topics-language']);
  const fixes = prioritizedFixes(result).filter(
    (f) =>
      !NON_README.has(f.id) &&
      !f.id.startsWith('measure-') &&
      !(slug && METADATA_HANDLED.has(f.id))
  );
  if (fixes.length) {
    lines.push('  # README 待修（需人工改写）');
    for (const f of fixes.slice(0, 6)) lines.push(`  - ${f.title}：${f.fix}`);
    lines.push('');
  }
  console.log(lines.join('\n'));
}

function cmdAuditSync(opts) {
  const t = resolveTarget(opts.target);
  if (!t) {
    console.error('无法识别目标。');
    process.exit(2);
  }
  const facts = collect({ slug: t.slug || opts.flags.slug, dir: t.dir });
  const result = score(facts);
  return { facts, result };
}

function cmdCard(opts) {
  const t = resolveTarget(opts.target);
  const facts = collect({ slug: t?.slug || opts.flags.slug, dir: t?.dir });
  const repo = facts.repo || {};
  // 卡片内容只允许来自事实：仓库名、描述、README 首段、许可证
  const firstPara = (facts.readme.zh || facts.readme.en || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .find((l) => l && !l.startsWith('#') && !l.startsWith('<') && !l.startsWith('![') && !l.startsWith('[![')) || '';
  const bullets = [];
  // 卡片上优先放「能证明门面质量」的事实：自评分 + 许可证 + 语言覆盖。
  // stars 放在最后且只在非零时出现——新仓库写 0 stars 只会劝退访客。
  try {
    const selfResult = score(facts);
    bullets.push(`门面评分 ${selfResult.total}/100 ${selfResult.grade}`);
  } catch {
    /* 评分失败不影响出图 */
  }
  if (repo.license) bullets.push(`License ${repo.license}`);
  if (facts.readme.zh && facts.readme.en) bullets.push('中文 / English 双版 README');
  else if ((repo.topics || []).length) bullets.push((repo.topics || []).slice(0, 4).join(' · '));
  if (facts.metrics && facts.metrics.stars > 0) bullets.push(`${facts.metrics.stars} stars`);

  const outDir = resolve(opts.flags.out || 'social');
  const base = String(repo.name || t?.slug?.split('/')[1] || 'repo');
  const r = makeCard(
    {
      title: repo.name || base,
      tagline: repo.description || firstPara.slice(0, 80),
      bullets,
      footer: `github.com/${repo.fullName || t?.slug || base}`,
      meta: 'repository storefront',
    },
    { outDir, basename: `${base}-social-1280x640` }
  );
  console.log(`\n  SVG → ${r.svgPath}`);
  if (r.ok) console.log(`  PNG → ${r.pngPath}`);
  else console.log(`  ⚠️ ${r.reason}`);
  console.log('\n  下一步（必须手动）：GitHub 仓库页 → Settings → Social preview → 上传 PNG\n');
}

function cmdDoctor() {
  const chrome = findChrome();
  const gh = ghJson(['api', 'user', '--jq', '{login:.login}']);
  console.log('');
  console.log(`  node      ${process.version}`);
  console.log(`  gh        ${gh ? `已登录：${gh.login}` : '未登录或不可用（gh auth login）'}`);
  console.log(`  chrome    ${chrome || '未找到（卡片只能出 SVG）'}`);
  console.log(`  评分总权重 ${RUBRIC_TOTAL}`);
  console.log('');
}

async function main() {
  const argv = process.argv.slice(2);
  // --help 出现在哪儿都算：`npm run card` 的脚本就是 `card --help`，
  // 以前 --help 会被当成 target，真的去生成一张卡片。
  if (argv.includes('--help') || argv.includes('-h')) {
    console.log(HELP);
    return;
  }
  const opts = parseArgs(argv);
  switch (opts.command) {
    case 'audit':
      await cmdAudit(opts);
      break;
    case 'plan':
      cmdPlan(opts);
      break;
    case 'card':
      cmdCard(opts);
      break;
    case 'doctor':
      cmdDoctor();
      break;
    case undefined:
    case '-h':
    case '--help':
    case 'help':
      console.log(HELP);
      break;
    default:
      console.error(`未知命令：${opts.command}\n`);
      console.log(HELP);
      process.exit(2);
  }
}

main().catch((e) => {
  console.error('执行失败：', e?.message || e);
  process.exit(1);
});
