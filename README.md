# 论文摘要对比工具 · Paper Comparator

> 把 2–5 篇真实论文放到同一张编辑桌上。每条结论都能沿着句号找回原文；没报告的就留白，付费墙就标明。

一个**单文件、可直接打开**的论文对读工具。以证据链为第一工作区，视觉上是一张安静的编辑桌：米白、墨黑、单一锈橙，层级靠字号、字重、灰度和留白，而不是靠边框和装饰。支持真实链接抓取、PDF 本地解析、开放获取全文、逐句翻译、证据链、API Key 分析与导出。

当前版本：**v6.0**（更新记录见 [CHANGELOG.md](CHANGELOG.md)）

**在线访问**：<https://circleoing.github.io/paper-compare/> · **GitHub**：<https://github.com/circleoing/paper-compare>

![桌面端首屏](docs/screenshots/desktop.png)

| 证据链 | 手机首屏 | 手机工具栏与“更多”菜单 |
| --- | --- | --- |
| ![证据链与逐句依据](docs/screenshots/evidence.png) | ![移动端](docs/screenshots/mobile.png) | ![移动端工具栏](docs/screenshots/mobile-toolbar.png) |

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
- **证据链优先**：证据链是完成构建或 AI 分析后的第一个工作区，位于原文、对比表和术语表之前；页面会自动定位到这里。桌面端首屏即可看到结论列表与依据检查器的开头，移动端检查器排在结论列表之前。结论按强支撑 / 弱支撑 / 无依据分级并给出证据强度评分；检查器逐句展示原句和译文，点击结论会同步高亮原文中所有依据句。
- **引用超链接**：所有依据句编号是真实链接；悬停显示“哪篇论文、哪一句”，点击打开论文页面；没有外部地址时点击回到原句。
- **一句话总结**：AI 生成、原文摘录（本地规则）或人工示例，三种来源在界面上明确区分。
- **对比表**：摘要句数、摘要词数、关键数字、高频术语、共同术语、文献标识；未报告的值明确标注。
- **术语表**：AI 解释或摘要语境摘录；规则生成的条目不会冒充词典释义。
- **API Key 分析**：用户的 OpenAI 兼容 Key 只保存在本机浏览器；可生成结论、总结、术语与 AI 翻译。校验并剔除不存在的引用句号；无依据的结论强制标为无依据。
- **历史 / 分享 / 导出**：本地历史最多 20 条；分享状态压缩后写入 URL，不含 Key、历史和上传的全文；`file://` 本地模式下会明确警告链接包含本机路径、不能跨电脑发送，并把复制按钮改成“仍要复制本地链接”；http(s) 托管模式会说明可跨电脑打开。导出通过浏览器打印为 PDF，可关闭背景图形正常阅读。
- **克制的视觉系统**：UI 用无衬线，标题与证据检查器用衬线；只有米白、墨黑和一个锈橙强调色。没有纸纹、粗黑框、硬阴影或渐变。证据面板是深色锚点卡（暖色细边 + 3px 锈橙左边线），结论列表是浅色面板，当前项用浅底和左侧竖线标出。
- **编辑台与工具栏**：标题、作者、DOI 字段全宽单列，不再截断；摘要输入区加高到 180px。工具栏固定在顶部，统一为文字按钮，编辑、分析设置、主题、历史收进“更多”。移动端首层只保留“中英对照 / 分享链接 / 导出 PDF / 更多”，实测固定栏高度 96px。
- **暗色与品牌**：完整的深色主题（证据卡改为带暖边的棕黑，不再与页面糊在一起）、移动端单列布局和打印样式；原创“两页互证”标志、衬线字标 “Paper Comparator” 与一句 “A quiet desk for papers”。
- **其他**：深色主题、摘要搜索、中英对照开关、2–5 篇水平对比、离线示例数据、键盘操作与响应式布局。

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
│  ├─ style.css               # 编辑风视觉系统（含深色与打印样式）
│  └─ js/
│     ├─ 00-data.js           # 工具函数、示例数据
│     ├─ 10-fetch.js          # 标识解析、API、页面、OpenAlex / PDF / 全文
│     ├─ 20-analysis.js       # 本地分析、评分、翻译、AI
│     ├─ 30-render.js         # 渲染与证据链
│     ├─ 40-tools.js          # 状态、入口编排、编辑台、分享、历史
│     └─ 50-ui.js             # 事件绑定与启动
├─ vendor/                    # 内嵌的 pdf.js 3.11.174 与可再分发许可
├─ tests/                     # 零依赖离线 / 在线浏览器 E2E
├─ docs/                      # 截图、质量自评与 GitHub Actions CI 模板
├─ README.md
├─ TESTING.md                 # 测试说明、覆盖矩阵与手动验证记录
├─ CHANGELOG.md               # 版本更新记录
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
- 自动化覆盖：**离线 15 项 + 在线 9 项**。包括证据链优先（位置与首屏可见）、初始示例、移动端布局与紧凑工具栏、编辑台、真实/合成 PDF、API Key 分析与无效引用、AI 翻译、证据链、引用悬停、搜索、分享恢复、历史删除、打印 PDF、真实 arXiv 抓取、翻译兜底、元数据兜底、本地分享限制说明。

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

## 设计说明与致谢

视觉方向是“安静的编辑工作台”，而不是“带报刊元素的网页”。v6.0 参考的是真实产品与编辑设计中的取舍：

- [Linear — A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh)：不争夺注意力，结构靠留白与层级被感知，而不是靠边框和对比度堆出来。
- [Notion](https://www.notion.com/)：衬线标题 + 无衬线正文的分工，克制的暖灰界面，圆角只出现在真正需要容器感的地方。
- [Readwise Reader](https://readwise.io/read)：阅读器把注意力留给正文；元数据是小号、低对比度的辅助信息，高亮和引用才是视觉重点。
- [Stripe Press](https://press.stripe.com/) 与杂志排版：大字号衬线标题、紧凑引题、明确的栏宽与行高节奏，以及有节制的单强调色。
- [Radix Themes](https://www.radix-ui.com/themes) 与 [Geist](https://vercel.com/geist/introduction)：中性灰阶、清晰的控件状态、轻微而一致的圆角与阴影。

刻意避开：紫蓝渐变、玻璃拟态、圆角 Bento、emoji 功能卡、粗黑描边加硬阴影、纸纹背景，以及用装饰边框制造“高级感”。上一版 v5.2 被用户评为 4/10，正是因为它把编辑风做成了表面装饰，还把证据链放在原文之后；v6.0 的改法记录在 [CHANGELOG.md](CHANGELOG.md) 与 [docs/QUALITY.md](docs/QUALITY.md)。

PDF 解析使用 [Mozilla pdf.js](https://github.com/mozilla/pdf.js) 3.11.174（Apache-2.0）。许可证与第三方说明见 [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)。

> 本项目自身尚未指定开源许可证；发布前请按你的意愿添加 `LICENSE`（例如 MIT），再公开仓库。
