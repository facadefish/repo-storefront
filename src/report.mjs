/**
 * report.mjs — 把评分结果渲染成人能读的报告。
 *
 * 职责边界：只做格式化，不做判断。
 * 为什么报告要同时给 Markdown 和 JSON：Markdown 给人看（贴进 issue 或
 * 直接当审计记录提交），JSON 给下一次复测做 diff —— 只有能对比的
 * 数字才是「可测量性」，否则就只是发一张好看的评分图。
 */

import { prioritizedFixes, RUBRIC_TOTAL } from './score.mjs';

const MARK = { pass: '✅', warn: '⚠️', fail: '❌' };

export function renderMarkdown(result, facts, { title } = {}) {
  const name = title || facts.repo?.fullName || facts.slug || facts.root || 'repository';
  const fixes = prioritizedFixes(result);
  const lines = [];

  lines.push(`# 仓库门面审计：${name}`, '');
  lines.push(`**总分 ${result.total} / ${RUBRIC_TOTAL}（${result.grade} 级）** · 采集时间 ${facts.collectedAt?.slice(0, 19).replace('T', ' ')} · 数据源 ${facts.source === 'local' ? '本地目录' : 'GitHub API'}`, '');
  lines.push('> 这个分数衡量的是「门面完整度」——别人能否在 10 秒内看懂你做了什么、能不能用、值不值得信。它不预测排名，也不保证被 AI 引用。', '');

  // 分维度表
  lines.push('## 分维度得分', '', '| 维度 | 得分 | 权重 | 一句话 |', '|:--|:--|:--|:--|');
  for (const c of result.categories) {
    const items = result.checks.filter((x) => x.category === c.key);
    const bad = items.filter((x) => x.verdict !== 'pass').length;
    lines.push(`| ${c.label} | ${c.score}% | ${c.weight} | ${bad ? `${bad} 项待修` : '全部通过'} |`);
  }
  lines.push('');

  // 待修清单
  if (fixes.length) {
    lines.push('## 待修清单（按影响与成本排序）', '');
    fixes.forEach((f, i) => {
      lines.push(`### ${i + 1}. ${MARK[f.verdict]} ${f.title}（-${round(f.weight * (f.verdict === 'fail' ? 1 : 0.5))} 分）`);
      lines.push('', `- 现状：${f.evidence}`, `- 改法：${f.fix}`, '');
    });
  } else {
    lines.push('## 待修清单', '', '全部通过。', '');
  }

  // 全部检查项（可复算）
  lines.push('## 全部检查项', '', '| 结果 | 检查项 | 现状 |', '|:--|:--|:--|');
  for (const c of result.checks) {
    lines.push(`| ${MARK[c.verdict]} | ${c.title} | ${escapeCell(c.evidence)} |`);
  }
  lines.push('');

  if (facts.metrics) {
    lines.push('## 基线快照（四周后复测用）', '', '| 指标 | 值 |', '|:--|:--|');
    lines.push(`| Stars | ${facts.metrics.stars} |`);
    lines.push(`| Forks | ${facts.metrics.forks} |`);
    lines.push(`| Watchers | ${facts.metrics.watchers} |`);
    lines.push(`| Open issues | ${facts.metrics.openIssues} |`);
    lines.push(`| 最近推送 | ${facts.pushedAt?.slice(0, 10) || '未知'} |`, '');
  }

  return lines.join('\n');
}

function round(n) {
  return Math.round(n * 10) / 10;
}

function escapeCell(s) {
  return String(s || '').replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

/** 终端里的紧凑视图：一屏看完分数与前三项待修。 */
export function renderTerminal(result, facts) {
  const name = facts.repo?.fullName || facts.slug || facts.root || 'repository';
  const bar = '█'.repeat(Math.round(result.total / 5)).padEnd(20, '░');
  const out = [];
  out.push('');
  out.push(`  ${name}`);
  out.push(`  ${bar}  ${result.total}/${RUBRIC_TOTAL}  ${result.grade}`);
  out.push('');
  for (const c of result.categories) {
    const filled = Math.round(c.score / 10);
    out.push(`  ${c.label.padEnd(6, '　')} ${'▇'.repeat(filled)}${'·'.repeat(10 - filled)} ${String(c.score).padStart(3)}%  (${c.weight} 分)`);
  }
  const fixes = prioritizedFixes(result).slice(0, 3);
  if (fixes.length) {
    out.push('');
    out.push('  优先修：');
    for (const f of fixes) out.push(`   ${MARK[f.verdict]} ${f.title} — ${f.fix}`);
  }
  out.push('');
  return out.join('\n');
}
