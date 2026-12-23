/**
 * score.mjs — 纯函数评分引擎。
 *
 * 职责边界：只接收「事实对象」（facts），不读网络、不读文件系统。
 * 为什么这样拆：评分规则是整个工具里最容易争议、最需要回归测试的部分。
 * 把它做成纯函数后，可以用 fixture 精确锁住每一条规则的边界
 * （例如 description 恰好 160 字符时必须判 pass 而不是 warn），
 * 而采集层的网络抖动永远不会污染分数。
 *
 * 评分哲学（与竞品的关键差异）：
 *   1. 只评「可核验的仓库事实」，不评主观美感；
 *   2. 每一项都给 evidence（从哪读到的）与 fix（怎么改），
 *      让人能自己复算，而不是相信一个黑箱数字；
 *   3. 分数是「门面完整度」，不是排名预测。工具必须在输出里
 *      明说这一点，避免变成另一种画大饼。
 */

/** 每个检查项的权重之和必须等于 100，见 RUBRIC_TOTAL。 */
export const RUBRIC_TOTAL = 100;

/** 七个维度。key 用于分组，weight 是维度内各项权重之和。 */
export const CATEGORIES = [
  { key: 'metadata', label: '元数据', weight: 20 },
  { key: 'firstScreen', label: '首屏', weight: 20 },
  { key: 'evidence', label: '证据与素材', weight: 15 },
  { key: 'docs', label: '文档与双语', weight: 15 },
  { key: 'distribution', label: '分发与可达性', weight: 10 },
  { key: 'measurable', label: '可测量性', weight: 10 },
  { key: 'hygiene', label: '卫生与合规', weight: 10 },
];

const GITHUB_DEFAULT_OG = 'opengraph.githubassets.com';

/**
 * topics 里先剔掉的通用词：它们几乎出现在任何仓库上，
 * 命中只能证明「你在 GitHub 上」，不能证明「别人搜得到你这个东西」。
 */
const TOPIC_STOPWORDS = new Set([
  'github', 'open-source', 'opensource', 'cli', 'api', 'nodejs', 'node', 'npm', 'pnpm',
  'typescript', 'javascript', 'python', 'vite', 'react', 'vue', 'web', 'app', 'application',
  'rust', 'rust-lang', 'go', 'golang', 'java', 'kotlin', 'ruby', 'php', 'csharp', 'dotnet',
  'cpp', 'c', 'html', 'css', 'swift', 'dart', 'scala', 'haskell', 'elixir', 'lua', 'perl', 'r',
  'library', 'framework', 'example', 'demo', 'tool', 'tools', 'package', 'hacktoberfest',
  'awesome',
]);

/**
 * 中英桥接表：中文描述 + 英文 topics 是最常见的组合，
 * 没有这张表，「水务」和 water 永远对不上，检查会变成对中文仓库的系统性误伤。
 * 只覆盖常见类别词；没收录的词按原文匹配，判 warn 时由人判断。
 */
const TOPIC_ALIASES = {
  seo: ['搜索优化', '搜索引擎优化'],
  wechat: ['微信'],
  wechat_mp: ['微信公众号'],
  map: ['地图'],
  water: ['水务', '水利'],
  food: ['美食', '食物'],
  xiaohongshu: ['小红书'],
  procurement: ['采购', '招标'],
  audit: ['审计'],
  skill: ['技能'],
  writing: ['写作'],
  'knowledge-base': ['知识库'],
  crawler: ['爬虫'],
  monitor: ['监控'],
  visualization: ['可视化'],
  typesetting: ['排版'],
  design: ['设计'],
  card: ['卡片', '海报'],
  agent: ['智能体'],
  workflow: ['工作流'],
  prompt: ['提示词'],
  llm: ['大模型'],
  static: ['静态'],
};

/** 判断描述长度：40–160 为最佳；1–39 偏短；161–350 会被摘要截断。 */
export function describeLengthVerdict(len) {
  if (len === 0) return 'fail';
  if (len < 40) return 'warn';
  if (len <= 160) return 'pass';
  if (len <= 350) return 'warn';
  return 'fail';
}

/** 从 Markdown 里抽出二级标题（用于判断目录/FAQ 是否存在）。 */
export function headings(markdown) {
  // 必须先剔除代码块：README 里 ```bash 下的 `# 安装` 是注释不是标题。
  // 不剔会把代码注释当成章节，进而把「有没有目录」判成有，属于假阳性。
  const withoutFences = String(markdown).replace(/^```[\s\S]*?^```/gm, '');
  const md = [...withoutFences.matchAll(/^(#{1,6})\s+(.+)$/gm)].map((m) => ({
    level: m[1].length,
    text: m[2].trim(),
  }));
  // reStructuredText 的下划线式标题（pytest、numpy 这类老项目的主文档是 .rst）：
  // 标题行 + 下一行等长的 ===/---/~~~。不认这种写法，它们会被判成「0 个标题」。
  const lines = withoutFences.split(/\r?\n/);
  for (let i = 0; i < lines.length - 1; i++) {
    const title = lines[i].trim();
    const under = lines[i + 1].trim();
    if (title && /^(=+|-+|~+|\^+)$/.test(under) && under.length >= title.length - 2) {
      md.push({ level: under[0] === '=' ? 1 : 2, text: title });
      i++;
    }
  }
  return md;
}

/** 是否包含显式 HTML 锚点（<a id="x"> 或 <a name="x">）。 */
export function hasExplicitAnchors(markdown) {
  return /<a\s+(?:id|name)\s*=/i.test(String(markdown));
}

/** 统计 README 引用的图片，返回 {src, alt} 列表。 */
export function images(markdown) {
  const out = [];
  const md = String(markdown);
  for (const m of md.matchAll(/!\[([^\]]*)\]\(([^)\s]+)[^)]*\)/g)) {
    out.push({ alt: m[1].trim(), src: m[2].trim() });
  }
  for (const m of md.matchAll(/<img\b[^>]*>/gi)) {
    const tag = m[0];
    const src = /\bsrc\s*=\s*["']([^"']+)["']/i.exec(tag);
    const alt = /\balt\s*=\s*["']([^"']*)["']/i.exec(tag);
    if (src) out.push({ alt: alt ? alt[1].trim() : '', src: src[1].trim() });
  }
  // RST 的 `.. image::` / `.. figure::` 指令，alt 写在随后的 `:alt:` 行里。
  for (const m of md.matchAll(/^\.\.\s+(?:image|figure)::\s*(\S+)([\s\S]{0,300}?)(?=\n\s*\n|\n\.\.|$)/gm)) {
    const alt = /:alt:\s*(.+)/.exec(m[2]);
    out.push({ alt: alt ? alt[1].trim() : '', src: m[1].trim() });
  }
  return out;
}

/** 是否含有演示类素材（gif / mp4 / 视频站点）。 */
export function hasDemo(markdown) {
  const md = String(markdown);
  return /\.gif\b/i.test(md) || /\.mp4\b/i.test(md) || /(youtube\.com|youtu\.be|bilibili\.com|asciinema\.org|vimeo\.com)/i.test(md);
}

/** 是否给出安装/上手命令。 */
export function hasInstallCommand(markdown) {
  const md = String(markdown);
  return /```[a-z]*\n[\s\S]*?(npm i|npm install|pnpm add|yarn add|pip install|uvx?|cargo install|go install|git clone|brew install|npx |docker run)/i.test(md);
}

/** 是否包含「已知限制」类诚实章节。 */
export function hasLimitations(markdown) {
  return /(已知限制|限制|局限性|limitations?|known issues?|caveats?|not supported|不支持)/i.test(String(markdown));
}

/** 是否包含 FAQ（至少 3 个问号）。 */
export function hasFaq(markdown) {
  const md = String(markdown);
  const q = (md.match(/[?？]/g) || []).length;
  const section = /(^|\n)#{2,3}\s*(FAQ|常见问题|问答|Questions)/i.test(md);
  return section && q >= 3;
}

/** 是否包含 Star History 或基线快照（可测量性信号）。 */
export function hasStarHistory(markdown) {
  const md = String(markdown);
  return /(star-history|starchart|star history|star 曲线|Star 增长)/i.test(md);
}

/** 敏感串扫描：本机绝对路径、私钥块、常见 token 形态。 */
export function scanSecrets(markdown) {
  const md = String(markdown);
  const hits = [];
  const rules = [
    // Windows 路径两种分隔符都常见（资源管理器复制出来是反斜杠，Git Bash / 文档里常写正斜杠），
    // 盘符和 Users 大小写也可能不同。macOS 那条用负向断言避开把 C:/Users/… 再算一次。
    [/[A-Za-z]:[\\/]+Users[\\/]+[^\\/\s]+/gi, 'Windows 用户目录绝对路径'],
    [/(?<![A-Za-z]:)\/Users\/[A-Za-z0-9._-]+\//g, 'macOS 用户目录绝对路径'],
    [/\/home\/[A-Za-z0-9._-]+\//g, 'Linux 用户目录绝对路径'],
    [/-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/g, '私钥块'],
    [/\bgh[pousr]_[A-Za-z0-9]{20,}/g, 'GitHub token'],
    [/\bsk-[A-Za-z0-9]{20,}/g, 'API key'],
    [/\bAKIA[0-9A-Z]{16}\b/g, 'AWS access key'],
  ];
  for (const [re, label] of rules) {
    const m = md.match(re);
    if (m) hits.push({ label, sample: m[0].slice(0, 40) });
  }
  return hits;
}

/**
 * 描述与 topics 的词重合。
 *
 * 判定方式：把 topics 拆成词（连字符/下划线/斜杠），去掉通用词，
 * 再看每个 topic 是否出现在 description 里（英文按整词或子串，
 * 中文按一张小的桥接表）。与仓库名完全同名的 topic 会被忽略——
 * 仓库名本来就是独立字段，拿它自证「描述里有搜索词」是循环论证。
 *
 * 这是启发式提示，不是判决：同义词、缩写、没收录的中文词都可能漏判。
 * 所以它只判 pass / warn，不判 fail，权重也只有 3。
 */
export function topicMatches({ name = '', description = '', topics = [] } = {}) {
  const text = String(description).toLowerCase();
  const tokens = new Set(text.split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean));
  const normalizedName = String(name).toLowerCase().replace(/[^a-z0-9\u4e00-\u9fff]/g, '');
  const considered = [];
  const matched = [];

  for (const raw of topics) {
    const topic = String(raw || '').toLowerCase().trim();
    if (!topic) continue;
    // 与仓库名同名（忽略连字符）的 topic 不参与：见上，循环论证。
    if (normalizedName && topic.replace(/[^a-z0-9\u4e00-\u9fff]/g, '') === normalizedName) continue;
    const parts = [...new Set([topic, ...topic.split(/[-_/]/)])]
      .map((p) => p.trim())
      .filter((p) => p.length >= 2 && !TOPIC_STOPWORDS.has(p));
    if (!parts.length) continue;
    considered.push(topic);
    const hit = parts.some((p) => {
      if (tokens.has(p)) return true;
      if (p.length >= 4 && text.includes(p)) return true;
      const aliases = TOPIC_ALIASES[p] || TOPIC_ALIASES[topic] || [];
      return aliases.some((a) => text.includes(a.toLowerCase()));
    });
    if (hit) matched.push(topic);
  }

  return { considered, matched };
}

/**
 * 主评分函数。
 * @param {object} facts 采集层产出的事实对象，字段见 references/facts-schema.md
 * @returns {{total:number, grade:string, categories:Array, checks:Array}}
 */
export function score(facts) {
  const checks = [];
  const add = (id, category, weight, verdict, title, evidence, fix) =>
    checks.push({ id, category, weight, verdict, title, evidence, fix });

  const repo = facts.repo || {};
  const readme = facts.readme || {};
  const zh = readme.zh || '';
  const en = readme.en || '';
  const main = zh || en; // 首屏、FAQ 等以主文档为准
  const desc = String(repo.description || '');
  const topics = Array.isArray(repo.topics) ? repo.topics : [];

  // ── 1. 元数据（20）────────────────────────────────────────────
  add(
    'desc-length',
    'metadata',
    5,
    describeLengthVerdict(desc.length),
    '仓库描述长度落在搜索摘要友好区间',
    desc ? `${desc.length} 字符：${desc.slice(0, 80)}${desc.length > 80 ? '…' : ''}` : 'description 为空',
    desc.length > 160
      ? '压到 160 字符内：前半句写「是什么 + 给谁」，后半句写技术栈或差异点。'
      : '补一句能独立成立的定位句（不要只写项目名）。'
  );

  const topicVerdict = topics.length >= 8 && topics.length <= 20 ? 'pass' : topics.length >= 4 ? 'warn' : 'fail';
  add(
    'topics-count',
    'metadata',
    6,
    topicVerdict,
    'topics 覆盖 8–20 个',
    `${topics.length} 个：${topics.slice(0, 12).join(', ')}${topics.length > 12 ? '…' : ''}`,
    '补足 8 个以上，但要与仓库真实相关（语言、领域、用法、生态）；堆无关词只会稀释匹配。'
  );

  // 描述与 topics 至少共享一个具体类别词：两边各说各话时，
  // 用户搜哪个词都可能落在空处（描述里没有 topic 的类别，或相反）。
  const overlap = topicMatches({
    name: repo.name || String(repo.fullName || '').split('/').pop(),
    description: desc,
    topics,
  });
  const overlapVerdict = overlap.considered.length === 0
    ? 'warn'
    : overlap.matched.length > 0 ? 'pass' : 'warn';
  add(
    'desc-topic-match',
    'metadata',
    3,
    overlapVerdict,
    '描述与 topics 共享具体类别词',
    topics.length === 0
      ? '没有 topics 可对照'
      : overlap.considered.length === 0
        ? `topics 只有通用词（${topics.slice(0, 6).join(', ')}），没有可对照的类别词`
        : overlap.matched.length > 0
          ? `命中 ${overlap.matched.length}/${overlap.considered.length} 个：${overlap.matched.slice(0, 5).join(', ')}`
          : `描述里没有出现任何 topic 词：${overlap.considered.slice(0, 6).join(', ')}${overlap.considered.length > 6 ? '…' : ''}`,
    '把用户会搜的那个类别词写进描述前半句（如 SEO、README、地图），不要只写比喻或口号；通用词（github、cli、语言名）不算。'
  );

  const hasHome = Boolean(repo.homepage);
  const hasRelease = Boolean(facts.release && facts.release.tag);
  add(
    'homepage-or-release',
    'metadata',
    3,
    hasHome || hasRelease ? 'pass' : 'warn',
    '有主页或正式 Release 作为落地页',
    hasHome ? `homepage: ${repo.homepage}` : hasRelease ? `release: ${facts.release.tag}` : '两者都没有',
    '至少建一个 Release（带说明），或把 homepage 指向在线演示。'
  );

  add(
    'license-recognized',
    'metadata',
    3,
    repo.license ? 'pass' : 'fail',
    '许可证被 GitHub 识别',
    repo.license ? `识别为 ${repo.license}` : 'licenseInfo 为 null（通常是版权行缺持有人）',
    '放标准 LICENSE 文件并补 `Copyright (c) 2026 <holder>`，GitHub 才能识别。'
  );

  // ── 2. 首屏（20）──────────────────────────────────────────────
  const head = main.split(/\r?\n/).slice(0, 40).join('\n');
  // 三处都算「首屏有视觉素材」：Markdown 图片、HTML <img>、RST 的 .. image:: 指令。
  const firstImgIdx = main.search(/!\[[^\]]*\]\(|<img\b|^\.\.\s+(?:image|figure)::/im);
  const firstImgLine = firstImgIdx >= 0 ? main.slice(0, firstImgIdx).split(/\r?\n/).length : -1;
  add(
    'first-screen-image',
    'firstScreen',
    5,
    firstImgLine >= 0 && firstImgLine <= 15 ? 'pass' : firstImgLine >= 0 ? 'warn' : 'fail',
    '首屏 15 行内出现视觉素材',
    firstImgLine > 0 ? `第一张图在第 ${firstImgLine} 行` : '全文没有图片',
    '把截图/封面放到标题下方，别让访客滚动才看到产品长什么样。'
  );

  const badgeCount = (head.match(/img\.shields\.io|badge\.svg|badges\.shields\.io|badge\.fury\.io/gi) || []).length;
  add(
    'first-screen-badges',
    'firstScreen',
    5,
    badgeCount >= 3 ? 'pass' : badgeCount >= 1 ? 'warn' : 'fail',
    '首屏有 3 枚以上徽章',
    `${badgeCount} 枚`,
    '至少给 License、平台/版本、CI 或 Release 三枚，让人不点进来就知道能不能用。'
  );

  // 首段定位句：先剥掉 HTML 标签、图片、表格行和分隔线，再看第一句真正的正文。
  // 很多仓库把标题和一句话放在 <p align="center"><b>…</b></p> 里，直接按行扫会误判成表格；
  // 也有仓库用 <h1> 重复项目名，剥标签后会变成 "repo-name"，必须连整块标题一起删掉。
  const plainLines = main
    .replace(/```[\s\S]*?```/g, '')
    .replace(/<h[1-6][^>]*>[\s\S]*?<\/h[1-6]>/gi, '')
    .replace(/<img\b[^>]*>/gi, '')
    // RST 指令行（.. image:: / .. figure:: / :alt:）不是正文，留着会变成定位句
    .replace(/^\.\.\s+(?:image|figure|note|warning|code-block)::.*$/gm, '')
    .split(/\r?\n/)
    .map((l) => l.replace(/<[^>]*>/g, '').trim())
    .filter(
      (l) =>
        l &&
        !l.startsWith('#') &&
        !l.startsWith('![') &&
        !l.startsWith('[![') &&
        !l.startsWith('|') &&
        // RST 指令的选项行（:target: / :alt: / :width:）属于图片元数据，不是正文
        !/^:[a-z-]+:/.test(l) &&
        !/^[-=*_]{3,}$/.test(l)
    );
  // 语言切换行（"English · 简体中文"）通常紧跟在标题后，长度短且含分隔符，不当定位句。
  const firstPara = plainLines.find((l) => l.length >= 20 && !/^[A-Za-z\u4e00-\u9fa5]+ · /.test(l)) || plainLines[0];
  add(
    'first-screen-pitch',
    'firstScreen',
    5,
    firstPara && firstPara.length >= 20 ? 'pass' : firstPara ? 'warn' : 'fail',
    '首段是一句能独立成立的定位句',
    firstPara ? `${firstPara.length} 字符：${firstPara.slice(0, 90)}${firstPara.length > 90 ? '…' : ''}` : '首段缺失',
    '用「给谁 + 解决什么 + 怎么做到」的一句话，不要用口号或项目名复述。'
  );

  add(
    'first-screen-toc',
    'firstScreen',
    5,
    hasExplicitAnchors(main) && headings(main).length >= 6 ? 'pass' : headings(main).length >= 6 ? 'warn' : 'fail',
    '有目录且锚点可跳',
    `${headings(main).length} 个标题，${hasExplicitAnchors(main) ? '含显式 <a id>' : '无显式锚点'}`,
    '加三列目录网格并配显式 <a id>，中英文标题不同也能跳到同一锚点。'
  );

  // ── 3. 证据与素材（15）────────────────────────────────────────
  const imgs = images(main);
  const withAlt = imgs.filter((i) => i.alt && i.alt.length >= 4).length;
  add(
    'evidence-images',
    'evidence',
    5,
    imgs.length >= 2 && withAlt >= 2 ? 'pass' : imgs.length >= 1 ? 'warn' : 'fail',
    '至少 2 张带 alt 的真实截图',
    `${imgs.length} 张图，其中 ${withAlt} 张有描述性 alt`,
    '截图要能看出产品在干什么；alt 写清场景（也是给搜索和读屏用的文本）。'
  );

  const og = String(facts.socialPreview?.ogImage || '');
  // 三态判定：custom 是事实上的好；default 是事实上的缺；unknown 是「没读到」。
  // unknown 判 warn 而不是 fail——网络失败不等于用户没做，报告里必须写清
  // 「未确认」，否则用户会被指去修一个可能已经正确的东西。
  const ogStatus =
    facts.socialPreview?.status ||
    (!og ? 'unknown' : og.includes(GITHUB_DEFAULT_OG) ? 'default' : 'custom');
  const customOg = ogStatus === 'custom';
  add(
    'evidence-social-preview',
    'evidence',
    5,
    customOg ? 'pass' : ogStatus === 'default' ? 'fail' : 'warn',
    '设置了自定义社交预览图',
    customOg
      ? `已自定义：${og.slice(0, 70)}…`
      : ogStatus === 'default'
        ? '仍是 GitHub 自动生成的默认图'
        : '未能读取 og:image（网络/代理），未确认是否已设置',
    '1280×640 的图放 Settings → Social preview（无 API，只能手动上传）。'
  );

  add(
    'evidence-demo',
    'evidence',
    5,
    hasDemo(main) ? 'pass' : 'warn',
    '有可动的演示（GIF/视频/终端录制）',
    hasDemo(main) ? 'README 中存在演示素材链接' : '只有静态截图',
    '加一段 20–40 秒的 GIF 或视频，展示「输入 → 结果」，比再多文字都有用。'
  );

  // ── 4. 文档与双语（15）────────────────────────────────────────
  // 双语的判定只认一件事：非中文读者能不能读懂。
  // 英文版存在 = 全球读者能读，给满分；只有中文版 = 全球读者被挡住，扣一半。
  // 反过来（只有英文、没有中文）不该扣分——绝大多数开源仓库就是英文的，
  // 拿「没有中文版」去扣分属于把作者的目标读者强加给项目，是这把尺子最容易
  // 变成偏见的地方。中文版仍然值得写，但它加分不加在「及格」上。
  add(
    'docs-bilingual',
    'docs',
    5,
    en ? 'pass' : 'warn',
    '有英文版（非中文读者能读）',
    en ? (zh ? '中英双版齐备' : '英文版（无中文版，全球读者可读）') : '只有中文版，非中文读者读不了',
    en
      ? '可选的加分项：再写一版中文，同骨架、同锚点 id，方便中文用户。'
      : '补一版英文 README（同锚点 id、首段用完整可索引的句子），否则一半读者在门口就返回了。'
  );

  add(
    'docs-faq',
    'docs',
    5,
    hasFaq(main) ? 'pass' : 'warn',
    '有 FAQ（≥3 个真实疑问）',
    hasFaq(main) ? '检测到 FAQ 章节与问句' : '没有 FAQ 或问句不足',
    '写用户真正会问的句子（要不要联网、要不要 key、会不会改我的文件），这也是长尾搜索的入口。'
  );

  add(
    'docs-quickstart',
    'docs',
    5,
    hasInstallCommand(main) ? 'pass' : 'fail',
    '有可直接复制的安装/上手命令',
    hasInstallCommand(main) ? '存在安装代码块' : '未找到安装命令',
    '给一条最短路径命令，并注明前置依赖与预期输出。'
  );

  // ── 5. 分发与可达性（10）──────────────────────────────────────
  add(
    'dist-release',
    'distribution',
    4,
    hasRelease ? 'pass' : 'warn',
    '有正式 Release',
    hasRelease ? `${facts.release.tag}（${facts.release.publishedAt?.slice(0, 10) || '无日期'}）` : '没有 Release',
    '打一个 tag 并写清「这版能干什么」，Release 页本身也是搜索入口。'
  );

  add(
    'dist-topics-language',
    'distribution',
    3,
    topics.some((t) => /(typescript|javascript|python|go|rust|java|nodejs|node)/i.test(t)) ? 'pass' : 'warn',
    'topics 里标了语言/生态',
    topics.length ? topics.join(', ') : '无 topics',
    '语言类 topic 能进入 GitHub 的语言筛选页，是最便宜的曝光位。'
  );

  add(
    'dist-channels',
    'distribution',
    3,
    facts.channels?.declared ? 'pass' : 'warn',
    'README 里给出分发/渠道说明或安装渠道',
    facts.channels?.declared ? `检测到：${facts.channels.sample}` : '未检测到包管理器/技能市场等分发渠道',
    '把「从哪装」写死（npm/PyPI/skills CLI/插件市场），并给发布清单。'
  );

  // ── 6. 可测量性（10）─────────────────────────────────────────
  add(
    'measure-baseline',
    'measurable',
    4,
    facts.metrics ? 'pass' : 'warn',
    '有可对比的基线数据',
    facts.metrics
      ? `${facts.metrics.stars}★ / ${facts.metrics.forks}⑂ / ${facts.metrics.watchers} watchers`
      : '未采集到指标',
    '审计时把 stars/forks/watchers 记进报告，四周后复测，只看变化不承诺因果。'
  );

  add(
    'measure-star-history',
    'measurable',
    3,
    hasStarHistory(main) ? 'pass' : 'warn',
    '有 Star History / 增长曲线位',
    hasStarHistory(main) ? '已存在' : '没有',
    '加一段 star-history 图；它同时是「有人在意」的社会证明。'
  );

  add(
    'measure-ci',
    'measurable',
    3,
    facts.ci === undefined ? 'warn' : facts.ci ? 'pass' : 'warn',
    '有 CI 或自动化检查',
    facts.ci === undefined ? '未能读取（API 失败）' : facts.ci ? `检测到 ${facts.ci}` : '没有工作流',
    '至少跑一次 lint/test；CI 徽章是首屏最便宜的可信度信号。'
  );

  // ── 7. 卫生与合规（10）───────────────────────────────────────
  const secretHits = scanSecrets(zh + '\n' + en);
  add(
    'hygiene-secrets',
    'hygiene',
    4,
    secretHits.length === 0 ? 'pass' : 'fail',
    'README 无本机路径/密钥泄漏',
    secretHits.length ? secretHits.map((h) => `${h.label}：${h.sample}`).join('；') : '未命中',
    '删掉绝对路径与任何 token；示例里用 <your-token> 占位。'
  );

  add(
    'hygiene-limitations',
    'hygiene',
    3,
    hasLimitations(main) ? 'pass' : 'warn',
    '写明已知限制',
    hasLimitations(main) ? '已声明' : '未声明',
    '主动写清不能做什么。对「半成品」来说，诚实是最强的转化率手段。'
  );

  add(
    'hygiene-license-match',
    'hygiene',
    3,
    facts.licenseMatch === true ? 'pass' : facts.licenseMatch === false ? 'fail' : 'warn',
    'LICENSE 与 package.json/元数据一致',
    facts.licenseMatch === true ? '一致' : facts.licenseMatch === false ? '不一致' : '无法判断',
    '统一许可证字段；不一致会让企业用户直接放弃。'
  );

  // ── 汇总 ─────────────────────────────────────────────────────
  const verdictValue = { pass: 1, warn: 0.5, fail: 0 };
  let total = 0;
  const categories = CATEGORIES.map((c) => {
    const items = checks.filter((x) => x.category === c.key);
    const earned = items.reduce((s, x) => s + x.weight * verdictValue[x.verdict], 0);
    const weight = items.reduce((s, x) => s + x.weight, 0);
    total += earned;
    return { ...c, weight, earned: Math.round(earned * 10) / 10, score: weight ? Math.round((earned / weight) * 100) : 0 };
  });

  const rounded = Math.round(total * 10) / 10;
  return { total: rounded, grade: gradeOf(rounded), categories, checks };
}

export function gradeOf(total) {
  if (total >= 90) return 'A';
  if (total >= 75) return 'B';
  if (total >= 60) return 'C';
  if (total >= 40) return 'D';
  return 'E';
}

/** 按「失分最多且最容易修」排序，输出可执行的改动清单。 */
export function prioritizedFixes(result) {
  const rank = { fail: 0, warn: 1, pass: 2 };
  return [...result.checks]
    .filter((c) => c.verdict !== 'pass')
    .sort((a, b) => rank[a.verdict] - rank[b.verdict] || b.weight - a.weight);
}
