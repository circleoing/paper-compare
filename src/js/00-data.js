"use strict";
(() => {
/* ───────────────────────── 1. primitives & example data ───────────────────────── */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const L = "ABCDE";
const LEVEL = { strong: "强支撑", weak: "弱支撑", none: "无依据" };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
/* One monochrome line-icon set. 24px grid, 1.75 stroke, currentColor. No emoji, no symbol fonts. */
const ICON_PATHS = {
  plus: '<path d="M12 5v14M5 12h14"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  chevronDown: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12 4.5 4.5L19 7"/>',
  alert: '<path d="M12 4 3 20h18L12 4Z"/><path d="M12 10v5"/><circle cx="12" cy="17.2" r=".5" fill="currentColor" stroke="none"/>',
  external: '<path d="M14 5h5v5"/><path d="M19 5 10 14"/><path d="M9 6H7a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h9a2 2 0 0 0 2-2v-2"/>'
};
const icon = (name, cls = "") => `<svg class="ico${cls ? " " + cls : ""}" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${ICON_PATHS[name] || ""}</svg>`;
const uid = (() => { let n = 0; return p => `${p}-${++n}-${Date.now().toString(36)}`; })();
const sleep = ms => new Promise(r => setTimeout(r, ms));
const clamp = (n, a, b) => Math.min(Math.max(n, a), b);
const unique = a => [...new Set(a)];
const store = {
  get(k, fallback = null) { try { const v = localStorage.getItem(k); return v == null ? fallback : JSON.parse(v); } catch { return fallback; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch { return false; } },
  remove(k) { try { localStorage.removeItem(k); } catch {} }
};
const fmtWhen = t => new Date(t).toLocaleString("zh-CN", { month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
const shortTitle = (t, n = 34) => { t = String(t || ""); return t.length > n ? t.slice(0, n - 1).trimEnd() + "…" : t; };
const htmlParser = new DOMParser();
function htmlText(s) {
  if (!s) return "";
  const doc = htmlParser.parseFromString(String(s), "text/html");
  return (doc.body.textContent || "").replace(/\s+/g, " ").trim();
}
const cleanTitle = s => htmlText(s).replace(/\s+/g, " ").replace(/\.$/, "").trim();
const cleanAbstract = s => htmlText(s).replace(/^abstract\b[\s:.\-–—]*/i, "").replace(/\s+/g, " ").trim();
const cleanHeading = s => htmlText(s).replace(/\s+/g, " ").trim();
const validUrl = u => /^https?:\/\//i.test(String(u || "").trim());
function splitSentences(text) {
  const t = String(text || "").replace(/\s+/g, " ").trim();
  if (!t) return [];
  let parts;
  if (typeof Intl !== "undefined" && Intl.Segmenter) {
    const seg = new Intl.Segmenter(undefined, { granularity: "sentence" });
    parts = [...seg.segment(t)].map(x => x.segment.trim());
  } else {
    parts = t.match(/[^.!?。！？]+[.!?。！？]+["”’']?|[^.!?。！？]+$/g) || [t];
  }
  return parts.map(x => x.trim()).filter(x => /[\p{L}\p{N}]/u.test(x) && x.length > 1);
}
const refsOf = c => unique(String(c.evidence || "").trim().split(/\s+/).filter(Boolean));
const numbersIn = t => unique(String(t || "").match(/\d[\d,.]*\s*(?:%|％|million|billion|thousand|years?|parameters?|亿|万|年)?/gi) || []).slice(0, 14);
const numberWordCount = t => String(t || "").trim() ? String(t).trim().split(/\s+/).length : 0;
const sourceHost = u => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return ""; } };

/* 示例数据逐句经过人工校对；它是展示内容，不冒充抓取或 AI 输出。 */
const EXAMPLE = {
  papers: [
    {
      id: "ex-af", title: "Highly accurate protein structure prediction with AlphaFold",
    meta: "Jumper et al.，Nature 2021，596:583–589，DOI 10.1038/s41586-021-03819-2",
      oneline: "用深度学习结合进化比对信息，让蛋白质三维结构预测在多数情况下接近实验精度。",
    onelineSource: "curated", sources: [{ name: "示例数据（人工校对）", ok: true, detail: "Nature 2021，AlphaFold" }],
      url: "https://doi.org/10.1038/s41586-021-03819-2",
      links: { doi: "10.1038/s41586-021-03819-2", pmcid: "PMC8371605", url: "https://doi.org/10.1038/s41586-021-03819-2" },
      translation: { status: "done", engine: "curated" },
      fulltext: { status: "idle" },
      sentences: [
        ["Proteins are essential to life, and understanding their structure can facilitate a mechanistic understanding of their function.", "蛋白质是生命所必需的，理解其结构有助于从机理上理解其功能。"],
        ["Through an enormous experimental effort, the structures of around 100,000 unique proteins have been determined, but this represents a small fraction of the billions of known protein sequences.", "经过巨大的实验努力，人们已测定约 10 万种独特蛋白质的结构，但这只占已知数十亿条蛋白质序列的一小部分。"],
        ["Structural coverage is bottlenecked by the months to years of painstaking effort required to determine a single protein structure.", "结构覆盖率的瓶颈在于：测定单个蛋白质结构需要数月到数年的艰苦工作。"],
        ["Accurate computational approaches are needed to address this gap and to enable large-scale structural bioinformatics.", "需要准确的计算方法来填补这一空白，并支撑大规模结构生物信息学。"],
        ["Predicting the three-dimensional structure that a protein will adopt based solely on its amino acid sequence—the structure prediction component of the 'protein folding problem'—has been an important open research problem for more than 50 years.", "仅凭氨基酸序列预测蛋白质的三维结构——即「蛋白质折叠问题」中的结构预测部分——50 多年来一直是重要的开放研究问题。"],
        ["Despite recent progress, existing methods fall far short of atomic accuracy, especially when no homologous structure is available.", "尽管近期有所进展，现有方法仍远达不到原子级精度，尤其是在没有同源结构可参考时。"],
        ["Here we provide the first computational method that can regularly predict protein structures with atomic accuracy even in cases in which no similar structure is known.", "本文提出首个计算方法：即使在没有已知相似结构的情况下，也能稳定地以原子级精度预测蛋白质结构。"],
        ["We validated an entirely redesigned version of our neural network-based model, AlphaFold, in the challenging 14th Critical Assessment of protein Structure Prediction (CASP14), demonstrating accuracy competitive with experimental structures in a majority of cases and greatly outperforming other methods.", "我们在极具挑战的第 14 届蛋白质结构预测关键评估（CASP14）中验证了全面重新设计的神经网络模型 AlphaFold，其精度在多数情况下可与实验结构媲美，并大幅超越其他方法。"],
        ["Underpinning the latest version of AlphaFold is a novel machine learning approach that incorporates physical and biological knowledge about protein structure, leveraging multi-sequence alignments, into the design of the deep learning algorithm.", "最新版 AlphaFold 的核心是一种新型机器学习方法：把蛋白质结构的物理与生物学知识、以及多序列比对信息，融入深度学习算法的设计之中。"]
      ]
    },
    {
      id: "ex-esm", title: "Evolutionary-scale prediction of atomic-level protein structure with a language model",
    meta: "Lin et al.，Science 2023，379:1123–1130，DOI 10.1126/science.ade2574",
      oneline: "把蛋白质序列当作语言来学，模型放大到 150 亿参数后，不用多序列比对也能直接从单条序列预测结构。",
    onelineSource: "curated", sources: [{ name: "示例数据（人工校对）", ok: true, detail: "Science 2023，ESMFold" }],
      url: "https://doi.org/10.1126/science.ade2574",
      links: { doi: "10.1126/science.ade2574", isOa: true, pdfUrls: ["https://www.biorxiv.org/content/biorxiv/early/2022/10/31/2022.07.20.500902.full.pdf"], url: "https://doi.org/10.1126/science.ade2574" },
      translation: { status: "done", engine: "curated" },
      fulltext: { status: "idle" },
      sentences: [
        ["Recent advances in machine learning have leveraged evolutionary information in multiple sequence alignments to predict protein structure.", "机器学习的近期进展利用多序列比对中的进化信息来预测蛋白质结构。"],
        ["We demonstrate direct inference of full atomic-level protein structure from primary sequence using a large language model.", "本文证明：用大语言模型可以直接从一级序列推断完整的原子级蛋白质结构。"],
        ["As language models of protein sequences are scaled up to 15 billion parameters, an atomic-resolution picture of protein structure emerges in the learned representations.", "当蛋白质序列语言模型扩展到 150 亿参数时，学到的表征中会涌现出原子分辨率的蛋白质结构图景。"],
        ["This results in an order-of-magnitude acceleration of high-resolution structure prediction, which enables large-scale structural characterization of metagenomic proteins.", "这使高分辨率结构预测加速了一个数量级，从而能够大规模刻画宏基因组蛋白质的结构。"],
        ["We apply this capability to construct the ESM Metagenomic Atlas by predicting structures for >617 million metagenomic protein sequences, including >225 million that are predicted with high confidence, which gives a view into the vast breadth and diversity of natural proteins.", "我们用这一能力构建了 ESM 宏基因组图谱：预测了超过 6.17 亿条宏基因组蛋白质序列的结构，其中超过 2.25 亿条为高置信度预测，展现了天然蛋白质的广阔多样性。"]
      ]
    }
  ],
  conclusions: [
    { text: "共同问题：实验测结构太慢，序列数量远超已测结构，需要计算方法补位。", evidence: "A2 A3 A4", level: "strong", reason: "A 篇三句直接陈述瓶颈与需求", source: "curated" },
    { text: "方法路线不同：AlphaFold 把物理/生物知识与多序列比对融入深度学习；ESMFold 用蛋白质大语言模型直接从单条序列推断。", evidence: "A9 B2", level: "strong", reason: "两篇方法句一一对应", source: "curated" },
    { text: "对多序列比对的依赖不同：AlphaFold 明确利用多序列比对；ESMFold 强调从一级序列直接推断。", evidence: "A9 B1 B2", level: "strong", reason: "B1 提及前人用比对，B2 强调直接推断", source: "curated" },
    { text: "精度表述：AlphaFold 称可稳定达到原子级精度、多数情况媲美实验结构；ESMFold 称原子级/原子分辨率。", evidence: "A7 A8 B2 B3", level: "strong", reason: "均为摘要原文表述，未做数值比较", source: "curated" },
    { text: "验证方式：AlphaFold 在 CASP14 竞赛中验证并大幅超越其他方法；ESMFold 摘要未提竞赛验证。", evidence: "A8", level: "weak", reason: "后半句为摘要未提及，属缺失而非否定", source: "curated" },
    { text: "速度：ESMFold 称高分辨率预测加速一个数量级；AlphaFold 摘要未报告速度。", evidence: "B4", level: "weak", reason: "只有 B 篇给出速度表述，A 篇缺失", source: "curated" },
    { text: "规模产出：ESMFold 构建了 6.17 亿条序列的宏基因组图谱（2.25 亿高置信）；AlphaFold 摘要未报告此类图谱产出。", evidence: "B5", level: "weak", reason: "数字来自 B5，A 篇未报告", source: "curated" },
    { text: "关键数字对照：已测结构约 10 万、折叠问题 50 多年（A）；150 亿参数、6.17 亿/2.25 亿条序列（B）。", evidence: "A2 A5 B3 B5", level: "strong", reason: "全部为摘要原文数字", source: "curated" },
    { text: "局限：AlphaFold 指出无同源结构时旧方法远不及原子精度；两篇摘要均未讨论自身方法的失败情形。", evidence: "A6", level: "weak", reason: "前半有据，后半为摘要缺失", source: "curated" },
    { text: "ESMFold 在 CASP14 中的排名高于 AlphaFold。", evidence: "", level: "none", reason: "两篇摘要均未提及此事，无原文依据", source: "curated" }
  ],
  terms: [
    { term: "蛋白质折叠问题", def: "仅凭氨基酸序列预测蛋白质三维结构的问题，50 多年未解（A5）。", note: "示例术语卡", refs: "A5" },
    { term: "多序列比对 (MSA)", def: "把多条同源序列对齐，提取进化保守信息；AlphaFold 利用它（A9），ESMFold 路线不依赖它（B1/B2）。", note: "示例术语卡", refs: "A9 B1 B2" },
    { term: "原子级精度", def: "预测结构细到每个原子的位置，接近实验测定水平（A7、B2）。", note: "示例术语卡", refs: "A7 B2" },
    { term: "CASP14", def: "第 14 届蛋白质结构预测关键评估，盲测竞赛，AlphaFold 在此验证（A8）。", note: "示例术语卡", refs: "A8" },
    { term: "同源结构", def: "与目标蛋白序列相近、结构已知的蛋白；没有它时旧方法精度很差（A6）。", note: "示例术语卡", refs: "A6" },
    { term: "蛋白质语言模型", def: "把氨基酸序列当文本训练的大模型，ESM 扩展到 150 亿参数（B3）。", note: "示例术语卡", refs: "B3" },
    { term: "宏基因组", def: "环境样本中全部微生物的基因集合；ESM 图谱预测了 6.17 亿条其蛋白结构（B5）。", note: "示例术语卡", refs: "B5" },
    { term: "高置信度预测", def: "模型对自身预测较有把握的结果，图谱中超过 2.25 亿条（B5）。", note: "示例术语卡", refs: "B5" }
  ],
  table: [
    ["期刊 / 年份", "Nature，2021", "Science，2023"],
    ["核心方法", "深度学习 + 物理/生物知识 + 多序列比对", "蛋白质大语言模型（150 亿参数）直接推断"],
    ["输入", "氨基酸序列 + 多序列比对信息", "一级（单条）序列"],
    ["精度表述", "原子级精度，多数情况媲美实验结构", "原子级结构 / 原子分辨率图景"],
    ["验证方式", "CASP14 竞赛", "摘要未报告"],
    ["速度", "摘要未报告", "加速一个数量级"],
    ["规模产出", "摘要未报告", "ESM 宏基因组图谱：>6.17 亿条，>2.25 亿高置信"],
    ["关键数字", "约 10 万已测结构；50 多年开放问题", "150 亿参数；6.17 亿 / 2.25 亿条序列"]
  ],
  analysisMode: "curated",
  analysisNote: "示例数据集：结论、术语与译文为演示用人工校对内容，不是抓取或 AI 实时输出。"
};
