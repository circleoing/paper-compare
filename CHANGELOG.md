# Changelog

## v5.2 — 2026-12-28

### 信息密度与移动端
- 工具栏精简为“中英对照 / 分享链接 / 导出 PDF / 更多”；编辑、分析设置、主题、历史收进原生 `<details>` 菜单，点击外部或 Esc 自动收起。
- 移动端工具栏实测高度从三行收束到 **94px**，首层只保留 4 个入口；工具栏内的辅助信息在手机上隐藏。
- 移动端分析说明做两行截断，完整内容保留在 `title` 提示里；术语按钮触摸高度补到 38px。
- 分享弹窗文案去重：静态提示只保留一句，动态提示区分“网页模式”和“本地文件模式”。

### 品牌识别
- 新增原创“两页互证”标志：页眉字标、页脚徽记、内嵌 SVG favicon 使用同一视觉符号。
- 页眉刊号改为“VOL. 05 / 第二印次”，版本更新到 v5.2；补充 Open Graph 标题与描述。
- 页眉/页脚构成统一品牌 lockup，仍保持纸纹、墨黑、单朱红的编辑风格。

### 分享链接跨电脑说明
- 分享弹窗始终说明本地 `file://` 链接不能跨电脑发送、会暴露本机路径，并给出“部署到 http(s) 后再生成”的明确步骤。
- `file://` 模式复制按钮改为“仍要复制本地链接”，生成提示同步改为警告；http(s) 模式明确告知可跨电脑打开。
- 自动测试新增本地文件模式断言，验证警告文案、按钮文案与前置说明。

### 数据源稳定性
- `fetchJson` / `fetchText` 对 429、500/502/503/504、超时和瞬时网络错误做一次退避重试。
- arXiv 元数据：OpenAlex、Semantic Scholar 失败后优先用 Jina Reader 读取 `/abs/` 页（支持其 Markdown blockquote 摘要），仍失败再走 Atom 代理；修复了 Jina 摘要解析。
- 翻译备用端点保留，并新增在线回归测试（主端点被阻断时仍成功；修复语言标记混入译文）。
- 在线 E2E 新增“阻断 OpenAlex + Semantic Scholar，Jina Reader 兜底”的回归检查。

### 测试与工程
- 离线 E2E 扩充到 **14 项**，在线 E2E 扩充到 **8 项**；全部通过。
- 新增 `tests/screenshots.mjs` 与 `docs/screenshots/mobile-toolbar.png`；README、TESTING、质量自评同步更新。
- 保持零 npm 依赖；Node ≥ 22 + 本机 Edge/Chrome/Chromium 即可运行完整浏览器 E2E。
- 已推送到 GitHub 并启用 GitHub Pages：<https://circleoing.github.io/paper-compare/>（从 `main` 根目录部署）。
- 可选 GitHub Actions CI 模板保存在 `docs/github-actions-ci.yml`；由于推送用的 OAuth App 没有 `workflow` 权限，未直接激活。用有 `workflow` 权限的账号把它复制到 `.github/workflows/ci.yml` 即可启用。

## v5.1 — 2026-12-28

- 首个完整作品：单文件杂志编辑风论文对比工具；真实链接多源抓取、PDF 解析、开放获取全文、逐句翻译、证据链、API Key 分析、历史、分享、打印与深色主题。
- 初始功能 / 美观自评为 **8.5 / 8.3**，随后整理模块化源码、构建、14+ 项测试、文档与 CI，自评提升至 **8.7 / 8.4**。
