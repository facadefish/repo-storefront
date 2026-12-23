/**
 * collect.mjs — 采集层。
 *
 * 职责边界：只负责「把仓库事实抓回来」，不做任何判断。
 * 所有「好/坏」的判断都在 src/score.mjs 里，这里一旦开始打分，
 * 规则就没法回归测试了（网络抖动会让分数漂移）。
 *
 * 两种数据源，优先级从高到低：
 *   1. local  —— 给一个本地目录，直接读 README / package.json / .github。
 *                这是最准的：能看到尚未推送的改动，也不受 API 限流。
 *   2. remote —— 给 owner/repo，走 `gh api`（复用已登录凭据，无需额外 token）。
 *
 * 为什么用 gh 而不是 fetch + PAT：本工具的使用者多半已经 gh auth login，
 * 复用凭据可以避免「再配一个 token」的摩擦；同时 gh 自带分页与限流处理。
 */

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

/** 运行 gh 命令并解析 JSON；失败返回 null 而不是抛错（采集要尽量容错）。 */
export function ghJson(args, { timeout = 30000 } = {}) {
  try {
    const out = execFileSync('gh', args, { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] });
    return JSON.parse(out);
  } catch {
    return null;
  }
}

/** 运行 gh 并返回纯文本（用于读 README 原文）。 */
export function ghText(args, { timeout = 30000 } = {}) {
  try {
    return execFileSync('gh', args, { encoding: 'utf8', timeout, stdio: ['ignore', 'pipe', 'pipe'] });
  } catch {
    return null;
  }
}

// 候选清单按「作者明确意图」排序，不是按常见度排序。
// 除 Markdown 外也收 .rst / .mdx：pytest、numpy 这类老项目主文档是 rst，
// 只认 .md 会把它们判成「没有 README」，进而给出 0 分。
const README_CANDIDATES = {
  zh: ['README.zh-CN.md', 'README.zh.md', 'README_zh.md', 'README.zh-CN.rst'],
  en: ['README.en.md', 'README_EN.md', 'README.en-US.md', 'README.en_US.md'],
  // 末尾的 'README'（无扩展名）是 Linux 内核这类老项目的写法，
  // 少了它 torvalds/linux 会被判成「没有 README」。
  main: ['README.md', 'README.rst', 'README.mdx', 'README.markdown', 'README.txt', 'README'],
};

/**
 * 从本地目录采集。
 * 关键决策：中英双版按「文件名约定」识别，不靠内容语言检测。
 * 因为中文 README 里常混大量英文术语，检测会误判；文件名才是作者的明确意图。
 */
export function collectLocal(dir, { repoSlug } = {}) {
  const root = resolve(dir);
  // 大小写不敏感地找文件：GitHub 上真实存在 `readme.md` / `Readme.md`
  // 这种写法（sindresorhus/awesome 就是 `readme.md`）。按名字硬匹配会
  // 直接判成「没有 README」，把满分仓库算成 0 分——这是最伤可信度的 bug。
  const entries = existsSync(root) ? readdirSync(root) : [];
  const lookup = new Map(entries.map((n) => [n.toLowerCase(), n]));
  const pick = (names) => {
    for (const n of names) {
      const real = lookup.get(n.toLowerCase());
      if (real) return { name: real, text: readFileSync(join(root, real), 'utf8') };
    }
    return null;
  };

  // 语言归属：先找显式变体文件（README.zh-CN.md / README.en.md），
  // 剩下的主 README.md 按正文语言归位。为什么不直接把 README.md 当中文：
  // 很多仓库主文件是英文、中文放在 README.zh-CN.md，写死会把双语仓库判成单语，
  // 进而让「双语」这一项永远不及格——这是最容易被误判的一项。
  const zhVariant = pick(README_CANDIDATES.zh);
  const enVariant = pick(README_CANDIDATES.en);
  const mainFile = pick(README_CANDIDATES.main);
  const readme = { zh: '', en: '', files: [] };
  if (zhVariant) {
    readme.zh = zhVariant.text;
    readme.files.push(zhVariant.name);
  }
  if (enVariant) {
    readme.en = enVariant.text;
    readme.files.push(enVariant.name);
  }
  if (mainFile) {
    readme.files.push(mainFile.name);
    const lang = detectLanguage(mainFile.text);
    if (lang === 'zh' && !readme.zh) readme.zh = mainFile.text;
    else if (lang === 'en' && !readme.en) readme.en = mainFile.text;
    else if (!readme.zh) readme.zh = mainFile.text;
    else if (!readme.en) readme.en = mainFile.text;
  }

  const pkgPath = join(root, 'package.json');
  const pkg = existsSync(pkgPath) ? safeJson(readFileSync(pkgPath, 'utf8')) : null;

  const workflowsDir = join(root, '.github', 'workflows');
  const workflows = existsSync(workflowsDir) ? readdirSync(workflowsDir).filter((f) => /\.ya?ml$/i.test(f)) : [];

  const licenseFiles = ['LICENSE', 'LICENSE.md', 'LICENSE.txt', 'COPYING'].filter((f) => existsSync(join(root, f)));

  return {
    source: 'local',
    root,
    slug: repoSlug || null,
    readme,
    pkg,
    workflows,
    licenseFiles,
  };
}

function safeJson(text) {
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

/** 读远端仓库的基础元数据（一次 API 调用拿齐，避免多次限流）。 */
export function collectRemoteMeta(slug) {
  return ghJson([
    'api',
    `repos/${slug}`,
    '--jq',
    '{name,full_name,description,topics,homepage,license:.license.spdx_id,stars:.stargazers_count,forks:.forks_count,watchers:.subscribers_count,defaultBranch:.default_branch,pushedAt:.pushed_at,archived,size,openIssues:.open_issues_count}',
  ]);
}

/**
 * 读远端仓库根目录的文件名清单（一次 API 调用）。
 *
 * 为什么需要它：README 的真实文件名不一定是 `README.md`——大量仓库用
 * `readme.md`、`Readme.md`、`README.rst`。只按固定名字去问 API，会让
 * 「有 README 但大小写不同」的仓库被判成没有 README，分数直接掉到 0。
 * 先拿清单再大小写不敏感地匹配，才是「以仓库事实为准」。
 */
export function collectRemoteRootNames(slug) {
  const list = ghJson(['api', `repos/${slug}/contents`, '--jq', '[.[].name]']);
  return Array.isArray(list) ? list : null;
}

/** 读远端 README 原文；gh api 对不存在的文件返回 404，这里降级为 null。 */
export function collectRemoteReadme(slug, filename) {
  const raw = ghText(['api', `repos/${slug}/contents/${filename}`, '-H', 'Accept: application/vnd.github.raw']);
  return raw && raw.trim() ? raw : null;
}

/** 读最新 Release；没有则 null。 */
export function collectRelease(slug) {
  return ghJson(['api', `repos/${slug}/releases/latest`, '--jq', '{tag:.tag_name,publishedAt:.published_at,name}']);
}

/**
 * 远端仓库是否配了 GitHub Actions 工作流。
 *
 * 为什么远端审计也要查：CI 徽章和「有自动化」是首屏可信度的一部分，
 * 只查本地目录会让「远程审计自己的仓库」出现假的 warn（本地能读到
 * .github/workflows，远端拿不到文件系统）。这里直接问 API。
 *
 * 返回值刻意分三态：找不到目录返回 ''（确实没有），API 失败返回
 * undefined（无法判断）。评分层把「没有」和「读不到」分开算，
 * 否则网络抖动又会被记成仓库缺陷。
 */
export function collectRemoteWorkflows(slug) {
  const list = ghJson(['api', `repos/${slug}/contents/.github/workflows`, '--jq', '[.[].name]']);
  if (!Array.isArray(list)) return undefined;
  const yml = list.filter((n) => /\.ya?ml$/i.test(n));
  return yml.length ? `.github/workflows/${yml[0]}` : '';
}

/**
 * 读仓库页面的 og:image，判断社交预览是否被自定义。
 *
 * 为什么不用 API：GitHub 没有开放 social preview 的读写接口，
 * 唯一可靠信号就是仓库 HTML 里的 og:image —— 默认值时指向
 * opengraph.githubassets.com（自动生成图），自定义后指向
 * repository-images.githubusercontent.com。这个差异是稳定可判的。
 */
export function collectSocialPreview(slug, { timeout = 45000, attempts = 2 } = {}) {
  // gh api 拿不到渲染后的 HTML，改用 curl 直接取仓库页。
  // 为什么要重试：仓库页体积约 350 KB，走代理时偶尔会超过单次超时；
  // 一次超时就把「已自定义预览图」判成 fail，属于把网络抖动当成事实错误。
  // 重试仍失败时返回 null，由评分层判为「未能读取」而不是「没有」。
  const url = `https://github.com/${slug}`;
  for (let i = 0; i < attempts; i++) {
    try {
      const out = execFileSync(
        'curl',
        [
          '-sL',
          '--compressed',
          // 交给 curl 自己重试：比在外层循环里重开进程更省，也能吃掉瞬时的连接重置
          '--retry',
          '3',
          '--retry-all-errors',
          '--retry-delay',
          '1',
          '--max-time',
          String(Math.ceil(timeout / 1000)),
          '-A',
          'Mozilla/5.0',
          url,
        ],
        { encoding: 'utf8', timeout: timeout + 5000, stdio: ['ignore', 'pipe', 'pipe'], maxBuffer: 16 * 1024 * 1024 }
      );
      const m = /property="og:image"\s+content="([^"]+)"/.exec(out);
      if (m) {
        // 三态：自定义 / GitHub 默认 / 读不到。前两者是事实，最后一种是未知。
        // 为什么不把「读不到」当 fail：代理抖动很常见，把它算成「没设置」
        // 会让用户去改一个本来就正确的地方——这是审计工具最不该犯的错。
        const ogImage = m[1];
        return { ogImage, status: ogImage.includes('opengraph.githubassets.com') ? 'default' : 'custom' };
      }
    } catch {
      /* 重试 */
    }
  }
  return { ogImage: null, status: 'unknown' };
}

/**
 * 从 README 文本里判断是否给出了可执行的分发渠道。
 *
 * 为什么要逐行过滤否定句：README 里写「npx repo-storefront 不可用」是
 * 一句诚实的提醒，但正则只看到 `npx repo-storefront` 就会判定「有渠道」——
 * 工具会因此给自己发一张假证书。否定句必须先剔掉，再找安装命令。
 */
export function detectChannel(text) {
  const NEGATION =
    /不可用|未发布|尚未发布|没有发布|还没发布|不提供|暂无|not (?:yet )?(?:available|published)|no npm (?:release|package)|does(?: not|n't) work|isn't published|not on npm/i;
  const INSTALL =
    /(npx\s+(?:skills\s+add\s+)?[@a-z0-9][\w@/.-]*|npm\s+(?:i|install)\s+(?:-g|--global|https?:\/\/)|pip\s+install|uvx?\s|brew\s+install|cargo\s+install|go\s+install|plugin\s+marketplace\s+add|claude\s+plugin\s+install|gh\s+extension\s+install)/i;
  const lines = String(text || '')
    .split('\n')
    .filter((line) => !NEGATION.test(line));
  const hit = INSTALL.exec(lines.join('\n'));
  return hit ? { declared: true, sample: hit[0].trim() } : { declared: false, sample: '' };
}

/**
 * 组装完整 facts 对象。
 * 这是采集层的唯一出口，字段契约见 references/facts-schema.md。
 */
export function collect({ slug, dir } = {}) {
  const facts = {
    repo: {},
    readme: { zh: '', en: '', files: [] },
    release: null,
    ci: null,
    socialPreview: { ogImage: null },
    metrics: null,
    channels: { declared: false, sample: '' },
    licenseMatch: null,
    collectedAt: new Date().toISOString(),
  };

  if (dir) {
    const local = collectLocal(dir, { repoSlug: slug });
    facts.source = 'local';
    facts.root = local.root;
    facts.readme = local.readme;
    facts.ci = local.workflows.length ? `.github/workflows/${local.workflows[0]}` : null;
    if (local.pkg) {
      facts.repo.description = local.pkg.description || '';
      facts.repo.topics = Array.isArray(local.pkg.keywords) ? local.pkg.keywords : [];
      facts.repo.homepage = local.pkg.homepage || '';
      facts.repo.license = local.pkg.license || null;
      facts.repo.name = local.pkg.name || '';
      facts.pkg = { name: local.pkg.name, license: local.pkg.license, repository: local.pkg.repository };
    }
    facts.licenseFiles = local.licenseFiles;
  }

  if (slug) {
    const meta = collectRemoteMeta(slug);
    if (meta) {
      // 远端元数据覆盖本地 package.json 的推断值：搜索看到的是远端那份
      facts.repo = {
        name: meta.name,
        fullName: meta.full_name,
        description: meta.description || '',
        topics: meta.topics || [],
        homepage: meta.homepage || '',
        license: meta.license || null,
        archived: meta.archived,
      };
      facts.metrics = { stars: meta.stars, forks: meta.forks, watchers: meta.watchers, openIssues: meta.openIssues };
      facts.pushedAt = meta.pushedAt;
      facts.sizeKb = meta.size;

      // 许可证一致性：package.json 的 license 字段 vs GitHub 识别结果
      // 一致性判断放在读完远端 package.json 之后（见下方），这里只占位

    }
    // 远端也读一次 package.json：否则「许可证一致性」在纯远端审计里永远
    // 是「无法判断」，同一个仓库本地审计和远端审计会给出不同的分——
    // 这会让「两次审计的差值」失去意义。
    if (!facts.pkg) {
      const rawPkg = collectRemoteReadme(slug, 'package.json');
      const parsed = rawPkg ? safeJson(rawPkg) : null;
      if (parsed) facts.pkg = { name: parsed.name, license: parsed.license, repository: parsed.repository };
    }

    // 一致性判断：两边都有才判断，缺任一边保持 null（未知），不猜。
    const pkgLicense = facts.pkg?.license ? String(facts.pkg.license) : null;
    if (pkgLicense && facts.repo.license) {
      facts.licenseMatch = normalizeLicense(pkgLicense) === normalizeLicense(facts.repo.license);
    }

    facts.release = collectRelease(slug);
    facts.socialPreview = collectSocialPreview(slug);
    facts.ci = collectRemoteWorkflows(slug);

    // 远端 README 的中英归属：先按文件名约定取变体，再用剩余那份
    // 主 README 补空缺。为什么不直接「README.md 就是中文」：很多仓库
    // 主文件是英文、中文放在 README.zh-CN.md，写死会把它判成单语。
    // 先拿根目录清单，再按大小写不敏感的名字去取：见 collectRemoteRootNames 的注释。
    const rootNames = collectRemoteRootNames(slug) || [];
    const nameMap = new Map(rootNames.map((n) => [n.toLowerCase(), n]));
    const remotePick = (candidates) => {
      for (const c of candidates) {
        const real = nameMap.get(c.toLowerCase());
        if (real) {
          const t = collectRemoteReadme(slug, real);
          if (t) return { name: real, text: t };
        }
      }
      return null;
    };

    const remoteFiles = [];
    const enPick = remotePick(README_CANDIDATES.en);
    if (enPick) {
      facts.readme.en = enPick.text;
      remoteFiles.push(enPick.name);
    }
    const zhPick = remotePick(['README.zh-CN.md', 'README.zh.md', 'README_zh.md']);
    if (zhPick) {
      facts.readme.zh = zhPick.text;
      remoteFiles.push(zhPick.name);
    }
    const mainPick = remotePick(README_CANDIDATES.main);
    const mainReadme = mainPick ? mainPick.text : null;
    if (mainReadme) {
      remoteFiles.push(mainPick.name);
      // 主文件落到还没被占用的那个语言位；两边都空时按正文判断
      const lang = detectLanguage(mainReadme);
      if (lang === 'zh' && !facts.readme.zh) facts.readme.zh = mainReadme;
      else if (lang === 'en' && !facts.readme.en) facts.readme.en = mainReadme;
      else if (!facts.readme.zh) facts.readme.zh = mainReadme;
      else if (!facts.readme.en) facts.readme.en = mainReadme;
    }
    facts.readme.files = [...new Set([...(facts.readme.files || []), ...remoteFiles])];
  }

  // 渠道声明：安装方式里出现包管理器/技能市场即视为「有分发入口」
  facts.channels = detectChannel(`${facts.readme.zh}\n${facts.readme.en}`);

  return facts;
}

/**
 * 粗判 README 正文语言：数中日韩字符占比。
 *
 * 为什么用占比而不是「出现任意中文就算中文」：中文 README 里常夹
 * 大量英文术语与代码，只要出现一个汉字就判中文会把英文版误判。
 * 这里以 3% 为界，实测能区分中英主文档，又不会因为少量汉字翻车。
 */
export function detectLanguage(text) {
  const s = String(text || '');
  if (!s) return 'unknown';
  const cjk = (s.match(/[\u4e00-\u9fff]/g) || []).length;
  const latin = (s.match(/[A-Za-z]/g) || []).length;
  if (cjk === 0) return 'en';
  // 密度 = 汉字占「汉字 + 拉丁字母/4」的比例（一个汉字约抵四个字母的篇幅）。
  const density = cjk / (cjk + latin / 4);
  // 短文本（标题、一行说明）里夹一两个汉字不能算中文文档：
  // 英文 README 提到「工具」「插件」是常态，只看密度会把它判成中文。
  // 因此对短文本要求更高的密度，长文本才用 3% 这个宽松阈值。
  if (cjk >= 30) return density > 0.03 ? 'zh' : 'en';
  return density > 0.15 ? 'zh' : 'en';
}

/**
 * 把许可证写法归一成同一个键。
 *
 * 不能只做 `MIT` ↔ `MIT License`：GitHub API 的 `license.spdx_id` 是 `Apache-2.0`，
 * 而 package.json 里常见的写法是 `Apache License 2.0`、`The MIT License`、
 * `GPL-3.0-or-later`。它们是同一份许可证，旧归一化却判不一致
 * （hygiene-license-match 误 FAIL）。这里按词去掉 the/license/version
 * 和 -or-later/-only 后缀，再把常见全称映射到 SPDX 短名家族。
 */
export function normalizeLicense(v) {
  let s = String(v)
    .toLowerCase()
    .replace(/[-_,()]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  s = s
    .replace(/\b(?:the|license|licence|version)\b/g, ' ')
    .replace(/\b(?:or\s+later|only)\b/g, ' ')
    .replace(/v(?=\d)/g, '')
    .replace(/\s+/g, '');
  return s
    .replace(/^gnuaffero(?:generalpublic)?/, 'agpl')
    .replace(/^gnugeneralpublic/, 'gpl')
    .replace(/^gnugpl/, 'gpl')
    .replace(/^gnulesser(?:generalpublic)?/, 'lgpl')
    .replace(/^mozillapublic/, 'mpl')
    .replace(/^apachesoftware/, 'apache')
    .replace(/\.0$/, '');
}
