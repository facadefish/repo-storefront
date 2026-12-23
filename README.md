<p align="center">
  <img src="docs/images/icon.svg" alt="repo-storefront" width="96" height="96">
</p>

<h1 align="center">repo-storefront</h1>

<p align="center">
  <b>GitHub 仓库 SEO 与可发现性审计：给门面做一次体检，10 秒内看不懂的仓库，先修这里。</b><br>
  <sub>24 个可复算的检查项，七维 100 分。默认只读，不碰你的代码，也不替你改仓库。</sub>
</p>

<p align="center">
  <a href="./README.en.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <sub>也叫：GitHub 仓库 SEO · README SEO · 仓库可发现性审计 · repository discoverability audit</sub>
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-MIT-blue">
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D20-339933?logo=node.js&logoColor=white">
  <img alt="platform" src="https://img.shields.io/badge/platform-Windows%20%7C%20macOS%20%7C%20Linux-lightgrey">
  <img alt="checks" src="https://img.shields.io/badge/checks-24-informational">
  <img alt="read-only" src="https://img.shields.io/badge/default-read--only-success">
  <img alt="release" src="https://img.shields.io/github/v/release/facadefish/repo-storefront?color=success">
</p>

<p align="center">
  <img src="docs/images/hero.png" alt="终端里跑 storefront audit 的真实输出：七维得分、总分 94.5/100 A、三项优先修" width="880">
</p>

<p align="center"><sub>真实输出，非示意图。审计对象是 <a href="https://github.com/facadefish/foods-map">foods-map</a>，v0.1.1 实测。</sub></p>

<p align="center">
  <img src="docs/images/demo.gif" alt="审计过程的逐行揭示：仓库名、总分、七维条形、三项优先修" width="760">
</p>

<p align="center"><sub>一次完整审计约 3 秒，这里放慢到 12 秒。生成脚本在 <a href="./scripts/make-demo-gif.mjs"><code>scripts/make-demo-gif.mjs</code></a>，每次发版重新跑一遍，所以图不会过期。</sub></p>

<a id="toc"></a>

## 目录

| | | |
|:--|:--|:--|
| [为什么做这个](#why) | [七维评分](#rubric) | [快速开始](#quickstart) |
| [四条命令](#commands) | [改什么、怎么改](#fix) | [实测基准](#benchmark) |
| [常见问题](#faq) | [已知限制](#limits) | [开发](#dev) |
| [自审报告](#self-audit) | [开发](#dev) | [许可证](#license) |

<a id="why"></a>

## 为什么做这个

一个仓库没人用，通常不是代码差，而是门面漏了信息——也就是大家常说的 GitHub 仓库 SEO / 可发现性问题。这些漏洞在 GitHub 上都能直接看到：

| 原来的做法 | 装上之后 |
|:--|:--|
| 感觉「没人 star」，但不知道差在哪 | 24 项检查逐条给 evidence，指出具体缺什么 |
| 照着「SEO 技巧」改 topics、堆关键词 | 只改能验证的：描述长度、锚点、图片、双语 |
| 改完不知道有没有用 | 每次审计落一份 JSON 基线，四周后复测只看数字 |
| 用别的工具跑，结果每次不一样 | 纯函数评分，同样的仓库状态永远同样的分 |

这个工具的立场很窄：**只做「门面」，不碰「项目好不好」。** 一个满分的空壳仍然是空壳，
它只保证别人能在 10 秒内看懂你想让他看懂的东西。

<a id="rubric"></a>

## 七维评分

<p align="center">
  <img src="docs/images/rubric.png" alt="七个维度的权重：元数据 20、首屏 20、证据与素材 15、文档与双语 15、分发与可达性 10、可测量性 10、卫生与合规 10" width="820">
</p>

24 个检查项，每项都有明确判定依据、权重和改法。完整表格见 [`references/rubric.md`](references/rubric.md)。

几个设计取舍值得单独说：

- **元数据给 20 分，是最高的一档。** 搜索结果里只有标题 + 描述 + topics，这是唯一「不点进去也能看到」的位置。描述写成「一个基于 X 的 Y 工具」，等于放弃了这个位置。
- **可测量性单独占 10 分。** 市面上多数「优化」工具只给建议、不给基线，改完之后无法判断有没有用。这里强制记录 stars / forks / watchers 快照。
- **卫生与合规 10 分。** 泄密和过度承诺是最贵的错误，一次就够毁掉信任。工具会扫本机绝对路径、私钥块、常见 token 格式。

<a id="quickstart"></a>

## 快速开始

**要求**：Node 20+；审计远端仓库需要 [`gh`](https://cli.github.com/) 已登录；生成社交预览图 PNG 需要本机有 Chrome。

目前还没有发布到 npm registry，所以 `npx repo-storefront` 不可用。有两条可复制的路径：

**A. 用 npm 从 GitHub 打包安装**（装完有全局 `storefront` 命令，无需 npm 账号）

```bash
npm install -g https://github.com/facadefish/repo-storefront/tarball/main
storefront doctor
storefront audit owner/repo
```

这条命令直接下载 GitHub 的 tarball，不经过 npm registry；版本跟随 `main`。要固定版本就把 `main` 换成 tag，例如 `.../tarball/v0.1.1`。

**B. 从源码运行**（不安装，适合改代码；没有第三方依赖，clone 完就能用）

```bash
git clone https://github.com/facadefish/repo-storefront.git
cd repo-storefront
node bin/storefront.mjs doctor
node bin/storefront.mjs audit owner/repo
```

本地目录（能看到还没推送的改动，同时拉远端元数据）：

```bash
node bin/storefront.mjs audit . --slug owner/repo
```

输出：终端摘要 + 一份 Markdown 报告（默认落在 `./storefront-out/`）。

**发布清单（维护者）**：改 `package.json` 版本 → 提交 → `git tag vX.Y.Z && git push --tags` → `gh release create vX.Y.Z --notes-file ...` →（可选）`npm publish`，发布前先 `npm login` 并确认包名未被占用。当前只做到 Release，registry 未发布。

### 作为 agent skill 安装

仓库根目录的 `SKILL.md` 就是技能入口。想让 AI 助手（Claude Code、Codex、DeepSeek Harness 等）在你说「给这个仓库做 SEO」时自动用上它，把整个目录放进对应宿主的技能目录即可。以 DSH 为例：

```bash
git clone https://github.com/facadefish/repo-storefront.git ~/.dsh/skills/repo-storefront
node ~/.dsh/skills/repo-storefront/bin/storefront.mjs doctor
```

装好之后，技能里所有命令都用绝对路径调用（技能的工作目录是你的项目目录，不是技能目录）：

```bash
node ~/.dsh/skills/repo-storefront/bin/storefront.mjs audit owner/repo
```

`SKILL.md` 里写死了五条硬规则（只改文档不改代码、不编造、默认只读、不承诺因果、社交预览图必须手动上传），
所以它不会自作主张替你改仓库。

<a id="commands"></a>

## 四条命令

| 命令 | 做什么 | 会不会写东西 |
|:--|:--|:--|
| `audit <repo>` | 采集事实 → 评分 → 出报告 | 只写本地报告文件 |
| `plan <repo>` | 打印建议执行的 `gh` 命令 | **不执行任何命令** |
| `card <repo>` | 生成 1280×640 社交预览图 | 只写本地图片 |
| `doctor` | 检查 node / gh / chrome 是否就绪 | 不写 |

常用参数：

```bash
--json <file>       # 机器可读结果，用于复测 diff
--md <file>         # 指定 Markdown 报告路径
--out <dir>         # 输出目录（默认 ./storefront-out）
--slug owner/repo   # 本地目录审计时补充远端元数据
--quiet             # 只输出终端摘要
```

<a id="fix"></a>

## 改什么、怎么改

`audit` 之后拿到的待修清单，按「失分多 + 容易改」排序。三类改动：

**1. 仓库设置**（`plan` 会给命令，你自己跑）

- **description**：40–160 字符。前半句说「是什么」，后半句说「给谁 / 和同类差在哪」。超过 160 会被搜索结果截断。
- **topics**：8–20 个，混合领域词、技术词、场景词。语言类 topic 能进 GitHub 的语言筛选页，是最便宜的曝光位。堆到 20 个不会加分。
- **Release**：至少一个语义化 tag。有 Release 才能被徽章引用。

**2. README**（按 [`references/readme-template.md`](references/readme-template.md) 的骨架改）

首屏必须回答三件事：是什么、给谁、怎么装。锚点用显式 `<a id="x"></a>`——GitHub 自动生成的中文锚点会变成 `%E4%B8%BA...`，改名就断链。

**3. 社交预览图**（`card` 生成，**必须手动上传**）

```bash
node bin/storefront.mjs card owner/repo --out ./social
```

GitHub 没有设置 social preview 的 API，只有网页 Settings 里能传。任何声称「一条命令设好预览图」的工具都是假的。生成后打开仓库页 → Settings → Social preview → 上传 PNG。

<a id="benchmark"></a>

## 实测基准

<p align="center">
  <img src="docs/images/benchmark.png" alt="8 个真实仓库在同一把尺子下的得分，从 95.5 到 85" width="820">
</p>

这 8 个仓库都是本人维护的公开项目，分数是 v0.1.1 实测。分数分布在 85–95.5 之间，
说明这把尺子**区分度有限**——这批仓库的门面本来就都改过一遍。
拿它去量一个 topics 为 0、description 只有一句话的仓库，会掉到 50 以下（见下表 `torvalds/linux`）。

需要强调的是：**这些分数不代表项目质量，只代表门面完整度。** 排名不分先后，也没有「超过 X% 的仓库」这种说法——那种话术没有数据支撑。

### 拿别人的仓库试试（不是我改过的）

一把尺子只量自己改过的仓库，等于自证。下面这些是随机挑的知名仓库，一个没动过，直接跑：

| 仓库 | 分数 | 等级 | 卡在哪 |
| --- | --- | --- | --- |
| `vercel/next.js` | 77.5 | B | description 只有 19 字符；无快速开始命令；FAQ 与限制不显眼 |
| `denoland/deno` | 76 | B | 社交预览图仍是默认图；topics 仅 7 个；首屏缺徽章与显式目录 |
| `pytest-dev/pytest` | 71 | C | 无社交预览图；安装命令藏在文档里；首屏无显式锚点 |
| `microsoft/vscode` | 70 | C | description 只有 18 字符；无快速开始命令；缺 FAQ |
| `sindresorhus/awesome` | 68.5 | C | 首屏无徽章、无安装命令；缺 FAQ 与目录锚点 |
| `nodejs/node` | 64 | C | 首屏无图、无徽章；description 33 字符；无目录锚点 |
| `rust-lang/rust` | 61.5 | C | topics 仅 6 个；首屏无徽章；社交预览图仍是默认图 |
| `golang/go` | 57.5 | D | 首屏无徽章与锚点；无安装命令；description 27 字符 |
| `torvalds/linux` | 45 | D | 无 topics；首屏无图无徽章；无安装命令；README 是纯文本公告 |

**这些低分不是缺陷报告。** 它们暴露的是这把尺子的适用边界：它衡量的是「一个陌生人 10 秒内能不能判断该不该用你」，
所以对「产品型仓库」（有安装、有截图、有演示）友好，对「基础设施型仓库」（Linux、Go、Rust）天生不利——
后者的读者根本不是来「试用」的。用它之前先想清楚你的仓库属于哪一类；基础设施型仓库更该看的是元数据与首屏那几项，而不是总分。


<a id="faq"></a>

## 常见问题

**这能提升 GitHub 搜索排名吗？**
不承诺。GitHub 搜索是 Elasticsearch，push 即索引，没有可优化的「算法技巧」。能优化的只有文本内容本身：描述、topics、README 正文、文件名。这个工具做的就是把这些文本改完整。

**那「GEO / 让 AI 引用我」呢？**
同理，模型读到的是 README 纯文本。要做的就是把事实写成完整句子、给同义词、给明确的数字和边界。工具里没有「AI 优化」按钮，因为那件事本质上就是把话说清楚。

**为什么默认不自动改？**
仓库元数据是公开门面，一次误改的代价远高于省下的几次回车。`plan` 只打印命令，`audit` 只读。想批量改，你自己把命令贴进 shell，看得见每一条在做什么。

**分数 90 以上算好吗？**
90 分以上说明门面该有的都在：描述、topics、首屏定位、图片、安装命令。剩下的分数通常卡在「没有动图演示」「没有 CI」「没写分发渠道」「社交预览图没传」这类需要额外投入的项上。**不必追满分**——把时间拿去写一个 demo GIF，比把分数从 90 抠到 100 有用得多。

**支持私有仓库吗？**
支持。`gh` 已登录且有权限即可，评分规则一样。但社交预览图和 Release 相关检查在私有仓库上意义有限。

**会不会把我仓库里的东西传到什么地方？**
不会。所有请求只发往 GitHub 官方 API 和你自己的仓库页面。没有遥测、没有上报、没有云端评分。

<a id="limits"></a>

## 已知限制

- **只量门面，不量项目。** 代码质量、文档准确性、功能是否真的能用，这个工具一概不看。
- **og:image 检测依赖抓仓库页 HTML。** 网络失败时判为「未能读取」，与「没有设置」分开显示，但仍然会扣分。
- **语言归属靠文件名 + 正文占比。** 极少数「中文 README 里几乎没有汉字」的仓库会被误判。
- **24 项检查是经验规则，不是真理。** 比如「topics ≥ 8」对一个小型实验仓库可能过高；分数低不等于必须改。
- **没有 GUI。** 终端输出 + Markdown 报告，仅此而已。

<a id="dev"></a>

## 开发

```bash
git clone https://github.com/facadefish/repo-storefront.git
cd repo-storefront
npm test                  # 40 个测试，全部离线
node bin/storefront.mjs audit facadefish/repo-storefront
```

代码结构：

```
bin/storefront.mjs    命令编排（audit / plan / card / doctor）
src/collect.mjs       采集层：只抓事实，不做判断
src/score.mjs         评分引擎：纯函数，可离线测试
src/report.mjs        渲染：终端摘要 + Markdown 报告
src/card.mjs          社交预览图：SVG → Chrome 无头光栅化
references/           评分规则、README 模板、字段契约、8 仓库改造对照
tests/                评分、采集与 CLI 的回归测试（40 个用例）
```

分层的原因：判断逻辑必须能离线测。如果评分里掺了网络请求，同一个仓库跑两次会得到不同的分，
「两次审计的差值」这个用法就不成立了。

<a id="self-audit"></a>

## 自审报告（狗粮）

一个给仓库门面打分的工具，自己的门面必须经得起自己的尺子量。否则它说的每句话都不可信。

```bash
node bin/storefront.mjs audit facadefish/repo-storefront
```

当前结果：**100/100 A**。完整报告（含每一项的 evidence 与 fix）在 [`docs/facadefish__repo-storefront.audit.md`](docs/facadefish__repo-storefront.audit.md)，
每次发版重新生成、随代码一起提交，所以它不会是一张过期的截图。想自己复核，跑上面那条命令即可，分数不会因为谁来跑而不同。

满分不是「做对了什么特别的事」，而是 24 项检查恰好都能给出证据：

- **最后补上的是社交预览图**。上一版还差 5 分，图已经生成在 `social/repo-storefront-social-1280x640.png`，但 GitHub 没有设置它的 API，只能手动上传——现在已经传了。这一条也解释了工具为什么把「读不到」和「确认没设」分开：前者不该算成用户的错。
- **分发渠道**这一条靠的是 `npm install -g https://github.com/facadefish/repo-storefront/tarball/main`（实测可用）。没有发布到 npm registry，所以命令里写的是 GitHub tarball，而不是 `npx repo-storefront`。

顺带说明一件容易被误解的事：这 100 分不代表「项目比 85 分的仓库更好」。
它只说明这个仓库的门面把该说的事说全了。工具自己也得接受这条限定——**分数只衡量门面，不衡量项目质量**，一个满分的空壳仍然是空壳。

<a id="license"></a>

## 许可证

MIT · 见 [LICENSE](./LICENSE)。

## Star History

<a href="https://star-history.com/#facadefish/repo-storefront&Date">
  <img src="https://api.star-history.com/svg?repos=facadefish/repo-storefront&type=Date" alt="Star History" width="600">
</a>
