# 测试说明

## 环境要求

- **Node.js ≥ 22**（测试驱动使用 Node 内置 `WebSocket`，无 npm 依赖）
- 本机 **Google Chrome / Microsoft Edge / Chromium**
- 在线测试需要访问 arXiv、OpenAlex、Europe PMC、Google 翻译、Jina Reader 等公网服务

浏览器不在默认位置时，用 `BROWSER_PATH` 指定：

```powershell
$env:BROWSER_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm test
```

```bash
BROWSER_PATH=/usr/bin/google-chrome npm run test:online
```

## 运行

```bash
npm run build            # 先重建 index.html；npm test 会自动先执行
npm test                 # 离线确定性 E2E（15 项）
npm run test:online      # 真实 arXiv + OpenAlex + Google 翻译 + Jina 兜底 E2E（9 项）
npm run docs:screenshots # 重新生成 README 截图
```

`npm test` 启动一个临时 headless 浏览器，使用独立临时 profile，并通过 `--host-resolver-rules` 阻断外部域名解析（保留 `127.0.0.1` 和正在测试的本地 mock）。因此离线测试不需要网络，也不会读写你日常浏览器的存储。

GitHub Actions 的离线 / 在线两个 job 模板保存在 [`docs/github-actions-ci.yml`](docs/github-actions-ci.yml)。要启用它，把该文件复制到 `.github/workflows/ci.yml` 并用拥有 `workflow` 权限的 GitHub 账号或 App 提交。

## 测试结构

```text
tests/
├─ e2e.mjs             # 入口；--offline 默认 / --online
├─ screenshots.mjs     # README 截图
└─ lib/
   ├─ browser.mjs      # 自动查找浏览器、CDP 驱动、静态服务器
   ├─ pdf.mjs          # 运行时生成两篇原创合成 PDF（不随仓库分发第三方论文）
   └─ mock-ai.mjs      # 本地 OpenAI 兼容 mock，验证协议与引用校验
```

没有 Playwright、Puppeteer、jsdom 等依赖；所有检查直接走 Chrome DevTools Protocol。

## 离线测试（`npm test`，15 项）

| # | 检查 | 关键断言 |
| --- | --- | --- |
| 01 | 初始示例 | 2 篇、14 个中英句子、10 条结论、无初始化异常 |
| 02 | 证据链优先 | 证据链节点位于原文之前；1440×1000 下结论标题、结论列表与证据检查器均在首屏可见 |
| 03 | 390px 移动端首屏 | 无横向溢出；入稿台完整落在首屏；入口高度 ≥ 44px |
| 04 | 编辑台 | 标题、出处、摘要原样带入 |
| 05 | 本地 PDF | 两篇合成 PDF 离线解析；标题、摘要、页内全文正确；打开全文 ≥ 3 段 |
| 06 | 移动端工具栏与“更多”菜单 | 工具栏高 ≤ 112px（实测 96px）、恰好 4 个首层入口；菜单可开合，状态标签隐藏 |
| 07 | 证据链 / 引用 / 手动批注 | 点击结论高亮原句；hover 弹窗；无依据结论强制标红且评分 0 |
| 08 | 搜索 | 命中以 `<mark>` 标出，清空恢复 |
| 09 | API Key 分析 | Key 存本地；mock 返回的无效引用被剔除；4 条结论、2 个术语、AI 总结 |
| 10 | AI 翻译 | 逐句译文数量对齐；卡片出现“译文 · AI” |
| 11 | 分享快照（http 托管） | 明确提示“网页模式 · 可跨电脑打开”；快照不含测试 Key 与全文；含 AI 总结；历史无 Key |
| 12 | 新页面恢复分享 | 新开页面可恢复 2 篇、4 条结论，首条结论正确 |
| 13 | 历史 | 载入后回到对照；删除后本地条数减少 |
| 14 | 打印导出 | 关闭背景图形时 `Page.printToPDF` 输出有效 `%PDF` 且 > 100 KB |
| 15 | 本地文件分享说明 | 打开 `file://` 后弹窗明确警告“不能跨电脑分享 / 包含本机路径 / 请勿直接发给别人”；按钮为“仍要复制本地链接”；前置提示写到 http(s) 部署 |

## 在线测试（`npm run test:online`，9 项）

| # | 检查 | 关键断言 |
| --- | --- | --- |
| 01 | 初始示例 | 同离线 01 |
| 02 | 证据链优先 | 同离线 02：证据链在原文之前，标题与面板进入 1440×1000 首屏 |
| 03 | 移动端首屏 | 同离线 03 |
| 04 | 真实 arXiv 抓取 | 输入 `1706.03762`、`1810.04805`；标题、句数 7/5、7 条结论、4 条强支撑、自动翻译、2 篇 OA 全文全部完成 |
| 05 | 全文 | 打开 arXiv HTML 全文，正文段落 > 30 |
| 06 | 证据链 | 点击首条结论，原文依据句与依据链面板同步高亮 |
| 07 | 引用 | hover 显示论文与原句，外链是 `https://doi.org/...` |
| 08 | 翻译兜底 | 屏蔽主端点 `translate.googleapis.com` 后重抓，备用端点 `clients5.google.com` 完成逐句翻译，译文不含尾部语言标记 `en` |
| 09 | 元数据兜底 | 同时屏蔽 OpenAlex 与 Semantic Scholar 后重抓 arXiv；状态记录出现 Jina Reader，两篇标题、7/5 句摘要均恢复并可生成对照 |

## 最近一次验证

- 时间：2026-12-28（Asia/Shanghai），v6.0
- 环境：Windows，Microsoft Edge 159.0.4402.78，Node v24.18.0
- `npm test`：**15/15 通过**（离线）
- `npm run test:online`：**9/9 通过**
- GitHub Pages 在线版 <https://circleoing.github.io/paper-compare/> 已更新到 v6.0：页面包含 “A quiet desk for papers / 先看证据，再读论文”，HTTP 200；在真实在线版 1440×1000 下实测证据链标题 y≈571、检查器 y≈643、首条依据句 y≈798；生成的分享链接为 `https://circleoing.github.io/paper-compare/#v=...`，在新页面打开可恢复 2 篇、10 条结论，无未捕获异常。
- 额外的运行时验证：
  - 本地真实 arXiv PDF（15 / 16 页）→ 标题、7 / 5 句摘要与全文正确提取。
  - AlphaFold 示例 Europe PMC 全文 → 74 段、26 个标题、约 4.5 万字。
  - 三篇对比（arXiv 两篇 + DOI `10.1038/nature16961`）→ 付费墙标“仅摘要”，全文可用 2 篇。
  - 部分失败（有效 arXiv + 无效 DOI）→ 显示 `1 / 2 篇可用`，不污染上一组结果。
  - PubMed PMID 34265844 + Nature `s41586-020-2649-2` → 抓取成功；NeurIPS 2017 页面经 Jina Reader 获取标题与摘要。
  - 托管模式分享可新页面恢复；本地 `file://` 分享出现强制警告与“仍要复制本地链接”。
  - 剪贴板真实写入仍未能自动化验证（无头环境拒绝），但失败兜底会选中链接并提示 Ctrl+C。
  - 真实模型厂商接口未做 CI 联调（未提供 Key）；AI 测试使用本地 mock，验证协议、引用校验、Key 存储与分享隔离。

## 已知测试边界

- 在线测试依赖第三方接口；接口限流、服务故障或网络限制会导致它失败。这是对真实运行的观测，不是被 mock 掩盖的假通过。
- 备用翻译端点、Jina Reader、翻译主端点都属于公共非官方服务，测试只覆盖本轮验证时的可用性。
- 离线测试使用合成 PDF 与本地 mock AI；真实论文 PDF 和真实 LLM 语义质量需按手动清单复核。
- 可视化/审美不能用断言完全覆盖。v6.0 用“证据链位于原文之前 + 标题与面板进入 1440×1000 首屏”断言防止布局回退，用移动端工具栏的“高度 + 入口数 + 横向溢出 + 菜单开合”覆盖移动端回归；这些都只能证明结构与几何关系，不能证明漂亮。最终视觉判断见四张截图与 [docs/QUALITY.md](docs/QUALITY.md)，并需要用户按自己的尺度验收。

## 发布前人工复核清单

- [ ] 用你自己的 API Key 跑一次“AI 生成结论、总结与术语”和“AI 翻译全部摘要”。
- [ ] 用一篇付费墙论文和一个错误 DOI 验证失败提示与“仅摘要”。
- [ ] 让 3–5 篇论文一起对比，确认移动端与打印版表格可读。
- [ ] 打开深色主题、移动端“更多”菜单、设置/编辑台/历史弹窗。
- [ ] 打印导出时确认“背景图形”开启/关闭两种模式。
- [ ] 部署到 GitHub Pages 后，从另一台设备打开分享链接。
- [ ] 检查是否需要添加你自己的 `LICENSE`。
