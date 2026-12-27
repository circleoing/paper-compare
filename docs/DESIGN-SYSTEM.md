# v7.0–v7.1 设计系统：从“编辑风模板”改为“研究工具界面”

本文件先于 v7.0 视觉实现写成，记录查到的参考、硬规则、令牌和取舍；v7.1 追加“虚线证据线”规范。截图实现后如有数值调整，会同步回写。

## 0. 为什么 v6.0 仍然被评“AI 味”

用户对 v6.0 的反馈：证据链必须恢复“点结论直达原文句”；当前“太丑、太有 AI 味”。对照查到的公开规则，v6.0 几乎逐条命中典型的生成式设计：

| v6.0 做法 | 命中的规则 |
| --- | --- |
| 奶油底 `#f6f5f1` + 高对比衬线大标题 + 锈橙/陶土强调色 + 深色锚点卡 | Hallmark gate 65：“cream paper + high-contrast serif display + terracotta/clay accent”是最容易被识别的生成式外观；应至少换掉强调色、纸色、展示字体中的一条 |
| 标题前的小标签、`EVIDENCE / 依据链`、`ISSUE 06`、`PAPER A`、`ORIGINAL TEXT` | Hallmark floor：eyebrow（54）、tracked-caps label（67） |
| 中圆点串联元信息（`A · B · C`）、按钮文字后的箭头、装饰性状态点 | Hallmark floor：template punctuation（63） |
| 大标题里一个词变色（“再读论文。”） | Hallmark：accented word in heading（38iii） |
| 渐变光晕背景、大圆角卡片、大阴影、3px 彩色侧条 | Hallmark：glow and wash（29）、thick coloured side stripe（3）；与用户“1px 发丝边框替代大阴影”直接冲突 |
| 偏小的标签字号（10–11px） | Hallmark 75、Jakub better-typography：界面文字不宜低于 12px |
| 所有元素都靠“编辑风装饰”表达气质 | Taste Skill 2.6：不要 decorative rules、invented marks、01/02、eyebrows、uppercase mono labels |

v7.0 的结论不是继续修 v6.0，而是换掉被点名的三条轴——**纸色、展示字体、强调色**——并把界面按“工具/工作台”而不是“杂志首页”来做。

## 1. 查到的参考与采用内容

### 1.1 去 AI 味 skill

- **Hallmark（Nutlope/hallmark）** — [README](https://github.com/Nutlope/hallmark)、[gates.md](https://github.com/Nutlope/hallmark/blob/main/skills/hallmark/references/gates.md)
  - Floor 级禁用：纯 `#000/#fff` 作为颜色、紫色到蓝/粉或青色渐变、eyebrow、tracked-caps 标签、中圆点/箭头模板标点、emoji 当图标、卡中卡、彩色粗侧条、同一元素多个 hover 效果、hover 整卡放大、焦点环淡入。
  - Gate 65：直接点名“奶油纸 + 高对比衬线 + 陶土色”的生成式外观，要求至少移动一条轴。
  - Gate 39b：app 界面控件高度 **32–40px**，并保留 44px 触控热区。
  - Gate 75：正文不低于 12px、功能性文字不低于 11px；Gate 26a：focus-visible 立即显示、至少 3:1。
  - Hallmark 自己说明：营销页规则在 app screen 上让位；**密集型工作台不要把 landing page 的 80 词/屏、120px 分节间距照搬**。
- **Taste Skill 2.6（Leonxlnx/taste-skill）** — [README](https://github.com/Leonxlnx/taste-skill)、[design-taste-frontend](https://github.com/Leonxlnx/taste-skill/blob/main/skills/taste-skill/SKILL.md)
  - 一个主体或一个排版想法占主导；留白；跳过装饰线、01/02、eyebrow、大写等宽标签、卡片三连、徽章和 glow。
  - 除非已有品牌或需求指定，不用衬线；one-color icons；避免预设紫色和霓虹。
  - 仪表盘从任务开始：答案旁边放证据；标签、值、单位一起读。
- **Jakub's Skills（jakubkrehel/skills）** — [better-ui](https://github.com/jakubkrehel/skills/blob/main/skills/better-ui/SKILL.md)、[better-typography](https://github.com/jakubkrehel/skills/blob/main/skills/better-typography/SKILL.md)、[better-motion](https://github.com/jakubkrehel/skills/blob/main/skills/better-motion/SKILL.md)、[better-colors](https://github.com/jakubkrehel/skills/blob/main/skills/better-colors/SKILL.md)
  - “Shadows for elevation, borders for structure”；本任务进一步采用 **无阴影 + 1px 发丝边框**。
  - 圆角同心：`outer = inner + padding + border`；hover 只在 `@media (hover: hover)`；图标 `currentColor`、描边随字重（400→1.75px 左右）；点击区 24px 最小、触控 44px、桌面 40px。
  - 字号角色化；≥24px 标题 tracking `-0.01em` 到 `-0.02em`，正文 0；显示 1.1、标题 1.2–1.3、正文 1.5–1.6；数字 `tabular-nums`；正文 60–75ch。
  - 高频 hover 反馈 ≤150ms；只过渡具体属性，禁止 `transition: all`；reduced-motion 必须处理。
  - 颜色是语义令牌：一个中性色阶、一个强调色阶、只保留产品真正使用的状态色；不得用颜色作为唯一信息载体。
- **UI/UX Pro Max（nextlevelbuilder/ui-ux-pro-max-skill）** — [SKILL.md](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/blob/main/.claude/skills/ui-ux-pro-max/SKILL.md)
  - 可访问性与触控优先；SVG 图标而不是 emoji；一个主 CTA；动效只用 transform/opacity 并尊重 reduced-motion；密集工具避免重度模糊。

### 1.2 组件与设计系统规范

- **shadcn/ui** — [Theming](https://ui.shadcn.com/docs/theming)、[Button](https://ui.shadcn.com/docs/components/base/button)、[Input](https://ui.shadcn.com/docs/components/base/input)、[Card](https://ui.shadcn.com/docs/components/base/card)
  - 默认按钮/输入高度 **h-9 = 36px**，大按钮 h-10 = 40px；输入与相邻按钮同高；状态覆盖 hover/focus/active/disabled；语义变量（background/foreground/border/muted/primary/destructive/ring）。
  - 默认 radius 10px，控件实际取 md = 8px；本任务因密度更高取控件 6px、标签 4px、面板 8px、弹层 10px，遵循 v0/Jakub 的紧凑半径与同心原则。
- **21st.dev** — [Quality Guidelines](https://help.21st.dev/publishing/quality-guidelines)（通过搜索索引与 [按钮指南](https://21st.dev/blog/react-button-components) / [动效指南](https://21st.dev/blog/animated-component-libraries) 读取；原质量页当前 308 重定向，未能直接打开）
  - 状态一致、明暗主题、语义 token、真实内容与空/错/加载态、键盘与对比度、loading 不改变按钮宽度。采用这些约束；不采用其营销动效套路。
- **v0 / Vercel / Geist** — [Web Interface Guidelines](https://github.com/vercel-labs/web-interface-guidelines)、[v0 Design Systems 2.0](https://v0.app/docs/design-systems-2)、[Geist Materials](https://vercel.com/geist/materials)、[v0 设计语言抽取](https://github.com/Manavarya09/design-extract/blob/main/website/public/gallery/v0-dev/v0-dev-design-language.md)
  - 4px 间距网格；圆角 4/8/12/16 一档到底；边框只画一次；不使用渐变和背景图；每个控件都有完整状态。

### 1.3 产品布局

- **Linear** — [A calmer interface for a product in motion](https://linear.app/now/behind-the-latest-design-refresh)
  - 不争夺注意力；结构靠留白与层级被感知；辅助信息退后；hover 反馈短而轻。
- **Notion** — [工作区](https://www.notion.com/help/intro-to-workspaces)
  - 内容区保持安静，边界用细线而不是层层卡片；页面标题与正文层级明确。
- **Readwise Reader** — [Highlights, Tags, Notes](https://docs.readwise.io/reader/docs/faqs/highlights-tags-notes)、[Appearance](https://docs.readwise.io/reader/docs/faqs/appearance)
  - 证据（高亮）与来源文档联动；阅读区专注正文，元信息退为辅助；高亮是文本级浅底，不抢正文。**本版采用“点结论直达原文句”的联动模式**，并把检查器做成浅色发丝面板，而不是深色大卡。

## 2. 设计决定（按用户硬规则逐条）

| 用户硬规则 | v7.0–v7.1 落地 |
| --- | --- |
| 消灭纯黑纯白，用灰阶 | 所有表面、文字、边框均为带轻微绿灰冷调的灰阶；最亮表面 `#fafbf9`，最深正文 `#1c201d`；深色主题最亮文字 `#e9ede8`、最暗背景 `#141714`；代码里不出现 `#000/#fff` |
| 1px 发丝边框替代大阴影 | 全站无 `box-shadow`；卡片/面板/弹层/按钮/输入框全部 1px 实线；浮层用边框 + 纯色背景 + 遮罩区分，不靠阴影 |
| 大标题紧凑字距 | H1 `clamp(26px, 2.6vw, 32px)`、`600`、`line-height 1.15`、`letter-spacing -0.03em`（1440 实测 32px）；H2 22px / `-0.02em`；不再使用衬线展示字 |
| 组件紧凑 h-9 / h-10 | 工具栏、输入、Tab、普通按钮、菜单项、添加结论 = 36px（h-9）；主操作 = 40px（h-10）；文件选择 / 全文按钮 / 图标关闭 = 32px；手机工具栏按钮 = 40px、总高 100px，入稿 Tab = 44px |
| 严禁蓝紫渐变 | 无任何渐变；全站背景为纯色灰阶；强调色为低饱和松绿 `#2f6b54` |
| 严禁 emoji 当图标，用单色线性图标 | 全站统一一套 24 viewBox、1.75 描边、`currentColor` 的线性 SVG：logo、链接、上传、剪贴板、搜索、加号、关闭、下拉、勾/叉、外链。功能按钮不再用 `＋ × ▾ ↗ →` 等文字符号 |
| 严禁 hover 整体放大 | 无任何 hover/active transform、scale、translate；hover 只改背景色/文字色/边框色，且放在 `@media (hover:hover)` 内 |
| 先找参考定设计系统再重做 | 即本文件；所有令牌与组件规则先在此确定，再改 `src/style.css`、`src/template.html` |
| 证据链保持点结论直达原文句 | 点击结论 → 更新检查器 → 高亮全部依据句 → 把首个依据句滚入视口并聚焦；桌面与手机一致。AI 分析/手动批注不额外跳转；构建完成仍定位到证据链 |
| 虚线连接结论与原文句，滚动/缩放跟随，移动端等效 | 固定 SVG 覆盖层从 sticky“当前结论”条底部端口沿卡片左留白画到每个依据句；活动依据用 2.1px / `7 4` 长虚线 + 大端帽，其他依据 1.4px / `3 5` 淡虚线；滚动、resize、visualViewport、ResizeObserver 后 rAF 重算；手机上下文条换行、证据线沿左内边距延续 |

## 3. 令牌

### 3.1 颜色（浅色 / 深色）

| 语义 | 浅色 | 深色 | 用途 |
| --- | --- | --- | --- |
| canvas | `#f2f4f1` | `#141714` | 页面底色 |
| surface | `#fafbf9` | `#1b1e1b` | 卡片、面板、输入框 |
| surface-2 | `#eceeeb` | `#222622` | 选中行、检查器底、搜索框 |
| surface-3 | `#e2e5e1` | `#2a2f2a` | 悬停、标签底 |
| ink | `#1c201d` | `#e9ede8` | 一级文字、主按钮底 |
| ink-2 | `#454b46` | `#c2c8c0` | 二级文字 |
| ink-3 | `#646b64` | `#98a096` | 说明、元信息（对比度 ≥4.5:1） |
| ink-4 | `#8a9089` | `#6e756d` | 禁用/装饰性辅助（仅 ≥3:1 用途） |
| border | `#dde1dc` | `#2d322d` | 结构发丝线 |
| border-strong | `#c9cec8` | `#3c433c` | 分隔强调 |
| control-border | `#888f88` | `#697169` | 表单边缘（≈3:1） |
| accent | `#2f6b54` | `#7fb79c` | 链接、选中标记、focus |
| accent-ink | `#245443` | `#a6d3bd` | 浅底上的强调文字 |
| accent-soft | `#e4efe8` | `#1e3329` | 选中行、证据/强支撑浅底 |
| highlight | `#f5edcc` | `#34301f` | 依据句、搜索命中 |
| highlight-strong | `#efe1ae` | `#403a22` | 聚焦依据句 |
| highlight-line | `#cfbf86` | `#766631` | 聚焦依据句边缘 |
| warn | `#835a22` | `#d2aa70` | 弱支撑、注意 |
| danger | `#9c4534` | `#e09a8c` | 无依据、错误 |
| focus | `#2f6b54` | `#8fc4a9` | focus-visible 2px outline |

实测对比度（WCAG 2.x）：浅色 ink/ink-2/ink-3 对 surface 为 15.9 / 8.6 / 5.3；深色为 14.2 / 9.9 / 6.3；accent 对 surface 浅 6.0、深 7.3；强调按钮文字对墨色底 15.9（浅）/14.2（深）。表单边缘（`--control-border`）对 surface 浅 3.2、深 3.3。`--ink-4` 只用于占位/装饰，不承担正文信息。

### 3.2 字体

- 唯一字体族：系统 UI 无衬线（`-apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", sans-serif`）。不加载网络字体，保持单文件离线；系统字在 Windows / macOS 都能正确呈现中英文。
- **不使用衬线展示字**（Hallmark 65 / Taste：除非品牌指定）。DOI、引用编号只用 `font-variant-numeric: tabular-nums`，不再用等宽字体做装饰。
- 字重只用 400 / 500 / 600 三档。
- 字号角色：
  - H1：`clamp(26px, 2.6vw, 32px)` / 1.15 / 600 / -0.03em（1440×1000 实测 32px，行高 36.8px；390px 下 30px）
  - H2（区块标题）：22px / 1.25 / 600 / -0.02em
  - 论文标题 / 证据结论：17px、16px / 600 / -0.01em
  - 正文 / 原句：15px / 1.65；摘要句 15px
  - UI 正文：14px / 1.55
  - 控件、标签：13px / 500–600
  - 说明、元信息：12px–12.5px；最小功能性文字 11.5px（仅非关键计数/提示）
- 行宽：原句与中文译文在桌面 2 栏卡片中自然落在约 55–70ch；说明文字 `max-width` 控制在 60–70ch。

### 3.3 间距、圆角、高度、动效

- 间距：4px 网格；常用 4 / 8 / 12 / 16 / 20 / 24 / 32 / 40 / 48。区块间距 28px（移动 24px），工作区内部 12–16px；组间 ≥ 组内 2 倍。
- 圆角：控件/按钮/输入 6px；标签/chip 4px；卡片/面板 8px；弹层/菜单 10px；不使用 18–22px 大圆角，不使用胶囊（除个别计数）。
- 高度：`--control-h: 36px`、`--control-h-lg: 40px`、`--control-h-sm: 32px`（仅用于文件选择、全文按钮、关闭图标等次级控件）；主工具栏 36px、移动工具栏 40px/总高 100px、入稿 Tab 44px。
- 边框：统一 1px；结构线 `--border`；输入边缘 `--control-border`；不使用粗侧条。
- 阴影：无。交互反馈只用背景/边框/文字色变化。
- 动效：hover 背景 120ms ease-out；焦点环立即显示；不使用 bounce、不缩放；`prefers-reduced-motion` 下禁用过渡/动画与平滑滚动（JS 已处理）。

### 3.4 图标

- 一套自绘 24×24 viewBox 线性图标，`fill:none`、`stroke:currentColor`、`stroke-width:1.75`、圆头圆角；尺寸 14–16px；文字旁的图标与字重匹配；所有装饰性 SVG `aria-hidden="true"`。
- 图标清单：品牌双页、链接、上传、剪贴板、搜索、加号、关闭、下拉、勾、叉、警示、外链、设置/编辑/主题/历史（菜单）。
- 不使用 emoji、不使用符号字体、不混用图标库。

## 4. 布局与组件

### 4.1 页面结构（证据链第一）

1. 顶栏：仅品牌（双页线稿 + “Paper Comparator / 论文对比工作台”），高度 48px，底部 1px 发丝线；去掉 Vol./年份/eyebrow/“A quiet desk for papers”/“本地优先”徽标。
2. 起始区：左侧 H1（32px）+ 一句说明，右侧添加论文面板；无独立 eyebrow、无中圆点特性列表。1440×1000 实测：入稿台底边 y≈362，证据链标题顶 y≈473，检查器 y≈543，首条原句 y≈664。390×844 实测：入稿台底边 y≈446，证据标题 y≈595，检查器 y≈660，结论正文 y≈702，首个依据编号 y≈802。
3. 工具栏：sticky 顶部，内容宽度 + 负边距贴边，桌面高 54px；包含“示例对照”、证据链/原文/对比表/术语锚点、搜索（h-9）、4 个操作入口（h-9）。≤900px 隐藏工具栏锚点、在结果条显示锚点；≤640px 再隐藏结果条锚点，只保留统计摘要，移动工具栏两行、总高 100px。无圆角悬浮胶囊、无 backdrop blur、无大阴影。
4. 结果摘要条：一行统计，用间距分隔，不用中圆点。
5. 证据链工作区（第一区块）：单个发丝容器，左侧结论列表（surface）+ 右侧检查器（surface-2），中间 1px 竖线；桌面检查器 sticky；移动端检查器排在结论之前。
6. 原文与译文：顶部新增 sticky 上下文条，显示当前结论、全部依据句切换与“回到证据链”；然后才是两篇原文卡片。
7. 对比表、术语表、单行页脚。

### 4.2 关键组件

- **按钮**：默认 h-9、圆角 6、1px 边框、surface 底、ink 字；主按钮 40px、ink 底、surface 字；ghost 无边框；small 也是 h-9（菜单项同为 36px）；文件选择、全文按钮、关闭图标等次级控件 32px；disabled 降低对比度 + `not-allowed`；hover 只变底色。
- **输入**：h-9（textarea 由 rows 决定），1px control-border，focus 用 2px outline + 边缘变 accent，不做边框宽度跳动；与相邻按钮同高。
- **Tab**：h-9；容器 surface-2 圆角 6；激活项 surface 底 + 1px 发丝边；无阴影；手机 44px 高。
- **Badge**：20px 高、1px 边框/浅底、4px 圆角、11.5px/500；强支撑 = accent-soft + accent-ink；弱支撑 = warn-soft + warn；无依据 = danger-soft + danger；open access = 浅绿；paywall = 灰。
- **结论行**：行间 1px 分隔；选中项 accent-soft 底 + 编号变 accent，无粗色条；标题 14px/500；分数与来源用 11.5–12px 辅助字。
- **检查器**：surface-2 底、无独立卡片阴影；标题行是“依据链 / 01 / 10 / 强支撑 / 可信度 88”，无大写英文 kicker；结论 16px/600；依据项用 1px 顶部发丝线，英文原句 15px，译文左侧 1px 发丝线。
- **原文句**：15px/1.65；编号 11.5px；hover 仅浅底；依据句浅琥珀底；聚焦依据句加深底 + 1px 高亮边；焦点由脚本设置到首个依据句。
- **引用 chip**：22px 高、4px 圆角、1px 边框、tabular-nums；hover 变 accent-soft；外部链接打开论文页，内部链接定位原句。
- **弹层**：dialog 1px 边框、10px 圆角、纯色遮罩（不重度模糊）、无阴影；菜单 10px 圆角、1px 边框；关闭按钮 32px 线性 × 图标。
- **原文上下文条**：位于原文区顶部，`position: sticky` 在工具栏下方；显示“当前结论 02 / 10 + 结论摘要（单行省略）+ 全部依据句 chip + 回到证据链”。当前依据句用松绿实底 + `aria-current="true"`；手机端文本换到第二行、条高约 65px，避免把结论挤成 18px。原句落点由脚本按“工具栏高度 + 上下文条高度 + 22px 间距”动态计算，不写死断点。
- **虚线证据线**：固定 SVG 覆盖层（`z-index:40; pointer-events:none; aria-hidden="true"`）。每个论文卡片上的目标句共用一个 rail（`x = 句子 left − 5px`，落在卡片左内边距，不压正文）；端口在上下文条底边 `bottom + 3px`；分支以 6px 圆角在句子垂直中心拐入，端点在 `句子 left + 1px`。节点：非活动 r 3.3 / 内点 r 1，活动 r 4.6 / 内点 r 2.3。活动主干只画到当前依据句的 y，其后的延续段降为 38% 淡虚线；其他依据的节点与分支保持淡。颜色复用 `--accent` / `--accent-ink` 与 surface 描边，不新增色相。打印、弹窗打开、上下文条不可见、无依据结论时隐藏/清理；不接管点击与选择。
- **空态/错误**：虚线 1px 容器；错误用 danger 色 + 明确文字，不靠颜色单独表达。

### 4.3 交互契约

- 点击任意结论（含当前项）：设置 `S.active`、`S.focusedRef = 首个依据`、渲染检查器、高亮全部依据句，并将首个依据句滚动进视口、聚焦；位置计算避开 sticky 工具栏与上下文条（动态读取两者高度）。1440×1000 落点 top≈126px；390×844 落点 top≈199px；640px 边界不遮挡。
- 没有依据的结论：不滚动、不伪造原句；检查器明确“无原文依据”。
- 构建 / AI 分析 / 历史恢复 / 分享恢复：定位到证据链；AI 与手动添加结论不再额外跳原文。
- 结论内句号 chip：外部打开论文页面；无外链时定位原文句。
- 桌面工具栏提供“证据链 / 原文 / 对比表 / 术语”锚点；原文上下文条的“回到证据链”在所有宽度可用（移动端借此替代重复的区块导航行）。
- 点击上下文条内的依据 chip：切换当前句、高亮并在原文中定位到该句；整行结论（含 foot 空白）都可点击。
- 证据线在每次 `updateSentenceHighlights`、搜索高亮、翻译显隐、全文展开/收起、字体加载、滚动、resize、`visualViewport` resize/scroll、ResizeObserver 回调后用 `requestAnimationFrame` 重算；端点与句子中心偏差要求 ≤1.5px。上下文条下方的证据句才绘制；位于 sticky 条上方的其他依据不画向上的线，仍可从 chip 切换；另一切换依据、返回证据链或滚离原文会清理覆盖层。

## 5. 已知偏离与理由

- **系统字体而非展示字体**：单文件、离线、无网络字体；Hallmark gate 1 的展示字规则属 Reflex，工作台选择系统 UI 字并靠字号/字重/字距建立层级。
- **区块标题 22px 而非 40px+、区块间距 24–28px**：Hallmark 的 78/59 面向 landing page；本工具是 app / workbench，采用其 app 例外与用户“紧凑 h-9/h-10”的硬规则。
- **无阴影**：比 Jakub “浮层可用小阴影”更严格，遵循用户硬规则；浮层改用 1px 边框 + 遮罩 + 底色区分。
- **仍保留单强调色松绿**：避开 v6 的陶土/锈橙；用于链接、选中、强支撑与 focus，不用于大面积填色。
- **没有采用营销页常见装饰**：无大圆角、无插画、无渐变、无头像/客户 logo、无滚动动画。
- **移动端入稿台仍整块展开**：评审建议在数据载入后收成一行以再给证据约 150px；本轮未做，因为会把“添加/替换论文”核心入口藏起来。390×844 下证据标题/结论已进入首屏，但 A2 在 y≈802、原句从约 827 才开始。
- **编辑器仍是长表单**：两篇论文按顺序堆叠，B 摘要落在折叠线下；未按论文折叠或分 Tab。
- **紧凑 vs 触控**：主控件满足 h-9/h-10，但 ref chip（22px）、上下文依据 chip（手机 28px）、返回链接、搜索/添加（36px）小于 44px 推荐值。
- **字体与品牌**：只用系统无衬线，无定制字体；品牌靠双页线稿 + 松绿点 + 排版，没有插画或独立图形资产。
- **证据线边界**：起点是 sticky 当前结论条，不是滚出视野的原结论卡；位于 sticky 条上方的依据句不画向上线；真实 iOS/Android 双指缩放未人工验收（只做了 CDP page scale 1.25 与桌面/视口 resize）。活动线按用户要求保持“虚线”，没有采纳评审“活动线改实线”的建议，只通过更长/更粗的虚线与更大实心端帽建立主次。

## 6. 评审与验证（v7.0–v7.1 最终）

- 独立评审 `visual-critic-v7`：第一轮 **7.1/10**（首屏仍让位 hero、跳转缺上下文与切换、分享/页脚/隐私文案重复、编辑器满）；逐项修复后复评 **7.6/10**（“达到 7.5，刚过线”）。剩余非阻塞：移动首屏证据贴底、编辑器长表单、提示语措辞（已改为“点击 A2 等编号可打开论文页面”）。
- v7.1 虚线证据线复核：同一评审给出 **7.8/10**，称“成立且好看：松绿细虚线+空心环节点克制，有阅读批注的手工感，不AI；明暗、桌面与手机都协调”，并确认“结论 → 原文句”的关系清楚。其“活动线改实线/端帽更大/远距淡线更安静”的建议中，实线未采纳（保留虚线），端帽与远距淡线已采纳。
- 去 AI 味审计 `deai-auditor-v7`：修复后 **通过 1/2/3/5/6/7/9/10；部分 4/8/11；无不通过**。部分项是触控尺寸、极少量标点/品牌绿点与残余样式，已记录在 QUALITY。
- 机制验证：离线 15/15、在线 9/9；浏览器计算样式无纯黑白背景、无 `box-shadow`、无渐变；hover 块无 transform；控件 36/40、菜单 36、移动按钮 40、Tab 44；桌面/手机直达原文与上下文切换通过断言。
- 自动化不能证明“好看”或“没有 AI 味”；评审分数是估计，用户评分仍待反馈。
