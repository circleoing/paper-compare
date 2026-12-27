# 论文摘要对比工具 · Paper Comparator

> 把 2–5 篇真实论文放在一起；先看结论与逐句证据，再点回原文核对。

一个**单文件、可直接打开**的论文对比工作台。证据链排在工作区最前；**点一条结论会直接滚到原文里的依据句**，原文顶部有一条 sticky 上下文条，并用一条**动态虚线（证据线）**从当前结论一路连到原文依据句。视觉按“研究工具界面”重做：灰绿阶、单一松绿强调色、1px 发丝边框、无阴影、无渐变、无衬线系统字、36/40px 紧凑控件、一套单色线性图标。

当前版本：**v7.1**（更新记录见 [CHANGELOG.md](CHANGELOG.md)；设计系统与调研来源见 [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)）

**在线访问**：<https://circleoing.github.io/paper-compare/> · **GitHub**：<https://github.com/circleoing/paper-compare>

![桌面端首屏](docs/screenshots/desktop.png)

| 证据链 | 点结论 → 直达原文句（虚线证据线） | 深色主题 |
| --- | --- | --- |
| ![证据链与逐句依据](docs/screenshots/evidence.png) | ![点击结论后滚动到原文句，虚线从当前结论条连到依据句，上下文条可切换依据并回到证据链](docs/screenshots/jump.png) | ![深色主题](docs/screenshots/dark.png) |

| 手机首屏 | 手机上点结论：虚线继续跟随 | 手机工具栏与“更多”菜单 |
| --- | --- | --- |
| ![移动端](docs/screenshots/mobile.png) | ![手机端点击结论后的虚线证据线](docs/screenshots/mobile-jump.png) | ![移动端工具栏](docs/screenshots/mobile-toolbar.png) |

## 直接使用

- **在线版**：<https://circleoing.github.io/paper-compare/>（已启用 GitHub Pages；从这里生成的分享链接可以直接发给别人）。
- 双击仓库根目录的 [`index.html`](index.html) 即可打开。
- 也可以放到任意静态服务器：`python -m http.server 8080`，再访问 `http://localhost:8080/`。
- 仓库的 GitHub Pages 从 `main` 分支根目录部署；更新 `index.html` 后会自动重新发布。

> 这是一个纯前端工具，没有后端。对外分享链接请使用在线版 **https://circleoing.github.io/paper-compare/**；如果直接双击本地文件打开，分享弹窗会明确警告链接包含本机路径、不能跨电脑发送（详见“已知限制”）。

## 功能

- **真实链接抓取**：每行一条，支持 DOI、arXiv、PubMed / PMC、Semantic Scholar、OpenAlex、出版社页面；一次 2–5 篇。  
  多源依次核对 OpenAlex、Crossref、Europe PMC、Semantic Scholar；遇到 429 / 5xx / 网络瞬时故障会退避重试；arXiv 的两大主源不可用时自动走 Jina Reader，仍失败再走 Atom 代理兜底。每条来源尝试都展示成功/失败原因。部分失败时只对比可用论文，不假装成功。
- **本地 PDF**：内嵌 pdf.js，读取标题、摘要与全文。离线也可用；不依赖 CDN。扫描版会明确提示不做 OCR。
- **开放获取全文**：依次尝试 Europe PMC XML、arXiv HTML / PDF、OpenAlex / Semantic Scholar 的 OA PDF 与开放获取页面。没有 OA 全文时明确标“仅摘要”，不编造全文。
- **逐句翻译**：自动逐句翻译、本地缓存、三并发；主端点被限流或不可用时自动切换备用端点。请求失败、部分完成都有占位、状态和重试按钮。
- **证据链优先，点结论直达原文句**：证据链位于原文、对比表和术语表之前；构建或 AI 分析后页面会自动定位到这里。1440×1000 下，证据链标题顶部 y≈473、检查器 y≈543、首条英文依据句 y≈664；390×844 下，证据链标题 y≈595、结论正文 y≈702、首个依据编号 y≈802，首屏已能看到证据内容。点击任意结论会更新检查器、高亮全部依据句，并滚动到**首个依据句**且把焦点放上去；原文区顶部出现 sticky 上下文条，显示“当前结论 02 / 10 + 结论摘要 + A9/B2 依据切换 + 回到证据链”。桌面与手机都生效；AI 分析和手动批注不会额外跳走。
- **虚线证据线（核心亮点）**：点击结论后，一条松绿虚线从 sticky“当前结论”条的底部端口垂下，沿论文卡片左侧留白进入当前依据句，以圆环节点收束；其他依据句用更淡的虚线继续连接，切换 A9/B2 时高亮线实时迁移。证据线是固定的 SVG 覆盖层，坐标在滚动、浏览器缩放、窗口 resize 与 `visualViewport` 变化时实时重算，桌面与手机同效；`pointer-events:none` 不拦截点击，打印隐藏；原文句滚到上下文条上方时对应端点自动收起。
- **引用超链接**：所有依据句编号是真实链接；悬停显示“哪篇论文、哪一句”，点击打开论文页面；没有外部地址时点击回到原句。
- **一句话总结**：AI 生成、原文摘录（本地规则）或人工示例，三种来源在界面上明确区分。
- **对比表**：摘要句数、摘要词数、关键数字、高频术语、共同术语、文献标识；未报告的值明确标注。
- **术语表**：AI 解释或摘要语境摘录；规则生成的条目不会冒充词典释义。
- **API Key 分析**：用户的 OpenAI 兼容 Key 只保存在本机浏览器；可生成结论、总结、术语与 AI 翻译。校验并剔除不存在的引用句号；无依据的结论强制标为无依据。
- **历史 / 分享 / 导出**：本地历史最多 20 条；分享状态压缩后写入 URL，不含 Key、历史和上传的全文；`file://` 本地模式下会明确警告链接包含本机路径、不能跨电脑发送，并把复制按钮改成“仍要复制本地链接”；http(s) 托管模式会说明可跨电脑打开。导出通过浏览器打印为 PDF，可关闭背景图形正常阅读。
- **克制的视觉系统**：灰绿中性色阶（底色 `#f2f4f1`、表面 `#fafbf9`、正文 `#1c201d`）、单一松绿强调（`#2f6b54`）与琥珀色依据高亮；没有纯黑/纯白、没有渐变、没有 `box-shadow`，结构全部用 1px 发丝边框。H1 32px / 600 / `-0.03em`，H2 22px / 600 / `-0.02em`；无衬线系统字，不使用展示衬线、纸纹或陶土色。依据检查器是浅灰发丝面板，不再是深色大卡。
- **紧凑组件与单色线性图标**：主操作 40px（h-10），工具栏、输入、Tab、菜单与普通按钮 36px（h-9），移动端首层按钮 40px、入稿 Tab 44px；品牌、链接、上传、搜索、添加、关闭、下拉、状态勾叉和外链全部使用 24 网格、1.75 描边的单色 SVG（`currentColor`），功能按钮不再用文字符号或 emoji。hover 只改底色、文字或边框，不缩放、不位移，并只对 hover-capable 设备生效。
- **编辑台与工具栏**：标题、作者、DOI 字段全宽单列，摘要输入区 140px；编辑、分析设置、主题、历史收进“更多”。工具栏固定在顶部，桌面含区块锚点、搜索与“中英对照 / 分享链接 / 导出 PDF / 更多”，移动端高度实测 100px；移动端不再重复显示第二行区块导航，改由原文上下文条的“回到证据链”承担返回。
- **暗色与品牌**：完整的深色主题（`#141714` / `#1b1e1b`，同一套灰绿阶与松绿强调）、移动端单列和打印样式；原创“两页互证”单色线稿标志贯穿页眉、页脚与 favicon。没有 Vol./年份/“A quiet desk for papers” 等杂志装饰。
- **其他**：摘要搜索、中英对照开关、2–5 篇水平对比、离线示例数据、键盘操作与响应式布局。

## 真实性原则

1. **不补写**：摘要没说的，不写进论文结论；用“摘要未报告”，不用“没有做 / 不如”。
2. **不假装**：抓取失败就展示失败来源与原因；没有开放获取全文就标“仅摘要”；不把付费 PDF 链接当 OA 全文。
3. **不编造**：没有原句依据的结论始终标“无依据 / 可信度 0”，不生成引用。
4. **能回查**：每个引用都带句号编号（如 `A6`），指向真实原句与论文链接。
5. **评分有边界**：可信度分数表示证据强度，不是科学真实性概率；AI 生成内容需要人工核对。

## 项目结构

```text
paper-compare/
├─ index.html                 # 构建产物；可直接打开 / GitHub Pages 入口
├─ build.mjs                  # 零依赖打包脚本（同时做 JS 语法检查）
├─ src/
│  ├─ template.html           # 页面骨架
│  ├─ style.css               # v7 研究工具视觉系统（含深色与打印样式）
│  └─ js/
│     ├─ 00-data.js           # 工具函数、示例数据
│     ├─ 10-fetch.js          # 标识解析、API、页面、OpenAlex / PDF / 全文
│     ├─ 20-analysis.js       # 本地分析、评分、翻译、AI
│     ├─ 30-render.js         # 渲染与证据链
│     ├─ 40-tools.js          # 状态、入口编排、编辑台、分享、历史
│     └─ 50-ui.js             # 事件绑定与启动
├─ vendor/                    # 内嵌的 pdf.js 3.11.174 与可再分发许可
├─ tests/                     # 零依赖离线 / 在线浏览器 E2E
├─ docs/                      # 截图、设计系统、质量自评与 CI 模板
├─ README.md
├─ TESTING.md                 # 测试说明、覆盖矩阵与手动验证记录
├─ CHANGELOG.md               # 版本更新记录
├─ docs/DESIGN-SYSTEM.md      # v7 设计系统、硬规则与调研来源
├─ THIRD_PARTY_NOTICES.md
├─ .gitattributes
└─ .nojekyll
```

## 本地开发

要求：**Node.js ≥ 22**（测试用到内置 `WebSocket`）、本机 Chrome / Edge / Chromium。无需 `npm install`，没有运行时 npm 依赖。

```bash
npm run build            # 从 src/ 和 vendor/ 重建根目录 index.html
npm test                 # 离线 E2E（确定性，不依赖外网；约 10–20 秒）
npm run test:online      # 真实 arXiv + OpenAlex + Google 翻译 + Jina 兜底 E2E（需联网）
npm run docs:screenshots # 重新生成 docs/screenshots 里的截图
```

浏览器不在默认位置时，设置环境变量：

```powershell
$env:BROWSER_PATH = 'C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe'
npm test
```

```bash
BROWSER_PATH=/usr/bin/google-chrome npm test
```

构建把 `src/js/*.js` 按文件名顺序串接进同一个 IIFE，嵌入 `style.css` 和内联 pdf.js，输出单文件 `index.html`。修改源码后请重跑 `npm run build`，不要直接手改根目录产物。

## 测试与质量

- 自动化测试说明与最近一次验证记录见 [TESTING.md](TESTING.md)。
- 质量自评、扣分项与迭代记录见 [docs/QUALITY.md](docs/QUALITY.md)。
- 自动化覆盖：**离线 15 项 + 在线 9 项**。包括证据链优先（位置与首屏可见）、点结论直达原文句与焦点、虚线证据线（端点对齐 / 虚线 / 不拦点击 / 滚动跟随 / 切换依据 / 离开清理 / 390px 对齐）、上下文条切换依据并回到证据链（桌面 + 390px）、初始示例、移动端布局与紧凑工具栏、编辑台、真实/合成 PDF、API Key 分析与无效引用、AI 翻译、引用悬停、搜索、分享恢复、历史删除、打印 PDF、真实 arXiv 抓取、翻译兜底、元数据兜底、本地分享限制说明。

## 隐私与第三方请求

- 没有自建后端，也不会把 PDF 上传到服务器；PDF 解析在本机浏览器完成。
- API Key 只写入这台浏览器 `localStorage`；可一键清除。它不会进入分享链接或历史快照，但**不是加密存储**，公用电脑请用完清除。
- 运行时外部请求包括：OpenAlex、Crossref、Europe PMC、Semantic Scholar、arXiv；读取出版社页面时才尝试公开 CORS 中继 / Jina Reader；自动翻译会把**摘要句子**发给 Google 翻译公共端点；Jina Reader 会拿到被读取页面的公开 URL。**不会发送 PDF 文件或 API Key**。
- 含未发表内容时，请在「分析设置」关闭自动翻译。AI 分析只会把带编号的摘要句子发送到你填写的模型接口。

## 已知限制

- **本地文件的分享链接**只对装有同一文件的这台电脑有效，而且包含本机路径；界面会明确警告并把按钮改成“仍要复制本地链接”。要直接发给别人，请使用在线版 <https://circleoing.github.io/paper-compare/>，或部署到任意 http(s) 静态网站后再生成。分享内容不含全文，接收方打开后需重新抓取或上传 PDF。
- **公开数据源不由本项目控制**：Semantic Scholar 常触发 429 / CORS；Europe PMC 全文 XML 可能需 20–30 秒；公开 CORS 中继不稳定。界面会标明失败原因，不会静默编造。
- **没有摘要就无法自动对比**：若接口只返回标题元数据，需要手动粘贴摘要或上传 PDF。
- **PDF 识别是启发式**：不做 OCR，限 40 MB / 120 页；标题与摘要可能识别错，识别完后请核对，用编辑台修正。
- **付费墙不绕过**：仅展示摘要与原文链接；用户可自行上传合法获得的 PDF 全文到本机。
- **导出 PDF** 调用浏览器打印对话框后选“另存为 PDF”；未展开的全文不会进入打印稿。
- **自动翻译** 使用非官方的 Google 公共端点，可能限流或改变。已加缓存、重试和备用端点，但不适合当正式翻译服务。
- **AI 分析** 未绑定任何模型厂商；只验证 OpenAI 兼容协议和引用句号存在性，不保证语义蕴含正确。本仓库自动测试使用本地 mock，未使用真实厂商 Key 做 CI 联调。
- **剪贴板**：无头自动化环境无法可靠验证真实剪贴板写入；若自动复制失败，界面会选中链接并提示按 Ctrl+C。链接生成与恢复已验证。
- **移动端添加论文区仍整块展开**：证据链已进入 390×844 首屏，但入稿表单占据上半屏；本轮没有默认折叠成一行，以免把核心入口藏起来。
- **编辑器仍是长表单**：2 篇以上时需要内部滚动，尚未按论文折叠或分 Tab。
- **视觉验收以你的尺度为准**：v7.0 独立评审 7.6、自评 7.5；加入虚线证据线后的 v7.1 独立评审为 7.8、自评 7.6；都不是你的评分。完整评分历史与剩余扣分见 [docs/QUALITY.md](docs/QUALITY.md)。
- **证据线的边界**：只画从当前“结论条”向下的可见依据句；如果另一条依据句在 sticky 条上方（例如 A9 已滚到顶部、B2 在其上方），它不会画一条向上的线——该依据仍保留在上下文条的 chip 中，可点击切换。多条依据同屏时，非当前依据线明显更淡；原文离开上下文条视野时证据线自动收起。
- **缩放验收范围**：已验证窗口 resize（1440→1100→768→390）、滚动、切换依据/主题与 CDP page scale 1.25；未在 iOS Safari / Android 真机做双指缩放验收。

## 设计说明与致谢

视觉方向从 v6 的“杂志编辑风”彻底改成“研究工具界面”。完整设计系统、令牌数值、对比度实测、硬规则逐条对照和参考链接见 [docs/DESIGN-SYSTEM.md](docs/DESIGN-SYSTEM.md)。核心参考：

- **去 AI 味规则**：[Hallmark](https://github.com/Nutlope/hallmark)（[gates.md](https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/references/gates.md)）直接点名 v6 的“奶油纸 + 高对比衬线 + 陶土色”是典型生成式外观，并列出了 eyebrow、tracked-caps、中圆点/箭头模板标点、彩色粗侧条、卡中卡、装饰状态点等 floor 级问题；[Taste Skill 2.6](https://github.com/Leonxlnx/taste-skill) 要求跳过无依据装饰、favour 一个主体；[Jakub's Skills](https://github.com/jakubkrehel/skills) 给出 1px 结构线、hover 仅限 hover 设备、图标描边、字距与动效时长的可执行值；[UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) 提供可访问性与单色 SVG 图标约束。
- **组件规范**：[shadcn/ui](https://ui.shadcn.com/docs/theming) 的 h-9/h-10 控件高度、完整状态与语义令牌；[21st.dev 质量规范](https://help.21st.dev/publishing/quality-guidelines) 的状态一致性、主题与可访问性；[v0 Design Systems](https://v0.app/docs/design-systems-2)、[Geist](https://vercel.com/geist/introduction) 与 [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines) 的 4px 网格、紧凑半径与边框只画一次。
- **产品布局**：[Linear](https://linear.app/now/behind-the-latest-design-refresh) 的“不争夺注意力、结构靠层级被感知”；[Notion](https://www.notion.com/) 的安静内容区；[Readwise Reader](https://readwise.io/read) 的“证据/高亮与来源文档联动”。

v7.0–v7.1 明确放弃：奶油纸、展示衬线、锈橙/陶土强调、深色锚点卡、编号章节、eyebrow、大写等宽标签、宽软阴影、渐变光晕、emoji 图标和 hover 放大。保留并强化的是证据琥珀高亮、松绿虚线证据线、浅色选中态与单绿强调。v5/v6 的 4/10 反馈、v6 的 7.6/7.9 自评/评审如何在 v7 被推翻，都如实记在 [docs/QUALITY.md](docs/QUALITY.md)。

PDF 解析使用 [Mozilla pdf.js](https://github.com/mozilla/pdf.js) 3.11.174（Apache-2.0）。许可证与第三方说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

> 本项目自身尚未指定开源许可证；发布前请按你的意愿添加 `LICENSE`（例如 MIT），再公开仓库。
