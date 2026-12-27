/* ───────────────────────── 3. analysis, scoring, translation, AI ───────────────────────── */
const SETTINGS = { key: "", base: "https://api.openai.com/v1", model: "gpt-4o-mini" };
let autoTranslate = true;
function loadSettings() {
  const s = store.get("pct-api-v51", {});
  if (s && typeof s === "object") {
    if (typeof s.key === "string") SETTINGS.key = s.key;
    if (typeof s.base === "string" && s.base.trim()) SETTINGS.base = s.base.trim();
    if (typeof s.model === "string" && s.model.trim()) SETTINGS.model = s.model.trim();
  }
  autoTranslate = store.get("pct-auto-v51", true) !== false;
}
function saveSettings() { return store.set("pct-api-v51", { key: SETTINGS.key, base: SETTINGS.base, model: SETTINGS.model }); }

/* References are only valid when the exact sentence exists in the current comparison. */
function refExists(ref) {
  const m = /^([A-E])(\d+)$/.exec(String(ref || ""));
  if (!m) return false;
  const p = S.papers[L.indexOf(m[1])];
  return !!(p && p.sentences[Number(m[2]) - 1]);
}
function sentenceOf(ref) {
  const m = /^([A-E])(\d+)$/.exec(String(ref || ""));
  if (!m) return null;
  return S.papers[L.indexOf(m[1])]?.sentences[Number(m[2]) - 1] || null;
}
function paperOf(ref) { return S.papers[L.indexOf(String(ref || "")[0])] || null; }
function normalizeRefs(raw) {
  let list = [];
  if (Array.isArray(raw)) {
    for (const x of raw) {
      if (Array.isArray(x)) list.push(String(x[0]) + String(x[1]));
      else if (typeof x === "string") list.push(...x.split(/[\s,，]+/));
      else if (x && typeof x === "object") list.push(...normalizeRefs(x.evidence || x.ref || []));
    }
  } else if (typeof raw === "string") list.push(...raw.split(/[\s,，]+/));
  return unique(list.map(x => String(x).trim()).filter(Boolean));
}
function scoreConclusion(c) {
  const valid = refsOf(c).filter(refExists);
  if (!valid.length) return { refs: [], level: "none", score: 0 };
  const distinct = new Set(valid.map(r => r[0])).size;
  const level = c.level === "strong" ? "strong" : "weak";
  let score = level === "strong" ? 82 : 56;
  score += Math.min(valid.length - 1, 3) * (level === "strong" ? 3 : 2);
  if (distinct > 1) score += 3;
  return { refs: valid, level, score: Math.min(score, 98) };
}
function makeConclusion(text, evidence, level, reason, source = "local") {
  const refs = normalizeRefs(evidence).filter(refExists);
  return { id: uid("c"), text, evidence: refs.join(" "), level: refs.length ? (level === "strong" ? "strong" : "weak") : "none", reason, source };
}

/* Local analysis is deliberately lexical and says so in the UI. It never presents word overlap as a scientific fact. */
const STOP_WORDS = new Set(("a an the and or but if then than that this these those of for with without within into from by to in on at as is are was were be been being we our us it its their they them he she his her you your can could may might should would will shall do does did done have has had not no nor so such also more most less least other others using used use uses based between among during over under about after before while where when which who whom what how why there here new novel recent recently proposed propose present presents show shows shown demonstrate demonstrates demonstrated report reports reported achieve achieves achieved achieve result results improve improves improved improvement method methods approach approaches model models framework frameworks system systems task tasks problem problems work works paper papers study studies performance performances data dataset datasets training trained evaluate evaluation evaluations experimental experiments experiment baseline baselines state art existing prior previous large small high low significant significantly however therefore moreover furthermore overall finally first second third one two three many much well better best good great possible available several various different specific general current future challenging difficult important key main primary major").split(" "));
for (const w of "include includes including introduce introduces introduced obtain obtains obtained obtaining point absolute simple provide provides provided essential research empirical empirically powerful widely".split(" ")) STOP_WORDS.add(w);
function stemWord(w) {
  if (w.length > 4 && w.endsWith("ies")) return w.slice(0, -3) + "y";
  if (w.length > 4 && w.endsWith("s") && !/(ss|us|is)$/.test(w)) return w.slice(0, -1);
  return w;
}
function collectPhrases(papers) {
  const all = new Map();
  papers.forEach((p, pi) => {
    const per = new Map();
    p.sentences.forEach((s, si) => {
      const tokens = (s.text.toLowerCase().match(/[a-z0-9]+(?:['-][a-z0-9]+)*/g) || []);
      const stems = tokens.map(stemWord);
      const usable = tokens.map((t, i) => /^[a-z][a-z'-]{2,}$/.test(t) && !STOP_WORDS.has(t) && !STOP_WORDS.has(stems[i]));
      for (let n = 1; n <= 3; n++) for (let i = 0; i + n <= tokens.length; i++) {
        if (!usable.slice(i, i + n).every(Boolean)) continue;
        const gram = stems.slice(i, i + n), raw = tokens.slice(i, i + n), key = gram.join(" ");
        if (n === 1 && key.length < 4) continue;
        const phrase = raw.join(" ");
        const ent = per.get(key) || { key, phrase, count: 0, refs: new Set(), firstRef: `${L[pi]}${si + 1}`, papers: new Map() };
        if (phrase.length < ent.phrase.length) ent.phrase = phrase;
        ent.count++; ent.refs.add(`${L[pi]}${si + 1}`);
        if (!ent.papers.has(pi)) ent.papers.set(pi, `${L[pi]}${si + 1}`);
        per.set(key, ent);
      }
    });
    for (const ent of per.values()) {
      const g = all.get(ent.key) || { key: ent.key, phrase: ent.phrase, count: 0, refs: new Set(), papers: new Map(), words: ent.phrase.includes(" ") ? ent.phrase.split(" ").length : ent.phrase.includes("-") ? 2 : 1 };
      if (ent.phrase.length < g.phrase.length) g.phrase = ent.phrase;
      g.count += ent.count; ent.refs.forEach(r => g.refs.add(r)); ent.papers.forEach((r, k) => { if (!g.papers.has(k)) g.papers.set(k, r); });
      all.set(ent.key, g);
    }
    p._perPhrases = per;
  });
  const sorted = [...all.values()].filter(c => c.papers.size >= 2 || c.count >= 2).sort((a, b) => b.papers.size - a.papers.size || b.words - a.words || b.count - a.count || b.phrase.length - a.phrase.length);
  const chosen = [];
  for (const cand of sorted) {
    const contained = chosen.some(c => c.key !== cand.key && (` ${c.key} `.includes(` ${cand.key} `)) && c.papers.size >= cand.papers.size);
    if (!contained) chosen.push(cand);
  }
  return chosen;
}
const phrasePresent = (text, phrase) => {
  const pat = phrase.split(/\s+/).map(w => w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + "s?").join("\\s+");
  return new RegExp(`(^|[^a-z])${pat}($|[^a-z])`, "i").test(text);
};
function extractOneline(p) {
  const top = [...(p._perPhrases || new Map()).values()].sort((a, b) => b.count - a.count).slice(0, 8);
  let best = 0, bestScore = -Infinity;
  p.sentences.forEach((s, i) => {
    let score = 0;
    if (/\b(we|here)\s+(propose|present|introduce|demonstrate|show|develop|report|describe)\b/i.test(s.text)) score += 5;
    if (/\b(this (paper|work|study)|our (method|model|framework|approach|results))\b/i.test(s.text)) score += 2;
    for (const t of top) if (phrasePresent(s.text, t.key)) score += Math.min(t.count, 3) * (t.phrase.includes(" ") || t.phrase.includes("-") ? 1.1 : 0.7);
    if (/\d/.test(s.text)) score += 0.4;
    if (s.text.length > 330) score -= 1.4; else if (s.text.length < 55) score -= 0.8;
    if (score > bestScore) { bestScore = score; best = i; }
  });
  let text = p.sentences[best]?.text || "";
  if (text.length > 200) text = text.slice(0, 197).replace(/\s+\S*$/, "") + "…";
  return text;
}
function analyzeLocally(papers) {
  const phrases = collectPhrases(papers);
  const conclusions = [], terms = [];
  const shared = phrases.filter(c => c.papers.size >= 2).slice(0, 4);
  for (const c of shared) {
    const ev = papers.map((_, i) => c.papers.get(i)).filter(Boolean);
    conclusions.push(makeConclusion(`共同主题：论文 ${[...c.papers.keys()].map(i => L[i]).join("、")} 的摘要都出现“${c.phrase}”。`, ev.join(" "), "strong", "关键词共现（本地规则）；只说明用词相同，不代表方法或结论相同。"));
  }
  const uniqAll = phrases.filter(c => c.papers.size === 1).sort((a, b) => b.words - a.words || b.count - a.count);
  const unique = [], covered = new Set();
  for (const c of uniqAll) { const pi = [...c.papers.keys()][0]; if (!covered.has(pi)) { unique.push(c); covered.add(pi); } }
  for (const c of uniqAll) { if (unique.length >= 3) break; if (!unique.includes(c)) unique.push(c); }
  unique.splice(Math.max(3, covered.size));
  for (const c of unique) {
    const pi = [...c.papers.keys()][0];
    const others = papers.map((_, i) => i).filter(i => i !== pi).map(i => L[i]).join("、");
    conclusions.push(makeConclusion(`词汇差异：只有论文 ${L[pi]} 的摘要出现“${c.phrase}”，${others} 的摘要未出现该词。`, c.refs.values().next().value, "weak", "仅表示摘要未出现该词，不能推断该论文没有研究；缺失不等于否定。"));
  }
  if (!shared.length) conclusions.push(makeConclusion("本地规则没有在摘要中找到共同关键词，无法自动提出共同主题。", "", "none", "规则限制提示，不是论文结论。"));
  if (!conclusions.length) conclusions.push(makeConclusion("目前没有可自动对齐的结论，请手动批注或使用 AI 分析。", "", "none", "无可用依据句"));
  for (const c of phrases.slice(0, 8)) {
    const ref = c.refs.values().next().value, s = sentenceOf(ref);
    if (!s) continue;
    let context = s.text;
    if (context.length > 280) context = context.slice(0, 277).replace(/\s+\S*$/, "") + "…";
    terms.push({ term: c.phrase, def: context, note: "摘要语境（自动摘录，不是词典释义）", refs: [...c.refs].slice(0, 4).join(" "), source: "local" });
  }
  for (const p of papers) {
    p.oneline = extractOneline(p); p.onelineSource = "local";
    if (!p.sentences.length) p.sentences = splitSentences(p.abstract || "").map(text => ({ text, zh: "" }));
  }
  const perPaper = papers.map(p => [...(p._perPhrases || new Map()).values()].sort((a, b) => b.count - a.count || b.words - a.words).slice(0, 4).map(c => `${c.phrase} (${c.count})`).join(", ") || "未识别");
  const sharedTerms = shared.map(c => c.phrase).join(", ");
  const table = [
    ["摘要句数", ...papers.map(p => String(p.sentences.length))],
    ["摘要词数（约）", ...papers.map(p => String(numberWordCount(p.abstract)))],
    ["关键数字", ...papers.map(p => numbersIn(p.abstract).join("；") || "摘要未报告")],
    ["高频术语（本地）", ...perPaper],
    ["共同术语（本地）", ...papers.map(() => sharedTerms || "未发现共同术语")],
    ["文献标识", ...papers.map(p => p.links?.doi ? "DOI " + p.links.doi : p.links?.arxivId ? "arXiv:" + p.links.arxivId : p.links?.pmid ? "PMID " + p.links.pmid : "未提供")]
  ];
  return { conclusions, terms, table, analysisMode: "local", analysisNote: `本地规则对齐：按摘要关键词共现与词频自动生成，适合初筛，不是语义理解。更深的结论请配置 API Key 运行 AI 分析。` };
}

/* Auto translation: Google's public gtx endpoint (CORS-friendly), cached locally, 3 concurrent requests. */
const TR_CACHE_KEY = "pct-tr-cache-v51";
let trCache = store.get(TR_CACHE_KEY, {}); if (!trCache || typeof trCache !== "object" || Array.isArray(trCache)) trCache = {};
let trCacheTimer = 0;
const hashText = s => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return (h >>> 0).toString(36); };
function cacheTranslation(text, zh) {
  trCache[hashText(text)] = zh;
  clearTimeout(trCacheTimer);
  trCacheTimer = setTimeout(() => {
    const entries = Object.entries(trCache); if (entries.length > 600) trCache = Object.fromEntries(entries.slice(-600));
    store.set(TR_CACHE_KEY, trCache);
  }, 1500);
}
function translatedText(data) {
  if (typeof data === "string") return data.trim();
  if (!Array.isArray(data)) return "";
  if (typeof data[0] === "string") return data.join("").trim();
  if (Array.isArray(data[0])) {
    // gtx returns segments as [translation, source, ...]; dict-chrome-ex returns [translation, sourceLanguage].
    if (typeof data[0][0] === "string") return data[0][0].trim();
    return data[0].map(x => Array.isArray(x) ? x[0] || "" : "").join("").trim();
  }
  return "";
}
async function fetchTranslation(url) {
  for (let attempt = 0; attempt < 2; attempt++) {
    const res = await fetchWithTimeout(url, { cache: "no-store" }, 15000);
    if (res.status === 429) { if (attempt === 0) { await sleep(1300); continue; } throw new UserError("翻译接口限流（HTTP 429）"); }
    if (!res.ok) throw new UserError(httpError(res.status));
    let data; try { data = await res.json(); } catch { throw new UserError("翻译接口返回格式异常"); }
    const zh = translatedText(data);
    if (!zh) throw new UserError("翻译接口没有返回译文");
    return zh;
  }
}
async function googleTranslate(text) {
  const key = hashText(text);
  if (trCache[key]) return trCache[key];
  const q = encodeURIComponent(text);
  // Two public Google endpoints: the gtx endpoint first, the lighter dict-chrome-ex endpoint as backup.
  const endpoints = [
    "https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=zh-CN&dt=t&q=" + q,
    "https://clients5.google.com/translate_a/t?client=dict-chrome-ex&sl=auto&tl=zh-CN&q=" + q
  ];
  const errors = [];
  for (const url of endpoints) {
    try { const zh = await fetchTranslation(url); cacheTranslation(text, zh); return zh; }
    catch (err) { errors.push(err.message); }
  }
  throw new UserError(errors.join("；") || "翻译服务没有返回结果");
}
function refreshTranslationRow(paper, ref, zh, pendingText = "") {
  const el = $(`#papers .sentence[data-ref="${ref}"] .sent-zh`);
  if (!el) return;
  if (zh) { el.textContent = zh; el.classList.remove("pending"); }
  else { el.textContent = pendingText; el.classList.toggle("pending", !!pendingText); if (!pendingText) el.remove(); }
}
async function translatePaper(paper) {
  if (!paper || paper._translating) return;
  const pi = S.papers.indexOf(paper);
  if (pi < 0) return;
  const pending = paper.sentences.map((s, i) => s.zh ? -1 : i).filter(i => i >= 0);
  if (!pending.length) { paper.translation = { status: "done", engine: paper.translation?.engine || "auto" }; if (S.papers.includes(paper)) updateTranslationStatusUI(paper); return; }
  paper._translating = true;
  const run = (paper._trRun = (paper._trRun || 0) + 1);
  paper.translation = { status: "loading", engine: "auto" };
  if (S.papers.includes(paper)) updateTranslationStatusUI(paper);
  let cursor = 0, failed = [];
  const worker = async () => {
    while (cursor < pending.length) {
      const i = pending[cursor++]; const ref = `${L[pi]}${i + 1}`;
      try {
        const zh = await googleTranslate(paper.sentences[i].text);
        if (paper._trRun !== run) return;
        paper.sentences[i].zh = zh; refreshTranslationRow(paper, ref, zh);
      } catch (err) { failed.push(err.message || "未知错误"); }
    }
  };
  await Promise.all(Array.from({ length: Math.min(3, pending.length) }, () => worker()));
  paper._translating = false;
  if (paper._trRun !== run) return;
  const done = paper.sentences.filter(s => s.zh).length;
  const total = paper.sentences.length;
  if (done === total) paper.translation = { status: "done", engine: "auto" };
  else if (done > 0) paper.translation = { status: "partial", engine: "auto", message: unique(failed).join("；") };
  else paper.translation = { status: "error", engine: "auto", message: unique(failed).join("；") || "翻译服务没有返回结果" };
  if (S.papers.includes(paper)) { updateTranslationStatusUI(paper); updatePendingTranslations(paper); saveHistory({ replaceId: S.historyId }); }
}
function queueTranslations(papers = S.papers) {
  if (!autoTranslate) return;
  for (const p of papers) {
    if (!p.sentences?.length) continue;
    if (p.sentences.every(s => s.zh)) { if (p.translation?.status !== "done") p.translation = { status: "done", engine: p.translation?.engine || "auto" }; continue; }
    if (p._translating || p.translation?.status === "loading") continue;
    if (p.translation?.status === "error" || p.translation?.status === "partial" || (p.translation?.status || "idle") === "idle") translatePaper(p);
  }
}
function updatePendingTranslations(paper) {
  const pi = S.papers.indexOf(paper); if (pi < 0) return;
  const status = paper.translation?.status || "idle";
  let msg = "";
  if (status === "error") msg = "暂无译文 · 翻译服务不可用";
  else if (status === "partial") msg = "暂无译文 · 点击「中英对照」重试";
  else if (status === "idle" && !autoTranslate) msg = "尚未翻译 · 可在分析设置中开启";
  else if (status === "loading") msg = "译文生成中…";
  paper.sentences.forEach((s, i) => { if (!s.zh) refreshTranslationRow(paper, `${L[pi]}${i + 1}`, "", msg); });
}

/* Optional AI analysis with the user's own OpenAI-compatible key. */
async function callAI(messages, timeout = 120000) {
  const key = SETTINGS.key.trim(), base = SETTINGS.base.trim(), model = SETTINGS.model.trim() || "gpt-4o-mini";
  if (!key) throw new UserError("还没有填写 API Key。请先在「分析设置」里填写。");
  if (!/^https?:\/\//i.test(base)) throw new UserError("接口地址需以 http:// 或 https:// 开头。");
  const endpoint = /\/chat\/completions\/?$/i.test(base) ? base : base.replace(/\/+$/, "") + "/chat/completions";
  let res;
  try {
    res = await fetchWithTimeout(endpoint, { method: "POST", headers: { "Content-Type": "application/json", Authorization: "Bearer " + key }, body: JSON.stringify({ model, messages, temperature: 0.2, stream: false }) }, timeout);
  } catch (err) { throw new UserError("AI 请求失败（检查网络、接口地址允许的 CORS，或代理设置）：" + err.message); }
  if (!res.ok) {
    const body = (await res.text().catch(() => "")).replace(/\s+/g, " ").slice(0, 220);
    throw new UserError(`AI 接口返回 HTTP ${res.status}${body ? "：" + body : ""}`);
  }
  let data; try { data = await res.json(); } catch { throw new UserError("AI 接口返回的不是 JSON。"); }
  let content = data?.choices?.[0]?.message?.content;
  if (Array.isArray(content)) content = content.map(c => c?.text || c?.content || "").join("");
  if (typeof content !== "string" || !content.trim()) throw new UserError("AI 返回内容为空；请检查模型名与接口兼容性。");
  return content;
}
function firstJsonValue(text) {
  const s = text.trim().replace(/^```(?:json)?\s*/i, "").replace(/```\s*$/i, "");
  for (let i = 0; i < s.length; i++) {
    if (s[i] !== "{" && s[i] !== "[") continue;
    let depth = 0, inStr = false, esc = false;
    for (let j = i; j < s.length; j++) {
      const c = s[j];
      if (inStr) { if (esc) esc = false; else if (c === "\\") esc = true; else if (c === '"') inStr = false; continue; }
      if (c === '"') inStr = true; else if (c === "{" || c === "[") depth++; else if (c === "}" || c === "]") { depth--; if (depth === 0) { try { return JSON.parse(s.slice(i, j + 1)); } catch {} } }
    }
  }
  throw new UserError("AI 返回内容中没有可解析的 JSON。请重试或换一个模型。");
}
function numberedAbstract(papers = S.papers) {
  return papers.map((p, i) => `论文 ${L[i]}《${p.title}》\n` + p.sentences.map((s, j) => `${L[i]}${j + 1}. ${s.text}`).join("\n")).join("\n\n");
}
function applyAnalysisPayload(data) {
  const badRefs = [];
  const validEvidence = raw => {
    const refs = normalizeRefs(raw); const keep = [];
    for (const r of refs) { if (refExists(r)) keep.push(r); else badRefs.push(r); }
    return unique(keep);
  };
  const list = Array.isArray(data?.conclusions) ? data.conclusions.slice(0, 12) : [];
  const conclusions = [];
  for (const c of list) {
    const text = String(c?.text || c?.t || "").trim(); if (!text) continue;
    const refs = validEvidence(c.evidence ?? c.ev ?? c.refs ?? []);
    const level = refs.length ? (c.level === "strong" ? "strong" : "weak") : "none";
    conclusions.push({ id: uid("c"), text, evidence: refs.join(" "), level, reason: String(c.reason || c.r || (refs.length ? "AI 给出的比较理由" : "AI 未提供可验证的原句依据")), source: "ai" });
  }
  if (!conclusions.length) throw new UserError("AI 没有返回有效结论（需要 conclusions 数组）。");
  const summaries = Array.isArray(data.papers) ? data.papers : Array.isArray(data.summaries) ? data.summaries : [];
  for (const s of summaries) {
    const p = S.papers[L.indexOf(String(s?.id || s?.paper || ""))];
    const one = String(s?.oneline || "").trim();
    if (p && one) { p.oneline = one.slice(0, 260); p.onelineSource = "ai"; }
  }
  const terms = [];
  for (const t of Array.isArray(data.terms) ? data.terms.slice(0, 12) : []) {
    const term = String(t?.term || t?.[0] || "").trim(), def = String(t?.definition || t?.def || t?.explanation || t?.[1] || "").trim();
    if (!term || !def) continue;
    terms.push({ term, def, note: "AI 生成的解释，请结合原文核对", refs: validEvidence(t.refs || t.evidence || []).join(" "), source: "ai" });
  }
  return { conclusions, terms, badRefs };
}
async function aiAnalyze() {
  const prompt = [
    `请严谨对比下面 ${S.papers.length} 篇论文的摘要。每句已编号，只能使用给定内容；不要引入摘要之外的常识或数字。`,
    numberedAbstract(),
    `只输出一个 JSON 对象，不要 Markdown，不要额外说明：`,
    `{"conclusions":[{"text":"中文结论","evidence":["A2","B5"],"level":"strong|weak|none","reason":"为什么这些原句支持结论"}],"papers":[{"id":"A","oneline":"一句话中文总结"}],"terms":[{"term":"术语","definition":"中文解释","refs":["A2"]}]}`,
    `要求：8–12 条结论，覆盖问题/方法/数据与指标/主要结果/局限或未报告项；方法、结果与数字必须能回到所列句号。`,
    `level 规则：多个来源句直接支持用 strong；只有一侧有依据、或结论包含“另一篇摘要未报告”时用 weak；没有依据用 none 且 evidence 为空。绝不能把“摘要未提及”写成“该论文没有做/不如/错误”。`,
    `每个 paper 生成一个忠实、克制、不超过 70 字的一句话总结；术语给出 5–10 个，refs 必须来自对应原句。`
  ].join("\n\n");
  const content = await callAI([
    { role: "system", content: "你是一名严谨的论文证据编辑。你的唯一事实来源是用户给出的编号摘要句；宁可标为无依据，也不编造、不夸大、不引入外部知识。" },
    { role: "user", content: prompt }
  ]);
  const data = firstJsonValue(content);
  return data;
}
async function aiTranslateAll() {
  if (!S.papers.length) throw new UserError("当前没有可翻译的摘要。");
  const prompt = [
    `请把下面 ${S.papers.length} 篇摘要的每一句忠实翻译成简体中文。保留术语准确；不要合并、增删或改写句子。`,
    numberedAbstract(),
    `只输出 JSON：{"papers":[{"id":"A","translations":["第1句译文","第2句译文",...]}]}`,
    `每个 papers 项的 translations 数量必须严格等于对应论文的句数；不要输出原文，不要 Markdown。`
  ].join("\n\n");
  const content = await callAI([
    { role: "system", content: "你是学术翻译编辑。只翻译给定的摘要句，不添加解释，不遗漏句子。" },
    { role: "user", content: prompt }
  ]);
  const data = firstJsonValue(content);
  let changed = 0, papers = 0;
  for (const item of Array.isArray(data?.papers) ? data.papers : []) {
    const idx = L.indexOf(String(item?.id || ""));
    const p = S.papers[idx]; if (!p) continue;
    const translations = item.translations;
    if (!Array.isArray(translations) || translations.length !== p.sentences.length || translations.some(t => typeof t !== "string" || !t.trim())) continue;
    p._trRun = (p._trRun || 0) + 1; p._translating = false;
    translations.forEach((zh, i) => { p.sentences[i].zh = zh.trim(); changed++; });
    p.translation = { status: "done", engine: "ai" }; papers++;
  }
  if (!papers) throw new UserError("AI 返回的译文与当前句数不匹配，未写入任何译文。请重试或换一个模型。");
  S.showTranslation = true;
  return { papers, changed };
}
async function aiApply() {
  const data = await aiAnalyze();
  const payload = applyAnalysisPayload(data);
  S.conclusions = payload.conclusions;
  if (payload.terms.length) S.terms = payload.terms;
  S.analysisMode = "ai";
  S.analysisNote = `AI 生成（${SETTINGS.model || "模型"}）：结论、总结与术语由模型基于所给摘要生成，并已校验引用句号是否存在；语义仍请人工核对。`;
  S.active = 0; S.focusedRef = "";
  return payload;
}
function applyLocalAnalysis() {
  const r = analyzeLocally(S.papers);
  S.conclusions = r.conclusions; S.terms = r.terms; S.table = r.table;
  S.analysisMode = r.analysisMode; S.analysisNote = r.analysisNote;
  S.active = S.conclusions.length ? 0 : -1; S.focusedRef = "";
}
