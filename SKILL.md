---
name: repo-storefront
description: 审计并改造 GitHub 仓库的对外门面（description、topics、README 首屏、双语文档、社交预览图、Release），让仓库在 GitHub 搜索、Google 结果和 AI 回答里被正确理解和引用。当用户说「给这个仓库做 SEO」「README 没人看」「仓库没曝光」「帮我写 README」「加 topics」「做个社交预览图」「AI 搜不到我的项目」时使用。
---

# repo-storefront

把「别人能不能在 10 秒内看懂你这个仓库」变成一件可测量、可复算的事。

> **路径约定（先读）**：下文用 `$SF` 指代 `node "<本技能目录的绝对路径>/bin/storefront.mjs"`。
> 技能被加载后，DSH 的工作目录是**用户的项目目录**，不是技能目录。
> 所以下面的命令都要写成 `node "<技能目录>/bin/storefront.mjs" audit owner/repo`，
> 直接敲 `node bin/storefront.mjs` 只会报 Cannot find module。
> 技能目录通常在 `~/.dsh/skills/repo-storefront`（Windows：`C:\Users\<你>\.dsh\skills\repo-storefront`）。

## 这个技能解决什么

一个仓库做得好但没人用，通常不是因为代码差，而是因为门面漏了信息：
搜索结果里那行描述是空的、topics 是零个、README 首屏是徽章墙、没有一张图、
非中文用户点进来读不懂。这些问题每一条都能修，而且大部分半小时内能修完。

## 什么时候用

- 用户要把一个仓库「推出去」：发布前、写进简历前、投 HN/Reddit 前
- 用户抱怨「没人 star」「没人用」「搜不到」
- 用户要给已有 README 做体检
- 用户要生成社交预览图（1280×640）

**不适用**：用户想要刷星、想要「保证上首页」、想要伪造下载量。直接说明做不到，并解释原因。

## 硬规则（违反就不要继续）

1. **只改文档与仓库设置，不改业务代码。** 允许：README*.md、LICENSE、docs/、.github/、
   package.json 的 keywords/description/repository 字段。其他一律先问。
2. **不编造。** 没有的数据不写数字；没验证的功能标「未验证」；不写本机绝对路径、
   账号昵称、token、真实额度、客户名、内部地址。
3. **默认只读。** 审计阶段不写任何文件、不改任何仓库设置。要写要改，逐项跟用户确认。
4. **不承诺因果。** 可以说「这样改之后被点开的概率更高」，不能说「这样改 star 会涨 30%」。
5. **社交预览图无法通过 API 设置。** 生成后必须告诉用户手动上传，不要假装能自动化。

## 工作流

### 第 0 步：确认目标与边界

```bash
$SF doctor      # node / gh / chrome 是否就绪
```

问清三件事：要改哪个仓库、能不能改仓库设置（需要 `gh` 写权限）、有没有不能碰的文件。

### 第 1 步：体检（只读）

```bash
# 远端仓库
$SF audit owner/repo

# 本地目录（能看到未推送的改动）+ 远端元数据
$SF audit . --slug owner/repo
```

输出：七维分数 + 待修清单（按「影响 ÷ 成本」排序）+ Markdown 报告。
评分规则见 `references/rubric.md`，每项都给了 evidence 与 fix。

**先读待修清单，不要急着改。** 高权重项（description、首屏定位、图片）优先，
低权重项（star history、CI 徽章）可以留到最后。

### 第 2 步：改 README

按 `references/readme-template.md` 的骨架写。三条必须满足：

1. **首屏 10 秒**：图标 → 名字 → 一句话定位 → 一句话差别 → 语言切换 → 5–7 枚徽章 → 一张真实截图（带 `<sub>` 说明版本与场景）。
2. **显式锚点**：`<a id="why"></a>`，不要依赖 GitHub 自动生成的中文锚点。
3. **英文版必须写**（全球读者的门槛），中文版按目标读者决定；两版同骨架同锚点，首段用完整可索引的句子，不要机翻腔。

写完自查：

```bash
$SF audit . --slug owner/repo   # 分数应该上升
```

### 第 3 步：改仓库设置

```bash
$SF plan owner/repo   # 只打印建议命令，不执行
```

拿到命令后自己决定跑不跑。要点：

- **description**：40–160 字符，前半句说「是什么」，后半句说「给谁/差别」。
  超过 160 会被搜索结果截断，低于 40 浪费了最贵的展示位。
- **topics**：8–20 个。混合三类：领域词（`water`）、技术词（`python`）、场景词（`agent-skill`）。
  语言类 topic 能进 GitHub 的语言筛选页，是最便宜的曝光位。堆到 20 个不会加分。
- **homepage**：指向在线 demo 或最新 Release，两者都没有就指向 README 锚点。
- **Release**：至少一个，tag 用语义化版本。有 Release 才能被 `img.shields.io/github/v/release` 引用。

### 第 4 步：社交预览图

```bash
$SF card owner/repo --out ./social
```

生成 1280×640 的 SVG + PNG。卡片内容全部来自仓库事实（名称、描述、topics、许可证），
不会编造。然后**必须**提醒用户：

> GitHub 没有设置 social preview 的 API。请打开仓库页 → Settings → Social preview → 上传这张 PNG。

验证是否生效（用户上传后）：

```bash
$SF audit owner/repo --json /tmp/a.json
# facts.socialPreview.ogImage 应指向 repository-images.githubusercontent.com
```

### 第 5 步：记录基线

把 `--json` 的产物存进仓库（例如 `docs/storefront-baseline.json`），四周后复测同一命令，
只看 `metrics` 的变化。**只报数字，不解释因果**——增长可能来自任何渠道。

## 判定标准：什么样的门面算合格

| 维度 | 及格线 |
|:--|:--|
| description | 40–160 字符，含核心关键词 |
| topics | ≥ 8 个，含至少一个语言/生态词 |
| README 首屏 | 有图、有定位句、有目录、徽章 5–7 枚 |
| 图片 | ≥ 3 张，每张有说明 |
| 双语 | 必须有英文版（全球读者能读）；有中文版更好，锚点 id 一致 |
| 分发 | 有 Release 或在线 demo，README 写清「从哪装」 |
| 卫生 | 无本机路径/密钥；有「已知限制」小节 |

总分 ≥ 90（A）算合格；75–89（B）说明缺 1–2 个高价值项。

## 常见坑

| 坑 | 后果 | 避法 |
|:--|:--|:--|
| 中文锚点 | 被编码成 `%E4%B8%BA...`，改名即断 | 显式 `<a id>` |
| 徽章墙 | 定位句被挤到首屏外 | 5–7 枚，只留可信度相关 |
| 描述写成「一个基于 X 的 Y 工具」 | 没有信息量，没人点 | 写「替谁省掉了哪一步」 |
| 英文版机翻 | 搜英文的人读到译文腔就关掉 | 首段用英文重写 |
| 堆 topics 到 20 个 | 稀释相关性，不加分 | 8–12 个精准的 |
| 把 star 数当效果证明 | 增长来自渠道，不来自 README | 只报基线变化 |
| 声称「能提升排名」 | 无法验证，且 GitHub 搜索是 push 即索引 | 只承诺「门面完整度」 |

## 为什么这些规则成立（写给会追问的人）

- **GitHub 搜索是 Elasticsearch，push 即索引。** 所以「SEO 技巧」在这里基本无效，
  能优化的只有**文本内容本身**：description、topics、README 正文、文件名。
  任何声称能「优化 GitHub 搜索算法」的说法都是在卖玄学。
- **AI 引用（GEO）同理。** 模型读到的是 README 纯文本。所以要做的是：把事实写成
  完整句子、给同义词、给明确的数字和边界。不要写成关键词堆。
- **社交预览图的价值在于分享出去那一刻。** 别人把链接发到群里、Twitter、Slack，
  展开的就是这张图。默认图是灰底文字，自定义图是唯一一次「不看 README 也能说服人」的机会。
- **双语不是为了好看。** 中文 README 在英文搜索里几乎没有召回；反过来，只写英文会丢掉中文用户。
  两份文件的锚点 id 一致，是为了让外部链接能同时指向两种语言。

## 参考文件

- `references/rubric.md` — 23 个检查项的判定依据与权重理由
- `references/readme-template.md` — 中英双版骨架，直接复制改
- `references/facts-schema.md` — 采集层字段契约
- `references/benchmark.md` — 8 个真实仓库的改造事实对照（含「为什么没有改造前分数」的说明）
