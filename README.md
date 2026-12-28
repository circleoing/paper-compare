# 论文对比 · Paper Comparator

单文件网页工具：扔任意两篇论文链接（或两篇 PDF）直接对比，每条结论都能
点回支撑它的原句，虚线证据链从结论连到原文句子；没有依据的结论明确标注，
摘要没报告的指标留空不编。

在线体验：https://circleoing.github.io/paper-compare/

## 这一版（v5 + DSH 精华合并）

- **版式与证据链（v5）**：添加论文 → 01 原文与译文（逐句编号、中英对照）→
  02 对比结论 · 证据链（点结论高亮原句 + 朱红虚线连接）→ 03 对比表 →
  04 术语表。顶栏只有「论文对比」。纸面暖白 + 墨色 + 朱红一色，细线分隔，
  无渐变/玻璃拟态/大圆角。
- **抓取（DSH 精华）**：任意链接直接对比——doi.org、带 DOI 的出版社页、
  arXiv、PubMed、Semantic Scholar、OpenAlex、ACL Anthology；自动提取
  DOI/arXiv/PMID/PMC 等标识。DOI 走 Crossref / Europe PMC / OpenAlex /
  Semantic Scholar 四源并行合并，单源限流不拖垮整篇，失败原因逐源汇报；
  arXiv 走 OpenAlex + Semantic Scholar 并行，Jina Reader 与 Atom 代理兜底；
  无标识链接读页面 meta 提取 DOI。请求带超时与 429/5xx 退避重试。
- **全文多级兜底**：用户粘贴/上传 PDF 全文 > Europe PMC 开放获取全文 XML >
  arXiv HTML（标注预印本）> OA/预印本 PDF 下载解析（直连 + 代理，标注预印本）
  > 诚实标注「仅摘要」+ 失败原因 + OA/DOI 链接并引导上传 PDF。付费墙全文
  绝不编造、不拿预印本冒充正式版。
- **两 PDF 直接对比**：添加区多选上传两篇 PDF，解析标题/摘要/全文后直接
  生成对比，全文自动接入「展开原文全文」。
- **自动翻译**：自定义论文逐句自动译中文（双端点兜底 + 本地缓存），
  示例译文不覆盖。
- **其余功能**：2–5 篇自定义、DOI 抓取、历史记录（localStorage）、
  可信度徽章（强支撑/弱支撑/无依据）、术语表悬停解释、引用悬停看原句、
  点击跳 DOI 官网、关键词搜索、深色模式、打印导出 PDF、分享链接
  （状态编码进 URL hash）、可选 AI 分析（自备 OpenAI 兼容 API Key，
  只存浏览器 localStorage）。

## 用法

直接用浏览器打开 `index.html` 即可（抓取类功能需要联网），无构建步骤。
示例为 AlphaFold（Nature 2021）vs ESMFold（Science 2023）真实摘要。

## 已知限制（诚实标注）

- 全文只对开放获取（OA）论文可自动抓取；ESMFold 正式版无 OA 全文，
  只有 bioRxiv 预印本 PDF（与正式版可能有差异），且该 PDF 下载可能被
  bioRxiv 限流，此时工具会标注失败并引导上传 PDF，不假装成功。
- arXiv 官方接口不支持浏览器跨域，改走 OpenAlex / Semantic Scholar 等
  兜底源；Semantic Scholar 无 Key 有限流（429 时自动隔离、其余源继续）。
- 知网等无 DOI 链接抓不了，会明确提示改粘 DOI/摘要。
- 分享链接把状态编码进 URL，论文多/摘要长时链接很长；file:// 下的
  分享链接不能跨电脑打开，工具会提醒。
- AI 分析质量取决于自备模型与 Key；生成结论务必逐条核对证据原句。
- PDF 摘要提取靠 Abstract 段落匹配，版式特殊的 PDF 可能提取不全，
  需人工核对。
