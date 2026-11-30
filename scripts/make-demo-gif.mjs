#!/usr/bin/env node
// 生成 README 里那段「终端录制」动图：把一次真实 audit 的输出逐行揭示成若干帧，
// 再用 ffmpeg 合成 GIF。为什么要自己渲染而不是屏幕录制：CI 与任何机器都能复现，
// 且不需要人手动操作录屏工具。
//
// 用法：node scripts/make-demo-gif.mjs [repo] [--out docs/images/demo.gif]

import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { findChrome } from '../src/card.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const repo = args.find((a) => !a.startsWith('--')) || '.';
const outFlag = args.indexOf('--out');
const outPath = path.resolve(root, outFlag >= 0 ? args[outFlag + 1] : 'docs/images/demo.gif');

const W = 1180;
const H = 560;
const LINE_H = 25;
const TOP = 96;

function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function colorOf(line) {
  if (/█|▇/.test(line)) return '#7dd3fc';
  if (/优先修/.test(line)) return '#fbbf24';
  if (/❌/.test(line)) return '#f87171';
  if (/⚠️/.test(line)) return '#fbbf24';
  if (/✅/.test(line)) return '#4ade80';
  if (/^\s{2}\S+\s+\S*\/100/.test(line)) return '#f8fafc';
  if (/repo-storefront|facadefish/.test(line)) return '#f8fafc';
  return '#cbd5e1';
}

function frameSvg(lines, cursor) {
  const body = lines
    .map((l, i) => {
      const y = TOP + i * LINE_H;
      return `  <text x="42" y="${y}" font-family="Cascadia Code, Consolas, monospace" font-size="17" fill="${colorOf(l)}" xml:space="preserve">${esc(l)}</text>`;
    })
    .join('\n');
  const cursorY = TOP + lines.length * LINE_H;
  const cursorMark = cursor
    ? `  <rect x="42" y="${cursorY - 16}" width="11" height="19" fill="#38bdf8" opacity="0.85"/>`
    : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="#0b1220"/>
      <stop offset="1" stop-color="#111827"/>
    </linearGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <rect x="0" y="0" width="${W}" height="44" fill="#1e293b"/>
  <circle cx="24" cy="22" r="6" fill="#f87171"/>
  <circle cx="46" cy="22" r="6" fill="#fbbf24"/>
  <circle cx="68" cy="22" r="6" fill="#4ade80"/>
  <text x="96" y="28" font-family="Cascadia Code, Consolas, monospace" font-size="14" fill="#94a3b8">$ node bin/storefront.mjs audit ${esc(repo)}</text>
${body}
${cursorMark}
</svg>`;
}

// 1) 跑一次真实 audit，拿纯文本输出
const raw = execFileSync(process.execPath, [path.join(root, 'bin/storefront.mjs'), 'audit', repo, '--quiet'], {
  cwd: root,
  encoding: 'utf8',
});
const allLines = raw.replace(/\r/g, '').split('\n').filter((l, i, arr) => !(i >= arr.length - 2 && !l.trim()));

// 2) 切成逐帧揭示：先整块出现「仓库名 + 总分」，再一行一行往下
const steps = [];
const reveal = Math.max(1, Math.ceil(allLines.length / 9));
for (let n = reveal; n <= allLines.length; n += reveal) steps.push(allLines.slice(0, n));
steps.push(allLines);
if (steps.length < 4) steps.push(allLines, allLines);

const chrome = findChrome();
if (!chrome) {
  console.error('需要本机 Chrome 才能光栅化帧。设置 CHROME_PATH 或安装 Chrome。');
  process.exit(1);
}

const tmp = path.join(root, '.tmp-frames');
fs.rmSync(tmp, { recursive: true, force: true });
fs.mkdirSync(tmp, { recursive: true });

const framePaths = [];
steps.forEach((lines, i) => {
  const svgPath = path.join(tmp, `f${String(i).padStart(2, '0')}.svg`);
  const pngPath = path.join(tmp, `f${String(i).padStart(2, '0')}.png`);
  fs.writeFileSync(svgPath, frameSvg(lines, true));
  execFileSync(
    chrome,
    [
      '--headless=new',
      '--disable-gpu',
      '--hide-scrollbars',
      '--force-device-scale-factor=1',
      `--window-size=${W},${H}`,
      `--screenshot=${pngPath}`,
      `file:///${svgPath.replace(/\\/g, '/')}`,
    ],
    { stdio: 'ignore' }
  );
  framePaths.push(pngPath);
});

// 3) 合成 GIF：每帧停留 0.9 秒，最后一帧多停 2 秒
const listPath = path.join(tmp, 'list.txt');
const last = framePaths.length - 1;
const entries = framePaths
  .map((p, i) => `file '${p.replace(/\\/g, '/')}'\nduration ${i === last ? 2.4 : 0.9}`)
  .join('\n');
fs.writeFileSync(listPath, `${entries}\nfile '${framePaths[last].replace(/\\/g, '/')}'\n`);

fs.mkdirSync(path.dirname(outPath), { recursive: true });
execFileSync(
  'ffmpeg',
  [
    '-y',
    '-f', 'concat',
    '-safe', '0',
    '-i', listPath,
    '-vf',
    'fps=12,scale=900:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=64[p];[b][p]paletteuse=dither=bayer:bayer_scale=3',
    '-loop', '0',
    outPath,
  ],
  { stdio: 'ignore' }
);

fs.rmSync(tmp, { recursive: true, force: true });
const kb = Math.round(fs.statSync(outPath).size / 1024);
console.log(`demo gif -> ${outPath} (${kb} KB, ${framePaths.length} frames)`);
