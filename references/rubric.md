# 评分规则（rubric）

总分 100，七个维度。每一项都是**可复算的**：同样的仓库状态，跑两次得到同样的分。
分数的用途是「找短板」和「复测对比」，不是排名预测——这一点必须对用户讲清楚。

## 维度与权重

| 维度 | 权重 | 它回答的问题 |
|:--|--:|:--|
| 元数据 metadata | 20 | 在搜索结果里那一行字，够不够让人点进来 |
| 首屏 firstScreen | 20 | 打开仓库 10 秒内，知不知道这是什么、给谁、怎么装 |
| 证据与素材 evidence | 15 | 有没有图、有没有动的东西、有没有社会证明 |
| 文档与双语 docs | 15 | 想深入的人能不能找到答案；非中文用户能不能读 |
| 分发与可达性 distribution | 10 | 有没有发布物、有没有安装入口 |
| 可测量性 measurable | 10 | 改动之后，能不能证明它有用 |
| 卫生与合规 hygiene | 10 | 有没有泄密、有没有过度承诺、许可证是否自洽 |

## 24 个检查项

| id | 权重 | 判定依据 | pass 的条件 |
|:--|--:|:--|:--|
| desc-length | 5 | GitHub description 字符数 | 40–160 字符 |
| topics-count | 6 | topics 数量 | ≥ 8 个 |
| desc-topic-match | 3 | 描述与 topics 的共同类别词 | 至少共享 1 个（通用词不计） |
| homepage-or-release | 3 | homepage 或 Release | 至少有一个 |
| license-recognized | 3 | GitHub licenseInfo | 被识别为标准许可证 |
| first-screen-image | 5 | 前 15 行内出现图片（Markdown / `<img>` / RST 指令） | 有 |
| first-screen-badges | 5 | 前 40 行内的 shields.io 徽章 | ≥ 3 枚 |
| first-screen-pitch | 5 | 前 20 行内的一句话定位 | 有且不是标题复读 |
| first-screen-toc | 5 | 目录/锚点 | 有显式 `<a id>` 且 ≥ 6 个标题 |
| evidence-images | 5 | README 内图片数 | ≥ 2 张且至少 2 张有描述性 alt |
| evidence-social-preview | 5 | 仓库页 og:image | 非 opengraph.githubassets.com |
| evidence-demo | 5 | GIF / mp4 / 终端录屏 / asciinema | 有 |
| docs-bilingual | 5 | 是否有英文版（非中文读者能读） | 有英文版即满分；只有中文版扣一半 |
| docs-faq | 5 | FAQ 小节 | 有 |
| docs-quickstart | 5 | 快速开始 + 可复制的安装命令 | 有 |
| dist-release | 4 | GitHub Release | 有 |
| dist-topics-language | 3 | topics 里含语言/生态 | 有 |
| dist-channels | 3 | README 写出包管理器/市场安装 | 有 |
| measure-baseline | 4 | 采集到 stars/forks/watchers | 有 |
| measure-star-history | 3 | star-history 图 | 有 |
| measure-ci | 3 | .github/workflows | 有 |
| hygiene-secrets | 4 | 绝对路径/私钥/token 扫描 | 0 命中 |
| hygiene-limitations | 3 | 已知限制小节 | 有 |
| hygiene-license-match | 3 | package.json license 与仓库许可证一致 | 一致 |

## 分级

| 分数 | 等级 | 含义 |
|:--|:--|:--|
| ≥ 90 | A | 门面完整，剩下的只是锦上添花 |
| 75–89 | B | 主体齐了，缺 1–2 个高价值项 |
| 60–74 | C | 能看懂，但缺证据或缺少分发 |
| 40–59 | D | 只有文档骨架 |
| < 40 | E | 基本没有门面 |

## 为什么这样定权重

- **元数据 20 分给得最多**：搜索结果里只有标题 + 描述 + topics，这是唯一「不点进去也能看到」的位置。
  其中 desc-length 从 8 降到 5，让出 3 分给 desc-topic-match：长度只是粗信号，
  「描述里有没有用户会搜的那个词」才是搜索词能不能对上的信号。
- **首屏与元数据同权**：点进来之后的 10 秒决定了要不要继续读。
- **可测量性单独占 10 分**：市面上多数「SEO 优化」工具只给建议、不给基线，导致改完之后无法判断有没有用。这里强制记录 stars/forks/watchers 快照。
- **卫生与合规 10 分**：泄密和过度承诺是最贵的错误，一次就够毁掉信任。

## 支持哪些 README 写法

门面检查的前提是「能把 README 读进来」。真实仓库的文件命名比想象中乱，
只认 `README.md` 会把很多仓库判成「没有 README」并给出 0 分。这里支持：

- 扩展名：`.md`、`.rst`、`.mdx`、`.markdown`、`.txt`，以及无扩展名的 `README`（Linux 内核）
- 大小写：`README.md` / `readme.md` / `Readme.md` 一律识别
- 语言变体：`README.en.md`、`README_EN.md`、`README.zh-CN.md`、`README.zh.md`、`README_zh.md`
- reStructuredText：下划线式标题（`====` / `----`）与 `.. image::` 指令都算

这几条不是锦上添花：`sindresorhus/awesome` 用的是 `readme.md`，`pytest` 用 `README.rst`，
`torvalds/linux` 用无扩展名的 `README`。不兼容它们，工具在真实世界里就有一半是瞎的。

## 已知边界（必须向用户说明）

1. 分数只衡量「门面」，不衡量「项目是否好用」。一个 95 分的空壳仍然是空壳。
2. 不预测 GitHub 搜索排名，也不保证被 AI 引用。GitHub 搜索是 Elasticsearch，push 即索引，行为不可外推。
3. og:image 检测依赖抓取仓库页 HTML；网络失败时判为「未能读取」，与「没有设置」区分显示。
4. topics 上限 20，堆到 20 个不会加分，只会稀释。
5. **对基础设施型仓库天然不利。** Linux、Go、Rust 的读者不是来「试用」的，它们缺安装命令、缺截图，
   不代表门面做得差。这类仓库请只看元数据与首屏两项，不要看总分。
6. **双语只朝一个方向扣分。** 只有英文版不扣分（这是开源常态），只有中文版才扣——
   否则等于要求全世界的仓库都写中文，那是偏见不是标准。
7. **「描述与 topics 词重合」是启发式，不是判决。** 通用词（github、cli、语言名）以及
   与仓库名同名的 topic 不计；中文描述靠一张约 20 项的小桥接表对上英文 topics，
   没收录的词会判 warn。它是提示「两边各说各话」，权重只有 3，且只判 pass / warn。
