<p align="center">
  <img src="docs/images/icon.svg" alt="repo-storefront" width="96" height="96">
</p>

<h1 align="center">repo-storefront</h1>

<p align="center">
  <b>GitHub repo SEO and discoverability audit: a ten-second storefront check. If nobody understands your repo in ten seconds, fix this first.</b><br>
  <sub>24 recomputable checks, scored across seven dimensions out of 100. Read-only by default. It never touches your code and never changes your repository for you.</sub>
</p>

<p align="center">
  <b>English</b> · <a href="./README.md">简体中文</a>
</p>

<p align="center">
  <sub>Also known as: GitHub repo SEO · README SEO · repository discoverability audit · 仓库门面优化</sub>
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
  <img src="docs/images/hero.png" alt="Real terminal output of storefront audit: seven-dimension scores, 94.5/100 A, and three priority fixes" width="880">
</p>

<p align="center"><sub>Real output, not a mockup. Audited repo: <a href="https://github.com/facadefish/foods-map">foods-map</a>, measured on v0.1.1.</sub></p>

<p align="center">
  <img src="docs/images/demo.gif" alt="The audit revealing itself line by line: repo name, total score, seven dimension bars, three priority fixes" width="760">
</p>

<p align="center"><sub>A full audit takes about 3 seconds; this is slowed to 12. The generator lives in <a href="./scripts/make-demo-gif.mjs"><code>scripts/make-demo-gif.mjs</code></a> and is re-run on every release, so the recording cannot go stale.</sub></p>

<a id="toc"></a>

## Table of contents

| | | |
|:--|:--|:--|
| [Why this exists](#why) | [The seven dimensions](#rubric) | [Quick start](#quickstart) |
| [Four commands](#commands) | [What to change](#fix) | [Measured baseline](#benchmark) |
| [FAQ](#faq) | [Known limits](#limits) | [Development](#dev) |
| [Self-audit](#self-audit) | [Development](#dev) | [License](#license) |

<a id="why"></a>

## Why this exists

A repository usually goes unused not because the code is bad, but because the storefront omits the information people need — the problem most people call GitHub repo SEO or discoverability. These gaps are all visible on GitHub:

| Before | With this |
|:--|:--|
| You feel "nobody stars it" but cannot tell what is missing | 24 checks, each with evidence and a concrete fix |
| You follow "SEO tips" and stuff keywords into topics | Only verifiable edits: description length, anchors, images, bilingual docs |
| You change things and cannot tell whether it helped | Every audit writes a JSON baseline; re-run in four weeks and compare numbers |
| Another tool gives you a different score every run | Pure-function scoring: same repo state, same score, always |

The position of this tool is deliberately narrow: **it judges the storefront, never the project.**
A perfect-scoring empty shell is still an empty shell. The tool only guarantees that a visitor understands in ten seconds what you wanted them to understand.

<a id="rubric"></a>

## The seven dimensions

<p align="center">
  <img src="docs/images/rubric.png" alt="Dimension weights: metadata 20, first screen 20, evidence 15, docs 15, distribution 10, measurability 10, hygiene 10" width="820">
</p>

Twenty-three checks, each with a stated basis, a weight and a fix. The full table lives in [`references/rubric.md`](references/rubric.md).

Three design decisions worth spelling out:

- **Metadata carries the heaviest weight, 20 points.** In search results the only things a visitor sees are the title, the description and the topics. That is the one place where you can be understood without a click. A description that reads "a Y tool built on X" throws that position away.
- **Measurability gets its own 10 points.** Most "optimization" tools hand out advice without a baseline, so afterwards nobody can tell whether it worked. Here a stars / forks / watchers snapshot is mandatory.
- **Hygiene gets 10 points.** Leaked secrets and overclaiming are the most expensive mistakes on a public storefront. The scanner looks for absolute local paths, private key blocks and common token formats.

<a id="quickstart"></a>

## Quick start

**Requirements**: Node 20+; [`gh`](https://cli.github.com/) logged in for remote audits; a local Chrome install if you want a rasterized social preview card.

There is no npm registry release yet, so `npx repo-storefront` does not work. Two paths that do:

**A. Install with npm from the GitHub tarball** (gives you a global `storefront` command; no npm account needed)

```bash
npm install -g https://github.com/facadefish/repo-storefront/tarball/main
storefront doctor
storefront audit owner/repo
```

This downloads the GitHub tarball directly — no npm registry involved — and follows `main`. Pin a version by replacing `main` with a tag, e.g. `.../tarball/v0.1.1`.

**B. Run from source** (no install; best when you are editing the code. No third-party dependencies, so cloning is enough)

```bash
git clone https://github.com/facadefish/repo-storefront.git
cd repo-storefront
node bin/storefront.mjs doctor
node bin/storefront.mjs audit owner/repo
```

Auditing a local checkout (sees unpushed edits, still reads remote metadata):

```bash
node bin/storefront.mjs audit . --slug owner/repo
```

Output: a terminal summary plus a Markdown report, written to `./storefront-out/` by default.

**Release checklist (maintainers)**: bump `package.json` → commit → `git tag vX.Y.Z && git push --tags` → `gh release create vX.Y.Z --notes-file ...` → (optional) `npm publish` after `npm login` and a name-availability check. Only the Release exists today; the registry does not.

### Install as an agent skill

`SKILL.md` at the repository root is the skill entry point. To have an AI assistant (Claude Code, Codex, DeepSeek Harness, …) reach for it when you say "do SEO for this repo", drop the directory into that host's skills folder. For DSH:

```bash
git clone https://github.com/facadefish/repo-storefront.git ~/.dsh/skills/repo-storefront
node ~/.dsh/skills/repo-storefront/bin/storefront.mjs doctor
```

Once installed, call it by absolute path — the skill's working directory is your project, not the skill:

```bash
node ~/.dsh/skills/repo-storefront/bin/storefront.mjs audit owner/repo
```

`SKILL.md` pins five hard rules (docs and repo settings only, never invent facts, read-only by default, no causal promises, social preview must be uploaded by hand), so it will not rewrite your repository on its own.

<a id="commands"></a>

## Four commands

| Command | What it does | Does it write anything |
|:--|:--|:--|
| `audit <repo>` | Collect facts, score, render a report | Local report files only |
| `plan <repo>` | Print the `gh` commands worth running | **Runs nothing** |
| `card <repo>` | Generate a 1280×640 social preview | Local image only |
| `doctor` | Check node / gh / chrome readiness | Nothing |

Common flags:

```bash
--json <file>       # machine-readable result, for diffing two audits
--md <file>         # explicit Markdown report path
--out <dir>         # output directory (default ./storefront-out)
--slug owner/repo   # supply remote metadata when auditing a local directory
--quiet             # terminal summary only
```

<a id="fix"></a>

## What to change

The fix list is ordered by "points lost × ease of fixing". There are three kinds of edits:

**1. Repository settings** (`plan` prints the commands; you run them)

- **description**: 40–160 characters. The first clause says what it is, the second says who it is for and how it differs. Anything past 160 characters is cut off in search results.
- **topics**: 8–20, mixing domain terms, technology terms and use-case terms. A language topic is the cheapest exposure you get, because it puts the repo on GitHub's language filter pages. Stuffing all 20 does not add points.
- **Release**: at least one semantic tag. Badges and download links need something to point at.

**2. README** (follow the skeleton in [`references/readme-template.md`](references/readme-template.md))

The first screen must answer three questions: what it is, who it is for, how to install it. Use explicit `<a id="x"></a>` anchors: GitHub's auto-generated anchors from non-ASCII headings turn into `%E4%B8%BA...` and break the moment a heading is renamed.

**3. Social preview image** (`card` generates it, **you upload it**)

```bash
node bin/storefront.mjs card owner/repo --out ./social
```

GitHub exposes no API for social previews; only the repository Settings page can set one. Any tool claiming "one command sets your preview" is lying. After generating the PNG, open the repo page → Settings → Social preview → upload.

<a id="benchmark"></a>

## Measured baseline

<p align="center">
  <img src="docs/images/benchmark.png" alt="Eight real repositories scored on the same ruler, from 95.5 down to 85" width="820">
</p>

These eight repositories are all public projects by the same author, scored on v0.1.1. The spread is 85–95.5, which says something honest: **the ruler has limited resolution** on repositories whose storefronts were already rewritten.
Point it at a repo with zero topics and a one-line description and the score falls below 50 (see `torvalds/linux` below).

To be explicit: **these scores measure storefront completeness, not project quality.** There is no ranking and no "beats X% of repositories" claim — that kind of line has no data behind it.

### Auditing repositories I did not touch

A ruler that only measures repositories I rewrote proves nothing. These are well-known projects, untouched, audited as-is:

| Repository | Score | Grade | Where it stalls |
| --- | --- | --- | --- |
| `vercel/next.js` | 77.5 | B | 19-character description; no quick-start command; FAQ and limits buried |
| `denoland/deno` | 76 | B | Still on the default social preview; only 7 topics; no badges or explicit TOC |
| `pytest-dev/pytest` | 71 | C | No social preview; install command buried in docs; no explicit anchors |
| `microsoft/vscode` | 70 | C | 18-character description; no quick-start command; no FAQ |
| `sindresorhus/awesome` | 68.5 | C | No badges, no install command; no FAQ or TOC anchors |
| `nodejs/node` | 64 | C | No first-screen image or badges; 33-character description; no TOC anchors |
| `rust-lang/rust` | 61.5 | C | Only 6 topics; no badges; still on the default social preview |
| `golang/go` | 57.5 | D | No badges or anchors; no install command; 27-character description |
| `torvalds/linux` | 45 | D | No topics; no image or badges; no install command; README is a plain-text notice |

**These low scores are not bug reports.** They show the edge of what this ruler can measure. It measures one thing: can a stranger decide within ten seconds whether to use you. That favours product-shaped repositories (install, screenshots, demo) and penalises infrastructure-shaped ones (Linux, Go, Rust), whose readers are not there to try the thing. Decide which kind yours is before trusting the total; for infrastructure repos, read the metadata and first-screen checks instead of the headline number.


<a id="faq"></a>

## FAQ

**Will this improve my GitHub search ranking?**
No promises. GitHub search is Elasticsearch: a push is indexed, and there are no algorithm tricks to optimize. The only thing you can improve is the text itself — description, topics, README body, file names. That is exactly what this tool rewrites.

**What about GEO, getting cited by AI assistants?**
Same story. Models read the plain-text README. What helps is complete sentences, synonyms and concrete numbers with stated boundaries. There is no "AI optimization" button here, because the underlying task is just saying things clearly.

**Why is nothing applied automatically?**
Repository metadata is a public storefront, and one bad edit costs far more than the keystrokes it saves. `plan` only prints, `audit` only reads. To batch-apply, paste the commands into your shell so you can see each one.

**Is 90+ a good score?**
90 means the storefront is complete: description, topics, first screen, bilingual docs and images are all in place. The remaining points usually sit in "no animated demo", "no CI" or "no install channels" — items that cost real effort. **Do not chase a perfect score**; spend that time on a demo GIF instead of squeezing 90 into 100.

**Does it work on private repositories?**
Yes, as long as `gh` is authenticated with access. Scoring rules are identical, though the social preview and release checks matter less privately.

**Does it send my repository anywhere?**
No. Requests go only to the official GitHub API and to your own repository pages. No telemetry, no uploads, no cloud scoring.

<a id="limits"></a>

## Known limits

- **It measures the storefront, not the project.** Code quality, documentation accuracy and whether the features actually work are out of scope.
- **og:image detection scrapes the repository HTML.** When the network fails the result is reported as "could not read", distinct from "not set", but the check still costs points.
- **Language detection uses file names plus CJK density.** A rare repository with a "Chinese" README containing almost no Chinese characters will be misclassified.
- **24 checks are heuristics, not truth.** "topics ≥ 8" may be too strict for a small experiment; a low score is not automatically a mandate.
- **No GUI.** Terminal output and a Markdown report, nothing else.

<a id="dev"></a>

## Development

```bash
git clone https://github.com/facadefish/repo-storefront.git
cd repo-storefront
npm test                  # 21 tests, all offline
node bin/storefront.mjs audit facadefish/repo-storefront
```

Layout:

```
bin/storefront.mjs    command wiring (audit / plan / card / doctor)
src/collect.mjs       collection layer: facts only, no judgement
src/score.mjs         scoring engine: pure functions, offline-testable
src/report.mjs        rendering: terminal summary + Markdown report
src/card.mjs          social card: SVG -> headless Chrome rasterization
references/           rubric, README template, fact contract, 8-repo case notes
tests/                regression tests for the scoring engine
```

The layering exists because judgement has to be testable offline. If scoring contained network calls, the same repository would score differently on two runs, and "the difference between two audits" would stop being a usable signal.

<a id="self-audit"></a>

## Self-audit (eating our own dog food)

A tool that grades repository storefronts has to survive its own ruler, or nothing it says means anything.

```bash
node bin/storefront.mjs audit facadefish/repo-storefront
```

Current result: **100/100 A**. The full report, with evidence and a fix for every check, lives in [`docs/facadefish__repo-storefront.audit.md`](docs/facadefish__repo-storefront.audit.md). It is regenerated and committed on every release, so it cannot go stale like a screenshot would. Run the command above to check it yourself — the score does not depend on who runs it.

A perfect score is not a story of doing something clever; it just means all 24 checks can point at evidence:

- **The last gap was the social preview.** The previous run was 5 points short: the image was generated at `social/repo-storefront-social-1280x640.png`, but GitHub exposes no API to set it. It is uploaded now. This is also why the tool separates "could not read" from "confirmed unset": the former must not be counted against the user.
- **Distribution channels** pass because `npm install -g https://github.com/facadefish/repo-storefront/tarball/main` is verified to work. Nothing is published to the npm registry, so the command uses the GitHub tarball instead of `npx repo-storefront`.

One thing worth saying plainly: this 100 does not mean "a better project than an 85". It means this repository's storefront says the things a storefront should say. The tool has to live under the same limit it measures — **the score measures the storefront, not the project**, and a perfect storefront on an empty shell is still an empty shell.

<a id="license"></a>

## License

MIT · see [LICENSE](./LICENSE).

## Star History

<a href="https://star-history.com/#facadefish/repo-storefront&Date">
  <img src="https://api.star-history.com/svg?repos=facadefish/repo-storefront&type=Date" alt="Star History" width="600">
</a>
