/* ───────────────────────── 5. state, intake orchestration, editor, sharing, history ───────────────────────── */
const HISTORY_KEY = "pct-history-v51";
let S = {
  mode: "example", papers: [], conclusions: [], table: [], terms: [], active: 0, activeTerm: 0, query: "",
  showTranslation: true, analysisMode: "curated", analysisNote: EXAMPLE.analysisNote, focusedRef: "", openFull: new Set(), historyId: ""
};
let JOB = { mode: "", running: false, rows: [], summary: "", compact: false, built: false };
let editors = [], editorFullFocus = -1;
let citeTimer = 0;

function exampleState() {
  const papers = structuredClone(EXAMPLE.papers).map(p => {
    const sentences = (p.sentences || []).map(s => Array.isArray(s) ? { text: s[0], zh: s[1] || "" } : s);
    return { ...p, abstract: p.abstract || sentences.map(s => s.text).join(" "), sentences };
  });
  return {
    mode: "example", papers, conclusions: EXAMPLE.conclusions.map(c => ({ ...c, id: uid("c") })),
    table: structuredClone(EXAMPLE.table), terms: structuredClone(EXAMPLE.terms), active: 0, activeTerm: 0, query: "", showTranslation: true,
    analysisMode: "curated", analysisNote: EXAMPLE.analysisNote, focusedRef: "", openFull: new Set(), historyId: ""
  };
}
const modalStack = () => $$("dialog.modal[open]");
function openDialog(dialog) {
  for (const d of $$("dialog.modal")) if (d.open && d !== dialog) d.close();
  if (!dialog.open) dialog.showModal();
  document.body.classList.add("modal-open");
}
function closeDialog(dialog) { if (dialog?.open) dialog.close(); }
function syncModalBody() { document.body.classList.toggle("modal-open", modalStack().length > 0); }
function setFormMsg(el, text, kind = "") { if (!el) return; el.textContent = text || ""; el.className = "form-msg" + (kind ? " " + kind : ""); }
let toastTimer = 0;
function toast(text, kind = "") {
  const el = $("#toast"); if (!el) return;
  el.textContent = text; el.className = "toast " + kind; el.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 5200);
}
function scrollToResults() {
  const target = $("#conclusionsSection"); if (!target) return;
  const offset = innerWidth <= 640 ? 112 : 66;
  const top = target.getBoundingClientRect().top + scrollY - offset;
  scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

/* ---- sanitize restored/share data; only real fields, only http(s) links ---- */
function safeText(v, max = 700) { return String(v ?? "").slice(0, max); }
function sanitizeLinks(raw) {
  const l = raw && typeof raw === "object" ? raw : {};
  const out = {
    doi: cleanDoi(l.doi || ""), arxivId: "", pmid: "", pmcid: "",
    pdfUrls: Array.isArray(l.pdfUrls) ? l.pdfUrls.filter(validUrl).slice(0, 6) : [],
    landingUrls: Array.isArray(l.landingUrls) ? l.landingUrls.filter(validUrl).slice(0, 8) : [],
    url: validUrl(l.url) ? l.url : "", isOa: !!l.isOa
  };
  const ax = safeText(l.arxivId || "", 40).replace(/^arxiv:\s*/i, "");
  out.arxivId = /^([a-z-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})$/i.test(ax) ? ax : "";
  out.pmid = /^\d+$/.test(String(l.pmid || "")) ? String(l.pmid) : "";
  out.pmcid = /^PMC\d+$/i.test(String(l.pmcid || "")) ? String(l.pmcid).toUpperCase() : "";
  if (!out.url) out.url = out.doi ? `https://doi.org/${out.doi}` : out.arxivId ? `https://arxiv.org/abs/${out.arxivId}` : out.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${out.pmid}/` : "";
  return out;
}
function snapshot() {
  return {
    v: 51,
    papers: S.papers.map(p => ({
      id: p.id, title: p.title, meta: p.meta, abstract: p.abstract, oneline: p.oneline || "", onelineSource: p.onelineSource || "",
      sentences: p.sentences.map(s => ({ text: s.text, zh: s.zh || "" })), links: sanitizeLinks(p.links), sources: (p.sources || []).slice(0, 16),
      translation: { engine: p.translation?.engine || "auto" }
    })),
    conclusions: S.conclusions.map(c => ({ text: c.text, evidence: c.evidence || "", level: c.level || "none", reason: c.reason || "", source: c.source || "local" })),
    table: S.table, terms: S.terms.map(t => ({ term: t.term, def: t.def, note: t.note || "", refs: t.refs || "" })),
    analysisMode: S.analysisMode, analysisNote: S.analysisNote
  };
}
function hydrateState(raw) {
  if (!raw || typeof raw !== "object" || !Array.isArray(raw.papers)) return null;
  const papers = [], seenIds = new Set();
  for (const item of raw.papers.slice(0, 5)) {
    if (!item || typeof item !== "object") continue;
    let sentences = [];
    if (Array.isArray(item.sentences)) {
      sentences = item.sentences.map(s => Array.isArray(s) ? { text: safeText(s[0], 6000), zh: safeText(s[1] || "", 6000) } : { text: safeText(s?.text || "", 6000), zh: safeText(s?.zh || "", 6000) }).filter(s => s.text.trim());
    }
    if (!sentences.length) sentences = splitSentences(safeText(item.abstract || "", 60000)).map(text => ({ text, zh: "" }));
    if (!sentences.length) continue;
    const links = sanitizeLinks(item.links);
    const title = safeText(item.title || "", 600).trim() || "未命名论文";
    let id = safeText(item.id || "", 80).replace(/[^\w-]/g, "") || uid("p"); if (seenIds.has(id)) id = uid("p"); seenIds.add(id);
    const sources = Array.isArray(item.sources) ? item.sources.slice(0, 16).map(s => ({ name: safeText(s?.name || "来源", 120), ok: !!s?.ok, detail: safeText(s?.detail || "", 900) })).filter(s => s.name) : [];
    papers.push({
      id, title, meta: safeText(item.meta || "", 700).trim(), abstract: sentences.map(s => s.text).join(" "), sentences,
      oneline: safeText(item.oneline || "", 700), onelineSource: ["ai", "local", "curated"].includes(item.onelineSource) ? item.onelineSource : "",
      links, url: validUrl(item.url) ? item.url : links.url, sources,
      translation: { status: sentences.every(s => s.zh) ? "done" : "idle", engine: ["ai", "auto", "curated"].includes(item.translation?.engine) ? item.translation.engine : "auto" },
      fulltext: { status: "idle" }, titleSource: safeText(item.titleSource || "", 120), abstractSource: safeText(item.abstractSource || "", 120)
    });
  }
  if (papers.length < 2) return null;
  const validRef = r => { const m = /^([A-E])(\d+)$/.exec(r); return !!(m && papers[L.indexOf(m[1])]?.sentences[Number(m[2]) - 1]); };
  const conclusions = (Array.isArray(raw.conclusions) ? raw.conclusions.slice(0, 40) : []).map(c => {
    const text = safeText(c?.text || "", 1500).trim(); if (!text) return null;
    let refs = normalizeRefs(c.evidence ?? c.ev ?? c.refs ?? []).filter(validRef); refs = unique(refs);
    return { id: safeText(c.id || "", 80).replace(/[^\w-]/g, "") || uid("c"), text, evidence: refs.join(" "), level: refs.length ? (c.level === "strong" ? "strong" : "weak") : "none", reason: safeText(c.reason || "", 800), source: ["ai", "local", "curated", "manual"].includes(c.source) ? c.source : "local" };
  }).filter(Boolean);
  const terms = (Array.isArray(raw.terms) ? raw.terms.slice(0, 24) : []).map(t => {
    if (Array.isArray(t)) return { term: safeText(t[0] || "", 160), def: safeText(t[1] || "", 1500), note: "", refs: "" };
    if (!t || typeof t !== "object") return null;
    const term = safeText(t.term || "", 160).trim(), def = safeText(t.def || t.definition || "", 1600).trim();
    return term && def ? { term, def, note: safeText(t.note || "", 260), refs: normalizeRefs(t.refs || []).filter(validRef).join(" ") } : null;
  }).filter(Boolean);
  const width = 1 + papers.length;
  const table = (Array.isArray(raw.table) ? raw.table.slice(0, 30) : []).map(r => {
    if (!Array.isArray(r)) return null;
    const row = r.slice(0, width).map(c => safeText(c, 1200));
    while (row.length < width) row.push("—");
    return row;
  }).filter(Boolean);
  return {
    mode: "custom", papers, conclusions, table, terms, active: 0, activeTerm: 0, query: "", showTranslation: true,
    analysisMode: ["ai", "local", "curated"].includes(raw.analysisMode) ? raw.analysisMode : "local",
    analysisNote: safeText(raw.analysisNote || "从本地档案或分享链接恢复的对照。", 1600), focusedRef: "", openFull: new Set(), historyId: ""
  };
}
function bytesToB64Url(bytes) {
  let bin = ""; const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function b64UrlToBytes(s) {
  s = String(s || "").replace(/-/g, "+").replace(/_/g, "/"); const pad = s.length % 4 ? "=".repeat(4 - s.length % 4) : "";
  const bin = atob(s + pad), arr = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
  return arr;
}
async function packShare(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(obj));
  if (typeof CompressionStream !== "undefined") {
    try {
      const stream = new Blob([bytes]).stream().pipeThrough(new CompressionStream("deflate-raw"));
      const buf = await new Response(stream).arrayBuffer();
      return "z." + bytesToB64Url(new Uint8Array(buf));
    } catch {}
  }
  return "j." + bytesToB64Url(bytes);
}
async function unpackShare(payload) {
  if (!payload || payload.length > 2_500_000) throw new UserError("分享内容过大或为空");
  const dot = payload.indexOf("."), kind = payload.slice(0, dot), data = payload.slice(dot + 1);
  if (!["z", "j"].includes(kind) || !data) throw new UserError("分享链接格式不正确");
  let bytes = b64UrlToBytes(data);
  if (kind === "z") {
    if (typeof DecompressionStream === "undefined") throw new UserError("当前浏览器不支持解压分享内容");
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("deflate-raw"));
    bytes = new Uint8Array(await new Response(stream).arrayBuffer());
  }
  return JSON.parse(new TextDecoder().decode(bytes));
}

/* ---- history ---- */
function readHistory() {
  const h = store.get(HISTORY_KEY, []);
  return Array.isArray(h) ? h.filter(x => x && typeof x === "object" && x.id && x.data && Array.isArray(x.data.papers)) : [];
}
function saveHistory(opts = {}) {
  if (!S.papers.length) return false;
  const id = opts.forceNew ? uid("h") : (opts.replaceId || S.historyId || uid("h"));
  const entry = { id, time: Date.now(), titles: S.papers.map(p => shortTitle(p.title, 58)), data: snapshot() };
  let h = readHistory(); const idx = h.findIndex(x => x.id === id);
  if (idx >= 0) h[idx] = entry; else h.unshift(entry);
  h = h.slice(0, 20);
  const ok = store.set(HISTORY_KEY, h);
  if (ok) S.historyId = id; else if (!S._storageWarned) { S._storageWarned = true; toast("浏览器本地空间不足或被禁用，历史未保存；当前页面仍可使用。", "error"); }
  return ok;
}
function renderHistory() {
  const box = $("#historyBody"), h = readHistory();
  if (!h.length) { box.innerHTML = `<div class="empty-state"><h3>还没有本地档案</h3><p>每次抓取 PDF/链接生成新对照时，会自动在这台设备的浏览器里留一份快照。最多 20 条。</p></div>`; return; }
  box.innerHTML = `<div class="history-list">${h.map(x => {
    const c = Array.isArray(x.data.conclusions) ? x.data.conclusions.length : 0;
    const p = Array.isArray(x.data.papers) ? x.data.papers.length : 0;
    const titles = Array.isArray(x.titles) ? x.titles : (x.data.papers || []).map(p => shortTitle(p.title, 50));
    return `<article class="history-item"><button type="button" class="history-main" data-history-load="${esc(x.id)}"><h3>${esc(titles.join(" × "))}</h3><p class="history-meta">${esc(fmtWhen(x.time))}，${p} 篇论文，${c} 条结论，不含全文</p></button><button type="button" class="history-delete" data-history-delete="${esc(x.id)}">删除</button></article>`;
  }).join("")}</div>`;
}
function openHistory() { renderHistory(); openDialog($("#historyDialog")); }
function loadHistoryEntry(id) {
  const entry = readHistory().find(x => x.id === id); if (!entry) { toast("这条历史记录已不存在。", "error"); renderHistory(); return; }
  const state = hydrateState(entry.data); if (!state) { toast("历史记录已损坏，无法恢复。", "error"); return; }
  S = state; S.historyId = entry.id; S.mode = "custom"; S.active = 0;
  renderAll(); closeDialog($("#historyDialog")); saveHistory({ replaceId: entry.id });
  queueFulltexts(S.papers); queueTranslations(S.papers); scrollToResults();
  toast("已恢复本地档案。全文未存入历史，正在按来源重新获取。", "ok");
}

/* ---- intake: link / PDF jobs ---- */
function setFetchBusy(busy) {
  const btn = $("#btnLinkGo"), label = btn?.querySelector(".btn-label");
  if (btn) { btn.disabled = busy; btn.classList.toggle("is-busy", busy); if (label) label.textContent = busy ? "抓取中…" : "抓取并对比"; }
  const pick = $("#btnPdfPick"); if (pick) pick.disabled = busy;
}
function rowValid(r) { return r?.status === "ok" && r.result?.title && r.result?.abstract; }
function setJobRow(row, patch) { Object.assign(row, patch); renderJobStatus(); }
function progressText(ident) {
  if (!ident) return "识别输入…";
  if (ident.type === "doi") return "正在核对 OpenAlex / Europe PMC / Crossref / Semantic Scholar…";
  if (ident.type === "arxiv") return "正在核对 OpenAlex / Semantic Scholar / arXiv Atom…";
  if (ident.type === "pmid" || ident.type === "pmc") return "正在核对 Europe PMC / Semantic Scholar / OpenAlex…";
  if (ident.type === "url") return "正在读取出版社页面与 citation 元数据…";
  if (ident.type === "s2") return "正在核对 Semantic Scholar…";
  if (ident.type === "openalex") return "正在核对 OpenAlex…";
  return "处理中…";
}
function jobRowHtml(row, idx) {
  const mark = row.status === "loading" ? `<span class="status-mark"><span class="spinner" aria-hidden="true"></span></span>` : `<span class="status-mark">${row.status === "ok" ? icon("check") : row.status === "incomplete" ? icon("alert") : icon("close")}</span>`;
  const title = row.result?.title || row.label || `论文 ${L[idx]}`;
  const text = row.status === "loading" ? (row.stage || "处理中…") : row.status === "ok" ? "已取得标题与摘要" : row.status === "incomplete" ? `未自动加入：${row.error}` : (row.error || "失败");
  const traces = Array.isArray(row.result?.attempts) && row.result.attempts.length ? `<details class="status-details"><summary>查看 ${row.result.attempts.length} 个来源的尝试记录</summary><ul class="status-traces">${row.result.attempts.map(a => `<li><b>${a.ok ? icon("check") : icon("close")}${esc(a.name)}</b><span>${esc(a.detail || (a.ok ? "成功" : "失败"))}</span></li>`).join("")}</ul></details>` : "";
  return `<div class="status-row ${row.status === "ok" ? "ok" : row.status === "loading" ? "loading" : "fail"}">${mark}<div class="status-main"><div class="status-line"><span class="status-name">论文 ${L[idx]}：${esc(title)}</span><span class="status-text">${esc(text)}</span></div><div class="status-meta">${esc(row.raw || "")}</div>${traces}</div></div>`;
}
function renderJobStatus() {
  const box = $("#intakeStatus"); if (!box) return;
  const rows = JOB.rows || [];
  if (!rows.length && !JOB.summary) { box.hidden = true; box.innerHTML = ""; return; }
  box.hidden = false;
  const done = rows.filter(r => r.status !== "loading").length, total = rows.length;
  if (!rows.length) {
    box.innerHTML = `<div class="status-head"><div><strong>没有开始解析</strong><small>${esc(JOB.summary)}</small></div><button type="button" class="status-close" data-job-close aria-label="关闭状态">${icon("close")}</button></div>`;
    return;
  }
  const headText = JOB.running ? (JOB.mode === "pdf" ? `正在本地解析 PDF ${done}/${total}` : `正在抓取论文 ${done}/${total}`) : (JOB.summary || "处理完成");
  const headSub = JOB.running ? "每一步都会留下来源或失败原因" : JOB.built ? "对比已更新；可关闭此记录" : "不会把失败的条目混进对照";
  const valid = rows.filter(rowValid).length;
  const close = JOB.running ? "" : `<button type="button" class="status-close" data-job-close aria-label="关闭状态">${icon("close")}</button>`;
  let actions = "";
  if (!JOB.running && !JOB.compact) {
    actions += valid >= 2 && valid < total ? `<button type="button" class="btn small primary" data-job-action="build-valid">对比可用的 ${valid} 篇</button>` : "";
    actions += `<button type="button" class="btn small" data-job-action="open-editor">打开编辑台补齐</button>`;
    if (JOB.mode === "links") actions += `<button type="button" class="btn small ghost" data-job-action="retry-links">重试全部</button>`;
    if (JOB.mode === "pdf") actions += `<button type="button" class="btn small ghost" data-job-action="repick-pdf">重新选择 PDF</button>`;
  }
  if (JOB.compact) {
    box.innerHTML = `<div class="status-head"><div><strong>${esc(headText)}</strong><small>${esc(headSub)}</small></div>${close}</div><details class="status-details"><summary>查看本次抓取来源 / 尝试记录（${rows.length} 项）</summary><div class="status-rows">${rows.map(jobRowHtml).join("")}</div></details>`;
    return;
  }
  box.innerHTML = `<div class="status-head"><div><strong>${esc(headText)}</strong><small>${esc(headSub)}</small></div>${close}</div><div class="status-rows">${rows.map(jobRowHtml).join("")}</div>${actions ? `<div class="status-actions">${actions}</div>` : ""}`;
}
function resultToPaper(res) {
  const texts = splitSentences(res.abstract || "");
  const links = sanitizeLinks(res.links || {});
  return {
    id: uid("p"), title: res.title || "未命名论文", meta: res.meta || "", abstract: res.abstract || "",
    oneline: "", onelineSource: "", links, url: links.url,
    sources: (res.attempts || []).slice(0, 16), titleSource: res.titleSource || "", abstractSource: res.abstractSource || "",
    sentences: texts.map(text => ({ text, zh: "" })), translation: { status: "idle", engine: "auto" },
    fulltext: res.seedFull ? structuredClone(res.seedFull) : { status: "idle" }
  };
}
function applyPapers(papers) {
  S.papers = papers; S.mode = "custom"; S.conclusions = []; S.table = []; S.terms = [];
  S.active = 0; S.activeTerm = 0; S.query = ""; S.showTranslation = true; S.focusedRef = ""; S.openFull = new Set(); S.historyId = "";
  const search = $("#searchInput"); if (search) search.value = "";
  applyLocalAnalysis(); renderAll();
  saveHistory({ forceNew: true });
  queueFulltexts(S.papers); queueTranslations(S.papers); scrollToResults();
}
function useFetchedPapers(results) {
  if (results.length < 2) throw new UserError("至少需要两篇都有标题和摘要的论文");
  applyPapers(results.map(resultToPaper));
}
async function startLinkCompare() {
  if (JOB.running) { toast("正在抓取上一组，请稍候。"); return; }
  const raw = $("#linkInputs").value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  if (raw.length < 2) { $("#linkHint").textContent = "至少需要 2 条论文链接。"; $("#linkHint").className = "input-hint error"; $("#linkInputs").focus(); return; }
  if (raw.length > 5) { $("#linkHint").textContent = "一次最多比较 5 篇，请保留前 5 条链接。"; $("#linkHint").className = "input-hint error"; return; }
  JOB = { mode: "links", running: true, rows: [], summary: "", compact: false, built: false };
  const seen = new Map();
  JOB.rows = raw.map((line, idx) => {
    const ident = parseInput(line);
    const row = { label: identifierLabel(line), raw: line, status: "loading", stage: "准备抓取…", ident, result: null, error: "" };
    if (ident.type === "invalid" || ident.type === "unsupported") { row.status = "fail"; row.error = ident.reason || "无法识别输入"; row.stage = "done"; return row; }
    const key = `${ident.type}:${ident.id || ident.url}`;
    if (seen.has(key)) { row.status = "fail"; row.error = `与第 ${seen.get(key)} 行重复，没有重复发请求`; row.stage = "done"; return row; }
    seen.set(key, idx + 1); row.stage = progressText(ident); return row;
  });
  setFetchBusy(true); renderJobStatus();
  await Promise.all(JOB.rows.map(async row => {
    if (row.status !== "loading") return;
    try {
      const res = await resolveIdentifier(row.ident);
      row.result = res;
      if (res.title && res.abstract) { row.status = "ok"; row.error = ""; row.label = res.title; }
      else { row.status = "incomplete"; row.error = `${!res.title ? "缺标题" : "缺摘要"}，需要手动补齐后才能对比`; row.label = res.title || row.label; }
    } catch (err) { row.status = "fail"; row.error = err.message || "抓取失败"; }
    row.stage = "done"; renderJobStatus();
  }));
  finishJob();
}
function finishJob() {
  const total = JOB.rows.length, valid = JOB.rows.filter(rowValid);
  JOB.running = false; setFetchBusy(false);
  if (valid.length === total && total >= 2 && JOB.rows.every(r => r.status === "ok")) {
    try {
      useFetchedPapers(valid.map(r => r.result));
      JOB.built = true; JOB.compact = true; JOB.summary = `${total} 篇全部成功，已生成对照。`;
    } catch (err) { JOB.built = false; JOB.compact = false; JOB.summary = `生成对照失败：${err.message}`; }
  } else {
    JOB.built = false; JOB.compact = false;
    JOB.summary = valid.length
      ? `${valid.length} / ${total} 篇可用；未成功的条目没有进入自动对照。${valid.length < 2 ? "至少需要 2 篇才能对比。" : ""}`
      : "没有可用论文，未生成新对照；当前页面仍是上一组内容。";
  }
  renderJobStatus();
}
function buildFromJob() {
  const valid = JOB.rows.filter(rowValid);
  if (valid.length < 2) { toast("当前可用论文不足 2 篇，请先补全。", "error"); return; }
  try {
    useFetchedPapers(valid.map(r => r.result));
    JOB.built = true; JOB.compact = true; JOB.summary = `已用可用的 ${valid.length} 篇生成对照，${JOB.rows.length - valid.length} 条未加入。`;
    renderJobStatus();
  } catch (err) { toast("生成对照失败：" + err.message, "error"); }
}
async function startPdfCompare(fileList) {
  if (JOB.running) { toast("正在处理上一组，请稍候。"); return; }
  const files = [...fileList].filter(f => f && (/\.pdf$/i.test(f.name) || f.type === "application/pdf"));
  if (!files.length) { toast("没有选中 PDF 文件。", "error"); return; }
  if (files.length > 5) { JOB = { mode: "pdf", running: false, rows: [], summary: `一次最多 5 个 PDF，这次选了 ${files.length} 个，请分两批。`, compact: false, built: false }; renderJobStatus(); return; }
  JOB = {
    mode: "pdf", running: true, summary: "", compact: false, built: false,
    rows: files.map(file => ({ label: file.name, raw: `${(file.size / 1048576).toFixed(2)} MB，${file.name}`, status: "loading", stage: "读取 PDF…", file, ident: null, result: null, error: "", _t: 0 }))
  };
  setFetchBusy(true); renderJobStatus();
  await Promise.all(JOB.rows.map(async row => {
    try {
      const pdf = await extractPdfFile(row.file, { sourceName: row.file.name, onProgress: (page, total) => {
        if (Date.now() - row._t > 140) { row._t = Date.now(); row.stage = `解析 PDF：第 ${page}/${total} 页`; renderJobStatus(); }
      } });
      const full = pdfFull(pdf, `本地 PDF（${row.file.name}）`);
      row.result = {
        title: pdf.title, abstract: pdf.abstract, meta: `PDF 本地解析，${pdf.pageCount} 页`, titleSource: "PDF 文本层", abstractSource: "PDF 文本层",
        links: { url: "" }, attempts: [{ name: "本地 PDF 解析（pdf.js）", ok: true, detail: `${pdf.pageCount} 页，提取正文 ${pdf.fullText.length} 字` }], seedFull: full
      };
      row.label = pdf.title || row.file.name;
      if (pdf.title && pdf.abstract) { row.status = "ok"; row.error = ""; }
      else { row.status = "incomplete"; row.error = !pdf.title && !pdf.abstract ? "未自动识别标题与摘要" : !pdf.title ? "未自动识别标题" : "未自动识别摘要"; }
    } catch (err) { row.status = "fail"; row.error = err.message || "PDF 解析失败"; }
    renderJobStatus();
  }));
  finishJob();
}

/* ---- editor ---- */
const blankEditor = () => ({ title: "", meta: "", abstract: "", fullText: "", links: { url: "" }, sentences: null, oneline: "", onelineSource: "" });
function editorFromPaper(p) {
  const userFull = p.fulltext?.status === "user" ? (p.fulltext.sections || []).flatMap(s => s.paras || []).join("\n\n") : "";
  return { title: p.title || "", meta: p.meta || "", abstract: p.abstract || (p.sentences || []).map(s => s.text).join(" "), fullText: userFull, links: sanitizeLinks(p.links), sentences: structuredClone(p.sentences || []), oneline: p.oneline || "", onelineSource: p.onelineSource || "" };
}
function editorFromResult(res) {
  return { title: res.title || "", meta: res.meta || "", abstract: res.abstract || "", fullText: res.seedFull?.sections?.flatMap(s => s.paras || []).join("\n\n") || "", links: sanitizeLinks(res.links), sentences: null, oneline: "", onelineSource: "" };
}
function setEditorCardMsg(i, text, error = false) {
  const el = $(`#editorRows .editor-card[data-i="${i}"] .form-msg`); if (el) setFormMsg(el, text, error ? "error" : "");
  else setFormMsg($("#editorMsg"), text, error ? "error" : "");
}
function openEditor(opts = {}) {
  editorFullFocus = -1;
  if (opts.mode === "job") {
    editors = JOB.rows.slice(0, 5).map(r => r.result ? editorFromResult(r.result) : blankEditor());
    setFormMsg($("#editorMsg"), "已带入抓取成功的字段；失败或缺少摘要的条目留空，请补全标题与摘要。");
  } else if (opts.mode === "blank") {
    editors = [blankEditor(), blankEditor()]; setFormMsg($("#editorMsg"), "");
  } else {
    editors = S.papers.map(editorFromPaper);
    if (opts.focusFullId) editorFullFocus = S.papers.findIndex(p => p.id === opts.focusFullId);
    setFormMsg($("#editorMsg"), "");
  }
  while (editors.length < 2) editors.push(blankEditor());
  editors = editors.slice(0, 5);
  renderEditors(); openDialog($("#editorDialog"));
  if (editorFullFocus >= 0) {
    const card = $(`#editorRows .editor-card[data-i="${editorFullFocus}"]`); card?.scrollIntoView({ block: "center" });
    card?.querySelector(".editor-full textarea")?.focus({ preventScroll: true });
  }
}
function renderEditors() {
  $("#editorRows").innerHTML = editors.map((e, i) => `<article class="editor-card" data-i="${i}">
    <div class="editor-head"><span class="stamp">论文 ${L[i]}${editors.length > 2 ? "" : "（必填）"}</span>${editors.length > 2 ? `<button type="button" class="editor-remove" data-editor-remove="${i}">移除此篇</button>` : ""}</div>
    <div class="editor-grid"><label class="field">标题<input type="text" data-edit="title" value="${esc(e.title)}" placeholder="论文标题"></label><label class="field">作者 / 期刊 / 年份 / DOI<input type="text" data-edit="meta" value="${esc(e.meta)}" placeholder="Jumper et al., Nature 2021, DOI 10.1038/…"></label></div>
    <label class="field">摘要原文（按句切分并编号）<textarea rows="5" data-edit="abstract" placeholder="粘贴摘要原文；至少包含两句可读文本。">${esc(e.abstract)}</textarea></label>
    <div class="editor-tools">
      <label class="file-pick">上传 PDF 填入<input type="file" accept="application/pdf,.pdf" data-editor-pdf="${i}"></label>
      <div class="editor-doi-row"><input type="text" data-editor-doi="${i}" placeholder="或粘贴 DOI / arXiv 链接" spellcheck="false" autocomplete="off"><button type="button" class="btn small" data-editor-fetch="${i}">抓取</button></div>
    </div>
    <details class="editor-full"${i === editorFullFocus || e.fullText ? " open" : ""}><summary>论文全文（可选）。粘贴后原样显示；上传 PDF 会自动填入</summary><textarea rows="4" data-edit="fullText" placeholder="粘贴论文全文原文…">${esc(e.fullText)}</textarea></details>
    <div class="form-msg" data-editor-msg="${i}"></div>
  </article>`).join("");
  $("#btnAddPaper").disabled = editors.length >= 5;
  $("#btnAddPaper").innerHTML = editors.length >= 5 ? "已达到 5 篇上限" : `${icon("plus")}<span>添加一篇</span>`;
}
async function handleEditorDoi(i) {
  const input = $(`#editorRows [data-editor-doi="${i}"]`), raw = input?.value.trim() || "";
  if (!raw) { setEditorCardMsg(i, "请先粘贴 DOI 或论文链接。", true); input?.focus(); return; }
  const card = $(`#editorRows .editor-card[data-i="${i}"]`); const btn = card?.querySelector("[data-editor-fetch]");
  if (btn) btn.disabled = true; setEditorCardMsg(i, "正在抓取标题与摘要…");
  try {
    const res = await resolveIdentifier(parseInput(raw));
    const e = editors[i];
    e.title = res.title || e.title; e.meta = res.meta || e.meta; e.abstract = res.abstract || e.abstract;
    e.links = sanitizeLinks(res.links); e.sentences = null;
    if (res.seedFull) e.fullText = res.seedFull.sections.flatMap(s => s.paras || []).join("\n\n");
    renderEditors();
    setEditorCardMsg(i, res.abstract ? "抓取成功，字段已填入；请核对后生成对比。" : "只抓到标题/元数据，未获得摘要。请手动补摘要或上传 PDF。", !res.abstract);
  } catch (err) { setEditorCardMsg(i, "抓取失败：" + err.message, true); if (btn) btn.disabled = false; }
}
async function handleEditorPdf(i, file) {
  if (!file) return;
  setEditorCardMsg(i, "正在本地解析 PDF…");
  const card = $(`#editorRows .editor-card[data-i="${i}"]`), input = card?.querySelector("[data-editor-pdf]");
  if (input) input.disabled = true;
  try {
    const pdf = await extractPdfFile(file, { sourceName: file.name, onProgress: (page, total) => setEditorCardMsg(i, `解析第 ${page}/${total} 页…`) });
    const e = editors[i];
    e.title = pdf.title || e.title; e.meta = e.meta || `PDF 本地解析，${pdf.pageCount} 页`; e.abstract = pdf.abstract || e.abstract; e.fullText = pdf.fullText;
    e.sentences = null;
    renderEditors();
    setEditorCardMsg(i, pdf.title && pdf.abstract ? `已提取标题、摘要与全文（${pdf.pageCount} 页）。` : `已填入全文（${pdf.pageCount} 页），但${!pdf.title && !pdf.abstract ? "未识别标题与摘要" : !pdf.title ? "未识别标题" : "未识别摘要"}，请手动补齐。`, !pdf.abstract || !pdf.title);
  } catch (err) { setEditorCardMsg(i, "PDF 解析失败：" + err.message, true); if (input) input.disabled = false; }
}
function buildFromEditors() {
  const msg = $("#editorMsg");
  const included = editors.map((e, i) => ({ e, i })).filter(({ e }) => e.title.trim() || e.abstract.trim() || e.fullText.trim());
  if (included.length < 2) { setFormMsg(msg, "至少需要两篇填了标题与摘要的论文。空白卡片会被忽略。", "error"); return; }
  for (const { e, i } of included) {
    if (!e.title.trim() || !e.abstract.trim()) { setFormMsg(msg, `论文 ${L[i]} 还缺${!e.title.trim() ? "标题" : "摘要"}；请补全或移除这张卡片。`, "error"); return; }
  }
  const papers = [];
  for (const { e, i } of included) {
    const abstract = e.abstract.replace(/\s+/g, " ").trim(), texts = splitSentences(abstract);
    if (!texts.length) { setFormMsg(msg, `论文 ${L[i]} 的摘要无法切分成句子。`, "error"); return; }
    const old = S.papers.find(p => p.title.trim() === e.title.trim()) || S.papers.find(p => p.sentences?.[0]?.text === texts[0]);
    const previous = e.sentences || old?.sentences || [];
    const sentences = texts.map(text => { const prev = previous.find(s => s.text === text && s.zh); return { text, zh: prev?.zh || "" }; });
    const doi = extractDoi(e.meta) || cleanDoi(e.links?.doi || "");
    const links = sanitizeLinks({ ...(e.links || {}), ...(doi ? { doi } : {}), url: doi ? `https://doi.org/${doi}` : (e.links?.url || "") });
    const fullText = e.fullText.trim();
    const paragraphs = fullText ? fullText.split(/\n+/).map(t => t.replace(/\s+/g, " ").trim()).filter(Boolean) : [];
    papers.push({
      id: old?.id || uid("p"), title: e.title.trim(), meta: e.meta.trim() || (doi ? `DOI ${doi}` : ""), abstract, sentences,
      oneline: old?.oneline && old.onelineSource === "curated" ? old.oneline : "", onelineSource: old?.onelineSource === "curated" ? "curated" : "",
      links, url: links.url, sources: old?.sources?.length ? old.sources : [{ name: "手动编辑 / 粘贴", ok: true, detail: "用户输入的内容" }],
      titleSource: old?.titleSource || "手动编辑", abstractSource: old?.abstractSource || "手动粘贴",
      translation: { status: sentences.every(s => s.zh) ? "done" : "idle", engine: old?.translation?.engine || "auto" },
      fulltext: paragraphs.length ? { status: "user", source: "你提供/粘贴的原文", sections: [{ head: "用户提供的全文", paras: paragraphs }], chars: fullText.length } : { status: "idle" }
    });
  }
  closeDialog($("#editorDialog")); applyPapers(papers); toast(`已按编辑台生成 ${papers.length} 篇对照。`, "ok");
}

/* ---- settings + AI ---- */
function setButtonBusy(btn, busy, label = "处理中…") {
  if (!btn) return;
  if (busy) { btn.dataset.oldHtml = btn.innerHTML; btn.disabled = true; btn.classList.add("is-busy"); btn.innerHTML = `<span class="spinner" aria-hidden="true"></span>${esc(label)}`; }
  else { btn.disabled = false; btn.classList.remove("is-busy"); if (btn.dataset.oldHtml) { btn.innerHTML = btn.dataset.oldHtml; delete btn.dataset.oldHtml; } }
}
function openSettings() {
  $("#apiKey").value = SETTINGS.key; $("#apiBase").value = SETTINGS.base; $("#apiModel").value = SETTINGS.model;
  $("#autoTranslate").checked = autoTranslate; setFormMsg($("#aiMsg"), "");
  $("#apiKey").type = "password"; $("#btnKeyToggle").textContent = "显示";
  openDialog($("#settingsDialog"));
}
function saveSettingsFromForm(silent = false) {
  SETTINGS.key = $("#apiKey").value.trim();
  SETTINGS.base = $("#apiBase").value.trim() || "https://api.openai.com/v1";
  SETTINGS.model = $("#apiModel").value.trim() || "gpt-4o-mini";
  const ok = saveSettings();
  if (!silent) setFormMsg($("#aiMsg"), ok ? "设置已保存在这台设备的浏览器里。" : "这个浏览器禁止本地存储，设置只在本次页面有效。", ok ? "ok" : "error");
  return ok;
}
async function handleAI(kind) {
  const analyze = kind === "analyze";
  const btn = analyze ? $("#btnAI") : $("#btnAITranslate");
  const msg = $("#aiMsg");
  if (S.papers.length < 2) { setFormMsg(msg, "当前没有至少两篇论文可供分析。", "error"); return; }
  saveSettingsFromForm(true);
  setFormMsg(msg, analyze ? "AI 正在逐句阅读，校验引用后返回…" : "AI 正在翻译全部摘要句子…");
  setButtonBusy(btn, true, analyze ? "分析中…" : "翻译中…");
  try {
    if (analyze) {
      const payload = await aiApply();
      renderAll(); saveHistory({ replaceId: S.historyId || null });
      closeDialog($("#settingsDialog")); selectConclusion(0, { scroll: false }); scrollToResults();
      toast(`AI 已生成 ${S.conclusions.length} 条结论、${S.terms.length} 个术语${payload.badRefs?.length ? `；剔除 ${payload.badRefs.length} 个无效句号` : ""}。`, "ok");
    } else {
      const r = await aiTranslateAll(); renderAll(); saveHistory({ replaceId: S.historyId || null });
      if (autoTranslate) queueTranslations(S.papers);
      closeDialog($("#settingsDialog")); toast(`AI 已翻译 ${r.papers} 篇、${r.changed} 句。`, "ok");
    }
  } catch (err) { setFormMsg(msg, "失败：" + err.message, "error"); }
  finally { setButtonBusy(btn, false); }
}

/* ---- sharing ---- */
async function openShare() {
  const box = $("#shareUrl"), msg = $("#shareMsg"), notice = $("#shareNotice"), copy = $("#btnCopyShare");
  const local = location.protocol === "file:";
  openDialog($("#shareDialog")); box.value = ""; setFormMsg(msg, "正在打包当前对比…"); notice.className = "notice-box"; notice.textContent = ""; copy.disabled = true;
  const upfront = $(".share-upfront"); if (upfront) upfront.hidden = !local;
  copy.textContent = local ? "仍要复制本地链接" : "复制链接";
  try {
    const payload = await packShare(snapshot());
    const url = location.href.split("#")[0] + "#v=" + payload;
    box.value = url;
    box.focus(); box.select();
    try { history.replaceState(null, "", "#v=" + payload); } catch {}
    if (local) {
      notice.className = "notice-box warn";
      notice.innerHTML = `<strong>本地文件模式：不能跨电脑分享。</strong> 这条链接包含本机文件路径，只在当前电脑打开同一文件时有效，<strong>请勿直接发给别人</strong>。要生成可转发的链接，请先把本文件部署到任意 http(s) 静态网站，再从网站地址生成。`;
    } else {
      notice.className = "notice-box" + (url.length > 12000 ? " warn" : "");
      notice.innerHTML = `<strong>网页模式：可跨电脑打开。</strong> 对比数据写在 # 之后，不上传服务器，发给对方即可恢复这次对照。${url.length > 12000 ? `<br><strong>链接较长（${url.length.toLocaleString()} 字符）。</strong> 部分聊天软件可能截断，建议直接粘贴到浏览器地址栏。` : ""}`;
    }
    setFormMsg(msg, local ? "本地链接已生成（仅本机有效，请勿直接发送）。" : "链接已生成，可发给他人；数据不上传服务器。", "ok"); copy.disabled = false;
  } catch (err) { setFormMsg(msg, "生成分享链接失败：" + err.message, "error"); }
}
async function copyShareUrl() {
  const box = $("#shareUrl"), msg = $("#shareMsg"), text = box.value;
  if (!text) return;
  try { await navigator.clipboard.writeText(text); setFormMsg(msg, "链接已复制到剪贴板。", "ok"); }
  catch {
    try { box.focus(); box.select(); const ok = document.execCommand("copy"); if (!ok) throw new Error("浏览器拒绝复制"); setFormMsg(msg, "链接已复制。", "ok"); }
    catch { setFormMsg(msg, "浏览器不允许自动复制。请点进链接框，全选后按 Ctrl+C。", "error"); box.focus(); box.select(); }
  }
}

/* ---- manual conclusion ---- */
function openConclusionDialog() {
  const options = S.papers.map((p, pi) => `<div class="evidence-group">论文 ${L[pi]}：${esc(shortTitle(p.title, 50))}</div>${p.sentences.map((s, si) => `<label class="evidence-option"><input type="checkbox" value="${L[pi]}${si + 1}"><span class="opt-ref">${L[pi]}${si + 1}</span><span class="opt-text">${esc(s.text)}</span></label>`).join("")}`).join("");
  $("#evidenceOptions").innerHTML = options || `<p class="fine-print">当前没有可绑定原句的论文。</p>`;
  $("#newConclusionText").value = ""; $("#newConclusionLevel").value = "strong"; setFormMsg($("#newConclusionMsg"), "");
  openDialog($("#conclusionDialog"));
  setTimeout(() => $("#newConclusionText").focus(), 50);
}
function saveManualConclusion() {
  const text = $("#newConclusionText").value.trim(), msg = $("#newConclusionMsg");
  if (!text) { setFormMsg(msg, "先写下结论内容。", "error"); return; }
  const refs = $$("#evidenceOptions input:checked").map(i => i.value).filter(refExists);
  const level = refs.length ? ($("#newConclusionLevel").value === "strong" ? "strong" : "weak") : "none";
  const c = makeConclusion(text, refs.join(" "), level, refs.length ? "手动批注：由你绑定原文句" : "手动批注：未绑定任何原句，明确标为无依据", "manual");
  S.conclusions.push(c); S.active = S.conclusions.length - 1; S.focusedRef = "";
  closeDialog($("#conclusionDialog")); renderAll(); saveHistory({ replaceId: S.historyId || null });
  selectConclusion(S.active, { scroll: false }); toast(refs.length ? "已加入证据链，并标记绑定原句。" : "已加入；没有绑定原句，所以标为无依据。", "ok");
}

/* ---- citation popover ---- */
function showCite(chip) {
  const ref = chip?.dataset.ref; if (!ref || !refExists(ref)) return;
  const p = paperOf(ref), s = sentenceOf(ref), tip = $("#citePopover");
  $("#citeRef").textContent = `依据句 ${ref}`; $("#citePaper").textContent = p.title || "未命名论文";
  $("#citeText").textContent = s.text + (s.zh && S.showTranslation ? "\n\n" + s.zh : "");
  const external = /^https?:/i.test(chip.getAttribute("href") || "");
  $("#citeHint").textContent = external ? "点击打开论文页面" : "没有外部原文地址，点击定位原句";
  tip.hidden = false;
  const r = chip.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
  let left = clamp(r.left + r.width / 2 - w / 2, 12, innerWidth - w - 12);
  let top = r.bottom + 10; if (top + h > innerHeight - 12) top = r.top - h - 10;
  tip.style.left = left + "px"; tip.style.top = Math.max(10, top) + "px";
}
function scheduleHideCite() { clearTimeout(citeTimer); citeTimer = setTimeout(() => { const tip = $("#citePopover"); if (tip) tip.hidden = true; }, 150); }
function hideCiteNow() { clearTimeout(citeTimer); const tip = $("#citePopover"); if (tip) tip.hidden = true; }

/* ---- initial restore ---- */
async function restoreInitial() {
  const m = location.hash.match(/^#v=(.+)$/);
  if (m) {
    try {
      const state = hydrateState(await unpackShare(m[1]));
      if (!state) throw new UserError("对比数据不完整");
      S = state; S.mode = "custom"; renderAll(); queueFulltexts(S.papers); queueTranslations(S.papers); scrollToResults();
      toast("已从分享链接恢复对比。文字与结论来自链接数据，末句请以原文核对。", "ok");
      return true;
    } catch (err) { toast("分享链接无法恢复：" + err.message + "。已加载示例。", "error"); }
  }
  S = exampleState(); renderAll();
  setTimeout(() => queueFulltexts(S.papers), 280);
  return false;
}
