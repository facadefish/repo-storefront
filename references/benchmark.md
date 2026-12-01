# 改造前后对照（8 个真实仓库，v0.1.1 / 24 项检查）

这份文件是「狗粮」的证据，不是宣传页。它回答一个问题：
**这套方法在真实仓库上，到底改动了什么、改完之后尺子量出多少分。**

## 先说清楚一件事：没有「改造前分数」

评分器是在这批仓库改完之后才写的。所以下表**没有改造前的分数**——
任何声称「改造前 42 分、改造后 94 分」的说法，都是拿今天的尺子去量一个已经消失的状态，
属于事后编造。表里「改造前」一栏只写**当时能核对的元数据事实**，逐条可从
`gh api repos/{owner}/{repo}` 的历史或当时的 PROGRESS 记录复现。

## 对照表

| 仓库 | 改造前的事实 | 改造后 | 主要动作 |
|:--|:--|--:|:--|
| foods-map | description 为空、topics 0、**没有 README**、无许可证、node_modules 被跟踪 | 94.5 A | 从零写中英双版 README；分拆许可（代码 MIT / 图文 CC BY-NC 4.0）；补 topics 12、description 75 字符；首次 Release |
| wx-md-publisher | topics 0、README 无目录无锚点、22 套主题未成表 | 94 A | 补 6 枚徽章、三列目录、22 套主题清单、导出管线说明；topics → 11 |
| xhs-card-studio | topics 8、README 单语、20 套模板无清单 | 95.5 A | 重写中英双版；补 20 套模板表与 6 张效果图；topics → 14 |
| dsh-use-kimi | topics 7、双语 README 已较完整、一处徽章语法写错 | 93 A | 修徽章语法；补 ai-coding / multi-agent；description 压到 127 字符 |
| rag-for-writing | topics 0、homepage 空、**零图片**、tag 有但无 Release | 91.5 A | 手绘架构图 SVG；重写中英双版；补 topics 12；把 tag 补成 Release |
| water-radar | topics 0、无流程图、venv 被跟踪 819 个文件、requirements 首行自引用 | 91.5 A | 补流程示意图与评分表；topics → 8；去跟踪 venv、修 requirements |
| prune-skill | topics 0、README 有媒体图但无目录/FAQ | 88 B | 补目录与 8 个锚点、5 枚徽章、FAQ；topics → 10 |
| ccgp-monitor | topics 0、description 声称的能力与代码不符（8 个核心模块是 156 B 占位） | 85 B | **不改代码，改说法**：README 首屏加 IMPORTANT 警告、逐模块标注状态、加 docs/STATUS.md 存证据；description 改写为 design-stage |

## 从这 8 个仓库学到的、写进工具规则的东西

每一条都对应一次真实的误判，不是凭空设计的：

1. **README 文件名不能只认 `README.md`。** 这 8 个里有 2 个用 `README.zh-CN.md` 作主文档。
   扩到第三方仓库后更明显：`readme.md`（awesome）、`README.rst`（pytest）、无扩展名 `README`（Linux）。
2. **og:image 抓取会因网络抖动误判。** 第一批审计里已上传预览图的仓库被标成「未设置」，
   加了重试与「未能读取」的独立状态才修好。
3. **代码块里的 `#` 不是标题。** 不先剥掉围栏代码块，`# npm install` 会被当成一级标题，
   目录检测直接错乱。
4. **双语不该单向扣分。** 最初规则是「只有英文版」也扣分，这等于要求全世界都写中文。
   现在只有「只有中文版」才扣——那是真的挡住了非中文读者。
5. **`plan` 输出必须能直接粘贴。** 第一版写 `storefront card ...`，用户机器上没 `npm link`
   就会 command not found。改成 `node bin/storefront.mjs card ...`。

## 分数怎么读

- 这 8 个都在 85–95.5，说明尺子在这批「已经改过一遍」的仓库上**区分度有限**。
- 拿它量没改过的仓库会掉到 50 以下（Linux 45 分，见 README 的第三方表格）。
- **分数低不等于项目差。** 基础设施型仓库（Linux、Go、Rust）天生低分，因为它们的读者不是来试用的。

## 复现方式

```bash
git clone https://github.com/facadefish/repo-storefront
cd repo-storefront
node bin/storefront.mjs audit facadefish/foods-map
node bin/storefront.mjs audit torvalds/linux      # 反例：45 D
```

同一份数据在 `docs/benchmark.json`，`scripts/make-docs-images.mjs` 用它生成 README 里的基准图。
