# 事实契约（facts schema）

采集层 `src/collect.mjs` 的输出对象。评分层只读这个对象，不碰网络。
字段名改动会同时影响评分与报告，改动前请同步 `tests/score.test.mjs`。

```jsonc
{
  "source": "local | remote",        // 数据来自本地目录还是 gh api
  "root": "/abs/path",               // 仅本地模式
  "slug": "owner/repo",              // 远端标识
  "collectedAt": "2026-11-30T08:00:00.000Z",

  "repo": {
    "name": "repo",
    "fullName": "owner/repo",
    "description": "GitHub 上那一行描述",
    "topics": ["cli", "nodejs"],
    "homepage": "https://…",
    "license": "MIT",                // GitHub 识别出的 SPDX id，可能为 null
    "archived": false
  },

  "readme": {
    "zh": "中文版全文",
    "en": "英文版全文",
    "files": ["README.md", "README.en.md"]
  },

  "release": { "tag": "v1.0.0", "publishedAt": "…", "name": "…" },  // 无则 null
  "ci": ".github/workflows/ci.yml",                                 // 三态：路径 / ""（确认没有）/ undefined（读不到）
  "socialPreview": { "ogImage": "https://…" },                      // 读不到则 null
  "metrics": { "stars": 12, "forks": 1, "watchers": 12, "openIssues": 0 },
  "channels": { "declared": true, "sample": "npx demo-cli install" },
  "licenseMatch": true,              // package.json 与 GitHub 识别是否一致；无法判断时 null
  "pkg": { "name": "…", "license": "MIT", "repository": "…" }        // 仅本地且存在 package.json
}
```

## 约定

- **null 表示「未知」，不是「没有」。** 例如 `socialPreview.ogImage === null` 可能是网络失败，
  评分层把它判为 fail 但证据写「未能读取」，与「确认是默认图」区分开。
- **`ci` 用三态而不是布尔。** `".github/workflows/x.yml"` 表示有；`""` 表示确认没有；
  `undefined` 表示 GitHub API 调用失败、无从判断。三者都写进报告，用户才知道该去建 workflow
  还是该重跑一次。用布尔会把「读不到」和「没有」混成同一个结论——这是本工具最容易骗人的地方。
- **语言归属靠文件名 + 正文占比**，不做全文语言检测：中文 README 常夹大量英文术语。
- **local 优先于 remote**：本地能看到未推送的改动；传了 `--slug` 时用远端元数据覆盖
  description/topics/license，因为搜索看到的是远端那份。
- 所有字段只读、纯数据，不含函数，方便 `--json` 落盘做复测 diff。
