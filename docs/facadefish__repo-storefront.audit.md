# 仓库门面审计：facadefish/repo-storefront

**总分 95 / 100（A 级）** · 采集时间 2026-12-01 05:37:23 · 数据源 GitHub API

> 这个分数衡量的是「门面完整度」——别人能否在 10 秒内看懂你做了什么、能不能用、值不值得信。它不预测排名，也不保证被 AI 引用。

## 分维度得分

| 维度 | 得分 | 权重 | 一句话 |
|:--|:--|:--|:--|
| 元数据 | 100% | 20 | 全部通过 |
| 首屏 | 100% | 20 | 全部通过 |
| 证据与素材 | 67% | 15 | 1 项待修 |
| 文档与双语 | 100% | 15 | 全部通过 |
| 分发与可达性 | 100% | 10 | 全部通过 |
| 可测量性 | 100% | 10 | 全部通过 |
| 卫生与合规 | 100% | 10 | 全部通过 |

## 待修清单（按影响与成本排序）

### 1. ❌ 设置了自定义社交预览图（-5 分）

- 现状：仍是 GitHub 自动生成的默认图
- 改法：1280×640 的图放 Settings → Social preview（无 API，只能手动上传）。

## 全部检查项

| 结果 | 检查项 | 现状 |
|:--|:--|:--|
| ✅ | 仓库描述长度落在搜索摘要友好区间 | 55 字符：审计并重写 GitHub 仓库门面：7 维评分、双语 README、元数据与社交预览图，输出可复现的改动清单。 |
| ✅ | topics 覆盖 8–20 个 | 12 个：agent-skill, audit, cli, developer-marketing, discoverability, geo, github, nodejs, open-source, readme, seo, typescript |
| ✅ | 有主页或正式 Release 作为落地页 | release: v0.1.0 |
| ✅ | 许可证被 GitHub 识别 | 识别为 MIT |
| ✅ | 首屏 15 行内出现视觉素材 | 第一张图在第 2 行 |
| ✅ | 首屏有 3 枚以上徽章 | 6 枚 |
| ✅ | 首段是一句能独立成立的定位句 | 36 字符：给 GitHub 仓库做一次门面体检：10 秒内看不懂的仓库，先修这里。 |
| ✅ | 有目录且锚点可跳 | 15 个标题，含显式 <a id> |
| ✅ | 至少 2 张带 alt 的真实截图 | 12 张图，其中 12 张有描述性 alt |
| ❌ | 设置了自定义社交预览图 | 仍是 GitHub 自动生成的默认图 |
| ✅ | 有可动的演示（GIF/视频/终端录制） | README 中存在演示素材链接 |
| ✅ | 有英文版（非中文读者能读） | 中英双版齐备 |
| ✅ | 有 FAQ（≥3 个真实疑问） | 检测到 FAQ 章节与问句 |
| ✅ | 有可直接复制的安装/上手命令 | 存在安装代码块 |
| ✅ | 有正式 Release | v0.1.0（2026-11-30） |
| ✅ | topics 里标了语言/生态 | agent-skill, audit, cli, developer-marketing, discoverability, geo, github, nodejs, open-source, readme, seo, typescript |
| ✅ | README 里给出分发/渠道说明或安装渠道 | 检测到：npm install -g |
| ✅ | 有可对比的基线数据 | 0★ / 0⑂ / 0 watchers |
| ✅ | 有 Star History / 增长曲线位 | 已存在 |
| ✅ | 有 CI 或自动化检查 | 检测到 .github/workflows/ci.yml |
| ✅ | README 无本机路径/密钥泄漏 | 未命中 |
| ✅ | 写明已知限制 | 已声明 |
| ✅ | LICENSE 与 package.json/元数据一致 | 一致 |

## 基线快照（四周后复测用）

| 指标 | 值 |
|:--|:--|
| Stars | 0 |
| Forks | 0 |
| Watchers | 0 |
| Open issues | 0 |
| 最近推送 | 2026-12-01 |
