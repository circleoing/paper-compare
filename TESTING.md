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
npm run docs:screenshots # 重新生成 docs/screenshots 里的 7 张截图
```

`npm test` 启动一个临时 headless 浏览器，使用独立临时 profile，并通过 `--host-resolver-rules` 阻断外部域名解析（保留 `127.0.0.1` 和正在测试的本地 mock）。因此离线测试不需要网络，也不会读写你日常浏览器的存储。

GitHub Actions 的离线 / 在线两个 job 模板保存在 [`docs/github-actions-ci.yml`](docs/github-actions-ci.yml)。要启用它，把该文件复制到 `.github/workflows/ci.yml` 并用拥有 `workflow` 权限的 GitHub 账号或 App 提交。

## 测试结构

```text
tests/
├─ e2e.mjs             # 入口；--offline 默认 / --online
├─ screenshots.mjs     # README 截图（桌面、证据链、直达原文、暗色、手机、手机菜单）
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
| 02 | 证据链优先 | 证据链节点位于原文之前；1440×1000 下证据链标题、检查器均在首屏内（实测标题顶 y≈473、检查器 y≈543） |
| 03 | 390px 移动端首屏 | 无横向溢出；入稿台完整落在首屏；入稿 Tab 高 44px |
| 04 | 编辑台 | 标题、出处、摘要原样带入 |
| 05 | 本地 PDF | 两篇合成 PDF 离线解析；标题、摘要、页内全文正确；打开全文 ≥ 3 段 |
| 06 | 移动端工具栏与“更多”菜单 | 工具栏高 ≤ 112px（实测 100px）、恰好 4 个首层入口；菜单可开合，状态标签隐藏 |
| 07 | 直达原文 / 虚线证据线 / 上下文条 / 引用 / 手动批注 | 点击结论后滚动并聚焦首个依据句；断言 `document.activeElement`；上下文条显示当前结论与全部依据，点击另一依据可切换并聚焦；**证据线**当前节点与依据句 `left+1`、垂直中心偏差 ≤1.5px，`stroke-dasharray` 为虚线，覆盖层 `pointer-events:none`，滚动 30px 后节点与句子同步移动，切换 A9→B2 后活动节点更新，回到证据链并滚到顶部后证据线清理，390px 下同样对齐且无横向溢出；点“回到证据链”返回；hover 弹窗；无依据结论标红且评分 0 |
| 08 | 搜索 | 命中以 `<mark>` 标出，清空恢复 |
| 09 | API Key 分析 | Key 存本地；mock 返回的无效引用被剔除；4 条结论、2 个术语、AI 总结 |
| 10 | AI 翻译 | 逐句译文数量对齐；卡片出现“AI 译文” |
| 11 | 分享快照（http 托管） | 提示“网页模式：可跨电脑打开”；快照不含测试 Key 与全文；含 AI 总结；历史无 Key |
| 12 | 新页面恢复分享 | 新开页面可恢复 2 篇、4 条结论，首条结论正确 |
| 13 | 历史 | 载入后回到对照；删除后本地条数减少 |
| 14 | 打印导出 | 关闭背景图形时 `Page.printToPDF` 输出有效 `%PDF` 且 > 100 KB（实测约 240 KB） |
| 15 | 本地文件分享说明 | `file://` 下明确警告“不能跨电脑分享 / 本机文件路径 / 请勿直接发给别人”；按钮为“仍要复制本地链接”；前置提示写到 http(s) 部署 |

## 在线测试（`npm run test:online`，9 项）

| # | 检查 | 关键断言 |
| --- | --- | --- |
| 01 | 初始示例 | 同离线 01 |
| 02 | 证据链优先 | 同离线 02：证据链在原文之前，标题与面板进入 1440×1000 首屏 |
| 03 | 移动端首屏 | 同离线 03 |
| 04 | 真实 arXiv 抓取 | 输入 `1706.03762`、`1810.04805`；标题、句数 7/5、7 条结论、4 条强支撑、自动翻译、2 篇 OA 全文全部完成 |
| 05 | 全文 | 打开 arXiv HTML 全文，正文段落 > 30 |
| 06 | 结论 → 原文 | 点击首条结论后滚动并聚焦首个依据句；原文句高亮，依据链面板同步 |
| 07 | 引用 | hover 显示论文与原句，外链是 `https://doi.org/...` |
| 08 | 翻译兜底 | 屏蔽主端点 `translate.googleapis.com` 后重抓，备用端点 `clients5.google.com` 完成逐句翻译，译文不含尾部语言标记 `en` |
| 09 | 元数据兜底 | 同时屏蔽 OpenAlex 与 Semantic Scholar 后重抓 arXiv；状态记录出现 Jina Reader，两篇标题、7/5 句摘要均恢复并可生成对照 |

## 设计规则审计（脚本 + 截图）

v7.1 的设计系统与实测值见 [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)。除功能 E2E 外，本轮用只读脚本和真实浏览器做了以下核对：

| 规则 | 实测 |
| --- | --- |
| 无纯黑纯白 | 页面所有可见元素的计算背景色没有 `rgb(0, 0, 0)` / `rgb(255, 255, 255)`；浅色底 `#f2f4f1`、表面 `#fafbf9`、正文 `#1c201d`；深色底 `#141714`、表面 `#1b1e1b`、正文 `#e9ede8` |
| 无大阴影 | 所有可见元素计算 `box-shadow` 为 `none`；CSS 中无 `box-shadow`；卡片/菜单/弹层/输入全部 1px 边框（浮层另有纯色遮罩） |
| 无渐变 | CSS 中无 `linear-gradient` / `radial-gradient` / `conic-gradient`；无 glow、无纸纹 |
| 紧凑控件 | 工具栏、搜索、输入、Tab、菜单项、普通按钮 = 36px；主操作 = 40px；移动端首层按钮 = 40px、入稿 Tab = 44px、工具栏总高 = 100px；上下文条依据 chip 手机端 28px、移动端上下文条自动换行 |
| 大标题紧凑 | H1 实测 32px / 600 / -0.03em / 行高 1.15；H2 22px / 600 / -0.02em；全站无衬线，无展示衬线 |
| 单色线性图标 | 模板与 JS 中无 emoji、无 `＋ × ▾ ↗ ✓ →` 功能图标；全部为 24 viewBox、1.75 描边、`currentColor` 的内联 SVG；`×` 仅作为标题/计数中的乘号出现 |
| 无 hover 放大 | `@media(hover:hover)` 内无 `transform` / `scale` / `translate`；仅背景、文字、边框色变化；spinner 旋转、菜单箭头开合旋转、toast 居中定位属于状态/定位，不是 hover 放大 |
| 证据链直达原文 | 桌面点击结论落点 top≈126px（工具栏 54 + 上下文条 38 + 间距），焦点在依据句；390px 落点 top≈199px（工具栏 100 + 上下文条 65 + 间距）；640px 边界同样不遮挡 |
| 虚线证据线 | 桌面临界 A9：rail x=152、节点 (158, 210) 与句子 (158, 210) 对齐；切到 B2 后节点 (742, 175) 与句子对齐，A9 保留为淡虚线；滚动 30px 节点随句子同步移动（偏差 ≤1.5px）；切换 1100 / 768 / 390px 视口与 CDP page scale 1.25 后端点偏差 ≤0.4px；覆盖层 `pointer-events:none`；打印/弹窗/离开原文时隐藏或清理；390px 无横向溢出 |
| 证据链首屏 | 1440×1000：标题顶 473、检查器 543、首条原句 664；390×844：标题 595、面板 660、结论正文 702、首个依据编号 802 |
| 对比度 | 浅色正文/二级/三级文字对表面 15.9 / 8.6 / 5.3；深色 14.2 / 9.9 / 6.3；accent 对表面 6.0（浅）/ 7.3（深）；表单边缘 3.2（浅）/ 3.3（深） |
| 无障碍状态 | focus-visible 2px 即时显示；搜索补 `aria-label="搜索摘要中的词"`；当前上下文依据带 `aria-current="true"`；按钮 label 不换行；上下文条手机端换行 |

## 最近一次验证

- 时间：2026-12-28（Asia/Shanghai），v7.1
- 环境：Windows，Microsoft Edge 159.0.4402.78，Node v24.18.0
- `npm test`：**15/15 通过**（离线）
- `npm run test:online`：**9/9 通过**
- 真实浏览器视口巡检：320 / 360 / 390 / 640 / 641 / 768 / 900 / 1024 / 1280 / 1440 / 1920 宽度均无页面级横向滚动；对比表在自身容器内横向滚动；320px 极小屏证据链标题位于首屏下方（可接受），390×844 起证据内容进入首屏。
- 分享 / 历史 / 打印 / 深色 / 移动端菜单均通过 E2E；打印关闭背景图形输出有效 PDF（E2E 场景约 240 KB；示例首屏独立打印为 5 页、约 430 KB，证据链在原文前）。
- 文档截图由 `npm run docs:screenshots` 生成（7 张）：`desktop.png`、`evidence.png`、`jump.png`（桌面点击结论后的原文落点 + 上下文条 + 虚线证据线）、`mobile.png`、`mobile-jump.png`（手机端证据线）、`mobile-toolbar.png`、`dark.png`。
- 证据线专项巡检：1440→1100→768→390 重排后节点与句子偏差 ≤0.4px；滚动 +120px 后仍对齐；CDP page scale 1.25 下对齐；深色主题下由 CSS 变量更新；无未捕获异常。
- GitHub Pages 已更新到 **v7.1**（含 `Paper Comparator v7.1`、`evidenceThread`、`thread-node`）。真实在线版验证：点击结论后 A9 节点 (158, 210) 与依据句中心对齐（dx/dy=0）；滚动 +40px 后节点与句子同步到 y=170；切到 B2 后节点 (742, 175) 对齐、A9 保留淡虚线；视口改到 1100px 后 B2 节点 (572, 189) 仍对齐；390px 下 A9 节点 (28, 314) 对齐、`sw=iw=390`；活动线计算样式 `stroke-dasharray: 7px, 4px`、覆盖层 `pointer-events:none`；网页分享链接恢复 2 篇 / 10 条结论；0 个未捕获异常。

## 已知测试边界

- 在线测试依赖第三方接口；接口限流、服务故障或网络限制会导致它失败。这是对真实运行的观测，不是被 mock 掩盖的假通过。
- 备用翻译端点、Jina Reader、翻译主端点都属于公共非官方服务，测试只覆盖本轮验证时的可用性。
- 离线测试使用合成 PDF 与本地 mock AI；真实论文 PDF 和真实 LLM 语义质量需按手动清单复核。
- 视觉/审美不能靠断言完全覆盖。v7.1 的断言覆盖“证据链位于原文前 + 进入首屏 + 点击落点与焦点 + 上下文条切换 + 证据线端点对齐/虚线/滚动跟随/切换/清理/手机端”，硬规则覆盖浏览器计算样式与静态扫描；但“是否好看、证据线是否足够美观”最终仍由截图评审与用户判断，不能由测试通过推出。
- 触控尺寸：主控件为 36/40px（h-9/h-10），入稿 Tab 44px，移动端工具栏 40px；依据 chip、ref chip、上下文返回链接属于紧凑标签/文字链接，未达到 44px 触控推荐值。
- 只在 Windows + Edge 159 的桌面与模拟手机视口下验收；Safari、Firefox、iOS/Android 真机未逐项检查。
- 证据线只在 sticky 上下文条可见时绘制，且只连接该条下方的依据句；位于 sticky 条上方的其他依据（例如先落到 A9 时的 B2）不会画向上的线，需通过上下文条 chip 切换；这是有意的几何取舍，不是漏画。
- 双指缩放只做了 CDP page scale 1.25 的模拟；iOS Safari / Android 真机上的固定层与 visualViewport 行为尚未人工复核。

## 发布前人工复核清单

- [ ] 用你自己的 API Key 跑一次“AI 生成结论、总结与术语”和“AI 翻译全部摘要”。
- [ ] 用一篇付费墙论文和一个错误 DOI 验证失败提示与“仅摘要”。
- [ ] 让 3–5 篇论文一起对比，确认移动端与打印版表格可读。
- [ ] 点几条不同结论：确认直接落到原文首个依据句、上下文条能切换每一条依据、能回到证据链。
- [ ] 打开深色主题、移动端“更多”菜单、设置/编辑台/历史/分享弹窗。
- [ ] 打印导出时确认“背景图形”关闭仍可读。
- [ ] 部署到 GitHub Pages 后，从另一台设备打开分享链接。
- [ ] 检查是否需要添加你自己的 `LICENSE`。
