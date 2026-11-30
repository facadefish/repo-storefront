#!/usr/bin/env node
/**
 * make-docs-images.mjs — 生成 README 用的插图。
 *
 * 为什么单独一个脚本而不是手画：README 里的图必须和真实输出一致。
 * 手画的图会随代码演进变成谎言；这里每次都从真实审计结果重新生成。
 *
 * 产物：
 *   docs/images/hero.png          真实终端输出（截图感）
 *   docs/images/benchmark.png     8 个仓库的得分条形图（真实数据）
 *   docs/images/rubric.png        七维权重示意
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = process.cwd();
const OUT = join(ROOT, 'docs', 'images');
mkdirSync(OUT, { recursive: true });

const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function render(svg, name, width, height) {
  const svgPath = join(OUT, `${name}.svg`);
  const pngPath = join(OUT, `${name}.png`);
  writeFileSync(svgPath, svg, 'utf8');
  if (!existsSync(CHROME)) return console.log(`  ${name}: 无 Chrome，仅出 SVG`);
  execFileSync(
    CHROME,
    ['--headless', '--disable-gpu', '--hide-scrollbars', `--window-size=${width},${height}`, `--screenshot=${pngPath}`, `file:///${svgPath.replace(/\\/g, '/')}`],
    { stdio: 'ignore', timeout: 60000 }
  );
  console.log(`  ${name}: ${svgPath} + ${pngPath}`);
}

// ── 1. hero：真实终端输出 ──────────────────────────────────────
const auditRaw = execFileSync('node', ['bin/storefront.mjs', 'audit', 'facadefish/foods-map', '--quiet', '--out', '.bench/reports'], {
  encoding: 'utf8',
  timeout: 120000,
});
const auditLines = auditRaw.replace(/\s+$/, '').split('\n');

const HERO_W = 1180;
const HERO_H = 560;
const lineH = 25;
const heroLines = auditLines
  .map((l, i) => {
    const y = 88 + i * lineH;
    const color = /█|▇/.test(l) ? '#7dd3fc' : /优先修/.test(l) ? '#fbbf24' : /facadefish/.test(l) ? '#f8fafc' : '#cbd5e1';
    return `  <text x="42" y="${y}" font-family="Cascadia Code, Consolas, monospace" font-size="17" fill="${color}" xml:space="preserve">${esc(l)}</text>`;
  })
  .join('\n');

render(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${HERO_W}" height="${HERO_H}" viewBox="0 0 ${HERO_W} ${HERO_H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b1220"/><stop offset="1" stop-color="#101a2b"/>
    </linearGradient>
  </defs>
  <rect width="${HERO_W}" height="${HERO_H}" rx="14" fill="url(#bg)"/>
  <rect x="0.5" y="0.5" width="${HERO_W - 1}" height="${HERO_H - 1}" rx="14" fill="none" stroke="#1e293b"/>
  <rect x="0" y="0" width="${HERO_W}" height="44" rx="14" fill="#0f172a"/>
  <rect x="0" y="30" width="${HERO_W}" height="14" fill="#0f172a"/>
  <circle cx="26" cy="22" r="6" fill="#ef4444"/><circle cx="48" cy="22" r="6" fill="#f59e0b"/><circle cx="70" cy="22" r="6" fill="#22c55e"/>
  <text x="96" y="27" font-family="Cascadia Code, Consolas, monospace" font-size="14" fill="#64748b">$ node bin/storefront.mjs audit facadefish/foods-map</text>
${heroLines}
</svg>`,
  'hero',
  HERO_W,
  HERO_H
);

// ── 2. benchmark：真实分数条形图 ───────────────────────────────
// 数据来源优先用仓库里提交的 docs/benchmark.json（体积小、可 diff、可被 PR 修改），
// 没有时才回退到本地 .bench/ 的全量审计结果（含完整 facts，不进 git）。
const slimPath = join(ROOT, 'docs', 'benchmark.json');
const rows = (existsSync(slimPath)
  ? JSON.parse(readFileSync(slimPath, 'utf8')).rows
  : readdirSafe(join(ROOT, '.bench'))
      .filter((f) => f.endsWith('.json'))
      .map((f) => {
        const d = JSON.parse(readFileSync(join(ROOT, '.bench', f), 'utf8'));
        return { name: f.replace('.json', ''), total: d.result.total, grade: d.result.grade };
      })
).sort((a, b) => b.total - a.total);

const BW = 980;
const BH = 120 + rows.length * 52;
const barMax = 520;
const benchRows = rows
  .map((r, i) => {
    const y = 108 + i * 52;
    const w = Math.round((r.total / 100) * barMax);
    const color = r.total >= 90 ? '#22c55e' : r.total >= 75 ? '#38bdf8' : '#f59e0b';
    return `  <text x="40" y="${y + 20}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="17" fill="#e2e8f0">${esc(r.name)}</text>
  <rect x="290" y="${y + 4}" width="${barMax}" height="22" rx="11" fill="#1e293b"/>
  <rect x="290" y="${y + 4}" width="${w}" height="22" rx="11" fill="${color}"/>
  <text x="${290 + barMax + 18}" y="${y + 21}" font-family="Cascadia Code, Consolas, monospace" font-size="16" fill="${color}">${r.total}  ${r.grade}</text>`;
  })
  .join('\n');

render(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${BW}" height="${BH}" viewBox="0 0 ${BW} ${BH}">
  <rect width="${BW}" height="${BH}" fill="#0b1220"/>
  <text x="40" y="52" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="26" font-weight="700" fill="#f8fafc">同一把尺子量 8 个真实仓库</text>
  <text x="40" y="82" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="15" fill="#94a3b8">分数 = 门面完整度，不是项目质量；数据来自 v0.1.0 实测</text>
${benchRows}
</svg>`,
  'benchmark',
  BW,
  BH
);

// ── 3. rubric：七维权重 ────────────────────────────────────────
const dims = [
  ['元数据', 20, '搜索结果里那一行字'],
  ['首屏', 20, '10 秒内看懂是什么'],
  ['证据与素材', 15, '图、动图、社会证明'],
  ['文档与双语', 15, '想深入的人找得到答案'],
  ['分发与可达性', 10, '有发布物、有安装入口'],
  ['可测量性', 10, '改完能证明有没有用'],
  ['卫生与合规', 10, '不泄密、不过度承诺'],
];
const RW = 980;
const RH = 110 + dims.length * 54;
const rubricRows = dims
  .map(([label, w, note], i) => {
    const y = 104 + i * 54;
    // 条形长度上限 260px：20 分最长，10 分一半。别让它压到右侧说明文字。
    const bw = Math.round((w / 20) * 260);
    return `  <text x="40" y="${y + 20}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="17" fill="#f1f5f9">${esc(label)}</text>
  <rect x="200" y="${y + 4}" width="${bw}" height="22" rx="6" fill="#38bdf8" opacity="${0.95 - i * 0.06}"/>
  <text x="${212 + bw}" y="${y + 21}" font-family="Cascadia Code, Consolas, monospace" font-size="15" fill="#7dd3fc">${w}</text>
  <text x="520" y="${y + 20}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="14" fill="#94a3b8">${esc(note)}</text>`;
  })
  .join('\n');

render(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${RW}" height="${RH}" viewBox="0 0 ${RW} ${RH}">
  <rect width="${RW}" height="${RH}" fill="#0b1220"/>
  <text x="40" y="50" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="24" font-weight="700" fill="#f8fafc">七个维度，100 分</text>
  <text x="40" y="78" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="15" fill="#94a3b8">每一项都对应一个可复算的检查，不接受主观打分</text>
${rubricRows}
</svg>`,
  'rubric',
  RW,
  RH
);

function readdirSafe(p) {
  try {
    return execFileSync('node', ['-e', `console.log(require('fs').readdirSync(${JSON.stringify(p)}).join('\\n'))`], { encoding: 'utf8' })
      .split('\n')
      .filter(Boolean);
  } catch {
    return [];
  }
}
