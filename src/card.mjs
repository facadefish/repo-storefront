/**
 * card.mjs — 生成 1280×640 社交预览图。
 *
 * 职责边界：只把「已知事实」画成一张图，不发明任何数据。
 * 为什么必须本地生成：GitHub 没有设置 social preview 的 API
 * （只有网页 Settings 里能传），所以工具的正确姿势是——本地画好、
 * 告诉你文件名、让你手动上传。任何声称「一条命令设好预览图」的
 * 工具都是假的；这里宁可多一步手动，也不假装能自动化。
 *
 * 为什么先出 SVG 再光栅化：SVG 是文本，可以进 git、可 diff、可手改；
 * PNG 只是为了上传。用本机 Chrome 无头渲染，避免引入 sharp/resvg
 * 这类需要编译的依赖（在 Windows 上尤其容易装不上）。
 */

import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

const CHROME_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:/Program Files/Google/Chrome/Application/chrome.exe',
  'C:/Program Files (x86)/Google/Chrome/Application/chrome.exe',
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome',
  '/usr/bin/chromium',
  '/usr/bin/chromium-browser',
].filter(Boolean);

export function findChrome() {
  for (const p of CHROME_CANDIDATES) if (p && existsSync(p)) return p;
  return null;
}

/** XML 转义：卡片内容来自仓库描述，可能含 & < > 引号。 */
function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 粗略按字符宽度折行：中文按 1 个字宽，ASCII 按 0.55 个字宽估算。 */
export function wrapText(text, maxUnits, maxLines = 3) {
  const units = (ch) => (/[\u4e00-\u9fff\u3000-\u303f\uff00-\uffef]/.test(ch) ? 1 : 0.55);
  const lines = [];
  let cur = '';
  let w = 0;
  for (const ch of String(text)) {
    const cw = units(ch);
    if (w + cw > maxUnits) {
      lines.push(cur);
      cur = '';
      w = 0;
      if (lines.length === maxLines) break;
    }
    cur += ch;
    w += cw;
  }
  if (cur && lines.length < maxLines) lines.push(cur);
  if (lines.length === maxLines && cur.length && !lines[maxLines - 1].endsWith(cur)) {
    lines[maxLines - 1] = lines[maxLines - 1].replace(/.$/, '…');
  }
  return lines;
}

/**
 * 生成卡片 SVG 字符串。
 * @param {object} o
 * @param {string} o.title 仓库名（大标题）
 * @param {string} o.tagline 一句话定位（中文优先）
 * @param {string[]} o.bullets 2–3 条事实（必须来自 README，不可编造）
 * @param {string} o.footer 底部小字（仓库地址或许可证）
 * @param {string} [o.accent] 主色
 */
export function renderCardSvg({ title, tagline, bullets = [], footer = '', accent = '#38bdf8', meta = '' }) {
  const tagLines = wrapText(tagline, 26, 2);
  const titleSize = title.length > 22 ? 64 : 84;
  const bulletSvg = bullets
    .slice(0, 3)
    .map((b, i) => {
      const y = 396 + i * 46;
      return `  <circle cx="86" cy="${y - 7}" r="5" fill="${esc(accent)}"/>\n  <text x="106" y="${y}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="22" fill="#cbd5e1">${esc(b)}</text>`;
    })
    .join('\n');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="640" viewBox="0 0 1280 640">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#0b1220"/>
      <stop offset="1" stop-color="#141d2f"/>
    </linearGradient>
    <linearGradient id="line" x1="0" y1="0" x2="1" y2="0">
      <stop offset="0" stop-color="${esc(accent)}"/>
      <stop offset="1" stop-color="#f59e0b"/>
    </linearGradient>
    <pattern id="grid" width="40" height="40" patternUnits="userSpaceOnUse">
      <path d="M40 0H0V40" fill="none" stroke="#1e293b" stroke-width="1"/>
    </pattern>
  </defs>
  <rect width="1280" height="640" fill="url(#bg)"/>
  <rect width="1280" height="640" fill="url(#grid)" opacity="0.5"/>
  <rect x="0" y="0" width="1280" height="4" fill="url(#line)"/>
  <text x="72" y="96" font-family="Segoe UI, Arial, sans-serif" font-size="19" letter-spacing="6" fill="${esc(accent)}">${esc(meta.toUpperCase())}</text>
  <text x="68" y="204" font-family="Segoe UI, Arial, sans-serif" font-size="${titleSize}" font-weight="700" fill="#f8fafc">${esc(title)}</text>
${tagLines
  .map(
    (l, i) =>
      `  <text x="72" y="${266 + i * 44}" font-family="Segoe UI, Microsoft YaHei, sans-serif" font-size="30" fill="#e2e8f0">${esc(l)}</text>`
  )
  .join('\n')}
${bulletSvg}
  <text x="72" y="576" font-family="Segoe UI, Arial, sans-serif" font-size="20" fill="#64748b">${esc(footer)}</text>
  <rect x="1010" y="520" width="198" height="52" rx="26" fill="#0f172a" stroke="#334155"/>
  <text x="1109" y="553" font-family="Segoe UI, Arial, sans-serif" font-size="17" fill="#94a3b8" text-anchor="middle">1280 × 640</text>
</svg>`;
}

/** 用 Chrome 把 SVG 光栅化成 PNG；找不到 Chrome 时只保留 SVG 并如实告知。 */
export function rasterize(svgPath, pngPath) {
  const chrome = findChrome();
  if (!chrome) return { ok: false, reason: '未找到 Chrome，已保留 SVG；可用任何浏览器另存为 PNG' };
  const abs = resolve(svgPath);
  const out = resolve(pngPath);
  mkdirSync(dirname(out), { recursive: true });
  try {
    execFileSync(
      chrome,
      ['--headless', '--disable-gpu', '--hide-scrollbars', '--window-size=1280,640', `--screenshot=${out}`, `file:///${abs.replace(/\\/g, '/')}`],
      { stdio: 'ignore', timeout: 60000 }
    );
    return existsSync(out) ? { ok: true, path: out } : { ok: false, reason: 'Chrome 未产出文件' };
  } catch (e) {
    return { ok: false, reason: `渲染失败：${e.message}` };
  }
}

/** 一步到位：写 SVG + PNG。 */
export function makeCard(options, { outDir = 'social', basename = 'card' } = {}) {
  mkdirSync(outDir, { recursive: true });
  const svgPath = join(outDir, `${basename}.svg`);
  writeFileSync(svgPath, renderCardSvg(options), 'utf8');
  const pngPath = join(outDir, `${basename}.png`);
  const r = rasterize(svgPath, pngPath);
  return { svgPath, pngPath: r.ok ? pngPath : null, ...r };
}
