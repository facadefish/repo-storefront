# 中英双版 README 模板

复制这个骨架，把 `<>` 里的内容换成你仓库的真实事实。
**规则只有一条：不许编。** 没验证的功能标「未验证」，没有的数据就不写数字。

两份文件必须：同骨架、同锚点 id、同图片、互相链接。
锚点用显式 `<a id="x"></a>`，不要依赖 GitHub 自动生成的中文锚点（它会变成一串百分号编码，且改名就断）。

---

## 中文版（README.md）

````markdown
<p align="center">
  <img src="docs/images/icon.svg" alt="<项目名>" width="96" height="96">
</p>

<h1 align="center"><项目名></h1>

<p align="center">
  <b><一句话说清这是什么，给谁用></b><br>
  <sub><第二句：解决什么问题，或者和同类最大的差别></sub>
</p>

<p align="center">
  <a href="./README.en.md">English</a> · <b>简体中文</b>
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-<MIT>-blue">
  <img alt="platform" src="https://img.shields.io/badge/platform-<Windows%20%7C%20macOS%20%7C%20Linux>-lightgrey">
  <img alt="node" src="https://img.shields.io/badge/node-%3E%3D<20>-339933?logo=node.js&logoColor=white">
  <img alt="release" src="https://img.shields.io/github/v/release/<owner>/<repo>?color=success">
  <img alt="ci" src="https://github.com/<owner>/<repo>/actions/workflows/ci.yml/badge.svg">
</p>

<p align="center">
  <img src="docs/images/hero.png" alt="<界面截图：说明这张图展示的是什么场景>" width="860">
</p>

<p align="center"><sub>截图取自 v<x.y.z>；图中数据为示例。</sub></p>

<a id="toc"></a>

## 目录

| | | |
|:--|:--|:--|
| [为什么做这个](#why) | [功能](#features) | [快速开始](#quickstart) |
| [怎么用](#usage) | [原理](#how) | [常见问题](#faq) |
| [已知限制](#limits) | [开发](#dev) | [许可证](#license) |

<a id="why"></a>

## 为什么做这个

<一段具体的痛点：原来怎么做、卡在哪、有多麻烦。用数字或场景，不要用形容词。>

| 原来的做法 | 装上之后 |
|:--|:--|
| <步骤 1> | <一步> |
| <步骤 2> | <结果> |

<a id="features"></a>

## 功能

- **<能力 1>** — <一句话，说清它替你做了什么>
- **<能力 2>** — <同上>
- **<能力 3>** — <同上>

> 每条都要能在代码里指到对应文件；指不到的删掉，别写「计划支持」。

<a id="quickstart"></a>

## 快速开始

**要求**：<Node 20+ / Python 3.9+ / 无需联网 …>

```bash
<安装命令>
<启动命令>
```

<a id="usage"></a>

## 怎么用

<3–5 步，每步一句 + 一张图或一段命令。>

<a id="how"></a>

## 原理

<用一张图 + 三句话解释核心机制。读者不需要看懂代码，但要知道它凭什么工作。>

<a id="faq"></a>

## 常见问题

**<真实疑问 1？>**
<直接回答。>

**<真实疑问 2？>**
<直接回答。>

<a id="limits"></a>

## 已知限制

- <限制 1：什么情况下会失效>
- <限制 2：没做的部分>

<a id="dev"></a>

## 开发

```bash
git clone https://github.com/<owner>/<repo>.git
cd <repo>
<安装依赖>
<跑测试>
```

<a id="license"></a>

## 许可证

<MIT> · 见 [LICENSE](./LICENSE)。

## Star History

<a href="https://star-history.com/#<owner>/<repo>&Date">
  <img src="https://api.star-history.com/svg?repos=<owner>/<repo>&type=Date" alt="Star History" width="600">
</a>
````

---

## 英文版（README.en.md）

同骨架、同锚点 id。首段必须是完整、可被搜索引擎索引的英文句子，不要机翻腔。

````markdown
<p align="center">
  <img src="docs/images/icon.svg" alt="<Project>" width="96" height="96">
</p>

<h1 align="center"><Project></h1>

<p align="center">
  <b><One sentence: what it is and who it is for></b><br>
  <sub><Second sentence: the problem it removes, or how it differs from the closest alternative></sub>
</p>

<p align="center">
  <b>English</b> · <a href="./README.md">简体中文</a>
</p>

<p align="center">
  <img alt="license" src="https://img.shields.io/badge/license-<MIT>-blue">
  <img alt="platform" src="https://img.shields.io/badge/platform-<Windows%20%7C%20macOS%20%7C%20Linux>-lightgrey">
  <img alt="release" src="https://img.shields.io/github/v/release/<owner>/<repo>?color=success">
</p>

<p align="center">
  <img src="docs/images/hero.png" alt="<What the screenshot shows>" width="860">
</p>

<a id="toc"></a>

## Contents

| | | |
|:--|:--|:--|
| [Why](#why) | [Features](#features) | [Quick start](#quickstart) |
| [Usage](#usage) | [How it works](#how) | [FAQ](#faq) |
| [Limitations](#limits) | [Development](#dev) | [License](#license) |

<a id="why"></a>

## Why

<The concrete pain: what you did before, where it broke, how long it took.>

<a id="features"></a>

## Features

- **<Capability 1>** — <what it does for you>
- **<Capability 2>** — <same>

<a id="quickstart"></a>

## Quick start

**Requirements**: <Node 20+ / Python 3.9+ / no network needed>

```bash
<install>
<run>
```

<a id="usage"></a>

## Usage

<3–5 steps.>

<a id="how"></a>

## How it works

<One diagram plus three sentences.>

<a id="faq"></a>

## FAQ

**<Real question 1?>**
<Direct answer.>

<a id="limits"></a>

## Limitations

- <Limitation 1>

<a id="dev"></a>

## Development

```bash
git clone https://github.com/<owner>/<repo>.git
cd <repo>
<install deps>
<run tests>
```

<a id="license"></a>

## License

<MIT> — see [LICENSE](./LICENSE).
````

---

## 常见错误

| 错误 | 为什么是错 | 改法 |
|:--|:--|:--|
| 用自动生成的 `#为什么做这个` 锚点 | 中文锚点会被编码成 `%E4%B8%BA...`，改名即断链 | 显式 `<a id="why"></a>` |
| 首屏放一张没有任何说明的截图 | 读者不知道看的是什么 | 加 `<sub>` 说明拍摄场景与版本 |
| 徽章放 12 枚 | 首屏被徽章墙占满，定位句被挤走 | 5–7 枚，只留能证明可信度的 |
| 英文版是中文的逐句机翻 | 搜英文关键词的人读到的是译文腔，转化差 | 用英文重写首段，其余可参考 |
| 写「支持 X」但代码里没有 | 一次被戳穿，之后写的全不被信 | 没做的写进「已知限制」 |
