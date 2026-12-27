/* ───────────────────────── 4. rendering ───────────────────────── */
function activeRefs() {
  if (S.active < 0 || !S.conclusions[S.active]) return [];
  return scoreConclusion(S.conclusions[S.active]).refs;
}
function refHref(ref) {
  const p = paperOf(ref), url = p?.links?.url || p?.url; return validUrl(url) ? url : `#s-${ref[0]}-${ref.slice(1)}`;
}
function refChip(ref, extra = "") {
  if (!refExists(ref)) return `<span class="ref-chip" aria-disabled="true">${esc(ref)}</span>`;
  const href = refHref(ref), external = /^https?:/i.test(href);
  return `<a class="ref-chip ${extra}" data-ref="${esc(ref)}" href="${esc(href)}"${external ? ' target="_blank" rel="noopener"' : ""} aria-label="依据句 ${esc(ref)}，${external ? "打开论文页面" : "定位原句"}">${esc(ref)}</a>`;
}
function refsHtml(refs) { return refs.map(r => refChip(r)).join(""); }
function translationPhase(p) {
  const st = p.translation?.status || "idle", engine = p.translation?.engine || "";
  if (st === "loading") return `<span class="translation-state"><span class="status-spinner spinner" aria-hidden="true"></span>译文生成中</span>`;
  if (st === "error") return `<button type="button" class="translation-state error translation-retry" data-retry-translate="${esc(p.id)}" title="${esc(p.translation?.message || "")}">翻译失败，重试</button>`;
  if (st === "partial") return `<button type="button" class="translation-state error translation-retry" data-retry-translate="${esc(p.id)}" title="${esc(p.translation?.message || "")}">部分译文，重试</button>`;
  if (st === "done") return `<span class="translation-state">${engine === "ai" ? "AI 译文" : engine === "curated" ? "示例译文" : "自动译文"}</span>`;
  return "";
}
function fulltextBadge(p) {
  const st = p.fulltext?.status || "idle";
  if (st === "oa") return `<span class="badge badge-oa">开放获取全文</span>`;
  if (st === "user") return `<span class="badge badge-oa">全文已载入</span>`;
  if (st === "loading") return `<span class="badge">检索全文…</span>`;
  if (st === "paywalled") return `<span class="badge badge-paywall">仅摘要</span>`;
  if (st === "error") return `<span class="badge badge-warn">全文获取失败</span>`;
  return `<span class="badge badge-paywall">尚未检索全文</span>`;
}
function pendingZh(paper) {
  const st = paper.translation?.status || "idle";
  if (st === "loading") return "译文生成中…";
  if (st === "error") return "暂无译文，翻译服务不可用";
  if (st === "partial") return "暂无译文，点击「中英对照」重试";
  if (st === "idle") return autoTranslate ? "译文生成中…" : "尚未翻译，可在分析设置中开启";
  return "暂无译文";
}
function onelineLabel(p) {
  if (p.onelineSource === "ai") return `AI 一句话总结<span>，已人工核对前请勿直接引用</span>`;
  if (p.onelineSource === "curated") return `一句话总结<span>，示例译文经人工校对</span>`;
  return `一句话速览<span>，原文摘录，自动选取</span>`;
}
function sentenceHtml(p, i, pi) {
  const s = p.sentences[i], ref = `${L[pi]}${i + 1}`;
  const zh = s.zh ? `<span class="sent-zh" data-raw="${esc(s.zh)}">${esc(s.zh)}</span>` : `<span class="sent-zh pending">${esc(pendingZh(p))}</span>`;
  const focused = S.focusedRef === ref;
  return `<button type="button" class="sentence${focused ? " is-focus" : ""}" data-ref="${ref}" aria-pressed="${focused}" title="点击高亮这一句">
    <span class="sent-no">${ref}</span><span class="sent-body"><span class="sent-en" data-raw="${esc(s.text)}">${esc(s.text)}</span>${zh}</span>
  </button>`;
}
function fulltextBodyHtml(p) {
  const sections = p.fulltext?.sections || [];
  if (!sections.length) return `<p class="ft-empty">没有可显示的段落。</p>`;
  const lookup = (para) => {
    const np = normMatch(para);
    for (let i = 0; i < p.sentences.length; i++) {
      const key = normMatch(p.sentences[i].text).slice(0, 64);
      if (key.length >= 30 && np.includes(key)) return `${L[S.papers.indexOf(p)]}${i + 1}`;
    }
    return "";
  };
  const html = sections.map(sec => {
    const paras = (sec.paras || []).map(para => {
      const ref = lookup(para);
      return `<p${ref ? ` class="ft-related" data-ref="${ref}" title="与摘要 ${ref} 的文本高度匹配"` : ""}>${esc(para)}</p>`;
    }).join("");
    return `${sec.head ? `<h4>${esc(sec.head)}</h4>` : ""}${paras}`;
  }).join("");
  return html;
}
const normMatch = s => String(s || "").toLowerCase().replace(/[^a-z0-9]+/g, "");
function fulltextBlockHtml(p) {
  const ft = p.fulltext || { status: "idle" }, st = ft.status;
  let note = "", actions = "";
  const editBtn = `<button type="button" class="ft-btn" data-ft-edit="${esc(p.id)}">补入 PDF / 全文</button>`;
  if (st === "loading") note = `正在检索开放获取全文：Europe PMC / arXiv / OA PDF…`;
  else if (st === "oa") {
    note = `来源：${esc(ft.source || "开放获取版本")}，共 ${ft.sections?.length || 0} 节，约 ${ft.chars || 0} 字。开放获取版本与出版社正式版可能存在版本或排版差异；匹配到的摘要相关段以浅色标出，找不到时不硬标。`;
    actions = `<button type="button" class="ft-btn" data-ft-toggle="${esc(p.id)}">${S.openFull.has(p.id) ? "收起原文全文" : "展开原文全文"}</button>`;
  } else if (st === "user") {
    note = `来源：${esc(ft.source || "你上传或粘贴的原文")}，约 ${ft.chars || 0} 字。仅保存在本机浏览器；分享链接不包含全文。`;
    actions = `<button type="button" class="ft-btn" data-ft-toggle="${esc(p.id)}">${S.openFull.has(p.id) ? "收起原文全文" : "展开原文全文"}</button>`;
  } else if (st === "paywalled") {
    note = `${esc(ft.message || "未发现可自动获取的开放获取全文，可能受出版社付费墙或版权限制。这里不编造全文，仅呈现摘要。")} 可查看原文，或补入 PDF / 粘贴全文。`;
    actions = editBtn;
  } else if (st === "error") {
    note = `${esc(ft.message || "开放获取全文本次获取失败。")}`;
    actions = `<button type="button" class="ft-btn" data-ft-retry="${esc(p.id)}">重新获取全文</button>${editBtn}`;
  } else {
    note = `尚未检索开放获取全文。点击后只尝试合法开放获取来源；没有就明确标成仅摘要。`;
    actions = `<button type="button" class="ft-btn" data-ft-load="${esc(p.id)}">获取开放获取全文</button>${editBtn}`;
  }
  const open = S.openFull.has(p.id) && ["oa", "user"].includes(st);
  const sourceLink = st === "oa" && ft.url ? ` <a href="${esc(ft.url)}" target="_blank" rel="noopener">${icon("external")}打开全文来源</a>` : "";
  return `<div class="fulltext" data-ft-id="${esc(p.id)}">
    <div class="ft-bar"><span class="ft-label">原文全文</span>${fulltextBadge(p)}</div>
    <p class="ft-note">${note}${sourceLink}</p>
    <div class="ft-actions">${actions}</div>
    ${open ? `<div class="ft-body">${fulltextBodyHtml(p)}</div>` : ""}
  </div>`;
}
function paperHtml(p, pi) {
  const hasUrl = validUrl(p.links?.url || p.url);
  const sourceList = (p.sources || []).filter(a => a && a.name);
  const provenance = sourceList.length ? `<details class="provenance"><summary>抓取出处（${sourceList.length} 个来源）</summary>
    ${p.titleSource || p.abstractSource ? `<p class="provenance-summary">题名取自 <b>${esc(p.titleSource || "—")}</b>，摘要取自 <b>${esc(p.abstractSource || "—")}</b>。字段分别择优合并，下面是完整尝试记录。</p>` : ""}
    <ul class="provenance-list">${sourceList.map(a => `<li class="${a.ok ? "ok" : "fail"}">${a.ok ? icon("check") : icon("close")}<span><b>${esc(a.name)}</b>${a.detail ? `：${esc(a.detail)}` : ""}</span></li>`).join("")}</ul></details>` : "";
  return `<article class="paper-card" id="paper-${L[pi]}" data-paper-id="${esc(p.id)}">
    <header class="paper-top"><span class="paper-letter">论文 ${L[pi]}</span><div class="paper-badges">${translationPhase(p)}</div></header>
    <h2 class="paper-title">${esc(p.title || "未命名论文")}</h2>
    <p class="paper-meta">${esc(p.meta || "未提供出处信息")}</p>
    <div class="paper-links">${hasUrl ? `<a class="paper-link" href="${esc(p.links?.url || p.url)}" target="_blank" rel="noopener">${icon("external")}打开原文</a>` : `<span class="paper-link" title="没有可用的原文地址">原文地址未提供</span>`}${p.links?.doi ? `<span class="paper-link" title="DOI">${esc(p.links.doi)}</span>` : ""}</div>
    ${provenance}
    ${p.oneline ? `<div class="oneline"><span class="oneline-label">${onelineLabel(p)}</span><p class="oneline-text" data-raw="${esc(p.oneline)}">${esc(p.oneline)}</p></div>` : ""}
    <div class="sentences">${p.sentences.map((_, i) => sentenceHtml(p, i, pi)).join("")}</div>
    ${fulltextBlockHtml(p)}
  </article>`;
}
function renderPapers() {
  const box = $("#papers");
  if (!S.papers.length) { box.innerHTML = `<div class="empty-state"><h3>还没有论文</h3><p>在上面粘贴至少两条真实论文链接，或上传两个 PDF，开始一次对照。</p></div>`; return; }
  box.dataset.count = String(S.papers.length);
  box.innerHTML = S.papers.map(paperHtml).join("");
  updateSentenceHighlights();
}
function renderToolbar() {
  $("#toolbarLabel").textContent = S.mode === "example" ? "示例对照" : "本次对照";
  const strong = S.conclusions.filter(c => scoreConclusion(c).level === "strong").length;
  const weak = S.conclusions.filter(c => scoreConclusion(c).level === "weak").length;
  const none = S.conclusions.filter(c => scoreConclusion(c).level === "none").length;
  const full = S.papers.filter(p => ["oa", "user"].includes(p.fulltext?.status)).length;
  $("#resultSummary").innerHTML = `<span><b>${S.papers.length}</b> 篇论文</span><span><b>${S.conclusions.length}</b> 条结论（强 ${strong}，弱 ${weak}，无依据 ${none}）</span><span>全文可用 <b>${full}</b> 篇</span>`;
  $("#btnTranslate").setAttribute("aria-pressed", String(!!S.showTranslation));
  document.body.classList.toggle("show-zh", !!S.showTranslation);
  $("#translationNote").textContent = S.analysisMode === "curated"
    ? "点任意一句：高亮它，也高亮它的译文。示例译文经人工校对；实际机器译文仅供辅助，以原文为准。"
    : "点任意一句：高亮它，也高亮它的译文。译文由自动翻译或 AI 生成，仅供辅助阅读，以原文为准。";
  $("#footerStamp").textContent = S.mode === "example" ? "证据优先，不编造，可复核" : "抓取记录已保留，无依据不补写";
  document.title = S.mode === "example" ? "论文摘要对比工具 · 先看证据，再读论文" : `论文对比：${S.papers.map(p => shortTitle(p.title, 32)).join(" × ")}，论文摘要对比工具`;
}
function renderAnalysisStrip() {
  const strong = S.conclusions.filter(c => scoreConclusion(c).level === "strong").length;
  const weak = S.conclusions.filter(c => scoreConclusion(c).level === "weak").length;
  const none = S.conclusions.filter(c => scoreConclusion(c).level === "none").length;
  const mode = S.analysisMode === "ai" ? "AI 分析" : S.analysisMode === "curated" ? "人工示例" : "本地规则";
  $("#analysisStrip").innerHTML = `<span><b>分析方式</b> ${mode}</span>
    <span class="strip-stat">强支撑 <strong>${strong}</strong></span><span class="strip-stat">弱支撑 <strong>${weak}</strong></span><span class="strip-stat">无依据 <strong>${none}</strong></span>
    <span class="strip-note" title="${esc(S.analysisNote || "")}">${esc(S.analysisNote || "")}</span>
    ${S.analysisMode !== "ai" ? `<button type="button" class="strip-action" data-open-settings="1">用 API Key 深读</button>` : ""}`;
}
function renderConclusions() {
  const box = $("#conclusions"), pane = $("#evidenceBody");
  if (!S.conclusions.length) {
    box.innerHTML = `<div class="empty-state"><h3>还没有结论</h3><p>规则分析没有产出可靠结论。你可以手动添加一条并绑定原句，或用自己的 API Key 让模型基于这些摘要做证据对齐。</p><div class="empty-actions"><button type="button" class="btn primary" data-open-add="1">${icon("plus")}添加结论</button><button type="button" class="btn" data-open-settings="1">AI 分析</button></div></div>`;
    pane.innerHTML = `<p class="evidence-empty">暂无结论。添加一条结论后，这里会显示它对应的逐句依据链。</p>`;
    return;
  }
  if (S.active < 0 || S.active >= S.conclusions.length) S.active = 0;
  box.innerHTML = S.conclusions.map((c, i) => {
    const sc = scoreConclusion(c);
    return `<article class="citem${i === S.active ? " active" : ""}" data-i="${i}">
      <button type="button" class="citem-main" data-activate="${i}" aria-pressed="${i === S.active}">
        <span class="citem-no">${String(i + 1).padStart(2, "0")}</span>
        <span class="citem-body"><span class="citem-meta"><span class="badge b-${sc.level}">${LEVEL[sc.level]}</span>${c.source === "ai" ? `<span class="badge">AI 生成</span>` : c.source === "local" ? `<span class="badge">规则对齐</span>` : c.source === "manual" ? `<span class="badge">手动批注</span>` : ""}<span class="score">可信度 <b>${sc.score}</b>/100</span></span>
        <span class="citem-text">${esc(c.text)}</span></span>
      </button>
      <div class="citem-foot">${sc.refs.length ? `<span class="refs">${refsHtml(sc.refs)}</span>` : `<span class="badge b-none">无原文依据</span>`}${c.reason ? `<p class="reason">${esc(c.reason)}</p>` : ""}</div>
    </article>`;
  }).join("");
  renderEvidence();
}
function renderEvidence() {
  const pane = $("#evidenceBody");
  const c = S.conclusions[S.active];
  if (!c) { pane.innerHTML = `<p class="evidence-kicker">依据链</p><p class="evidence-empty">选择任意结论，查看它的逐句依据链。</p>`; return; }
  const sc = scoreConclusion(c);
  const head = `<div class="evidence-meta"><span class="evidence-kicker">依据链</span><span class="evidence-index">${String(S.active + 1).padStart(2, "0")} / ${String(S.conclusions.length).padStart(2, "0")}</span><span class="badge b-${sc.level}">${LEVEL[sc.level]}</span><span class="score">可信度 <b>${sc.score}</b>/100</span></div><p class="evidence-quote">${esc(c.text)}</p>`;
  if (!sc.refs.length) {
    pane.innerHTML = `${head}<div class="evidence-none"><strong>无原文依据</strong>这条结论只作为待核查假设保留，可信度记为 0。请为它绑定原句，或删除它。</div>`;
    return;
  }
  const items = sc.refs.map(ref => {
    const p = paperOf(ref), s = sentenceOf(ref); if (!s) return "";
    return `<li class="chain-item"><div class="chain-head">${refChip(ref)}<span class="chain-paper" title="${esc(p.title)}">论文 ${ref[0]}</span><span class="chain-kind">摘要原句</span></div>
      <p class="chain-text">${esc(s.text)}</p>${s.zh && S.showTranslation ? `<p class="chain-zh">${esc(s.zh)}</p>` : ""}</li>`;
  }).join("");
  const papers = new Set(sc.refs.map(r => r[0])).size;
  pane.innerHTML = `${head}<ol class="evidence-chain">${items}</ol><div class="evidence-summary"><span><b>${sc.refs.length}</b> 句依据</span><span><b>${papers}</b> 篇论文</span><span>评分为证据强度，不代表真实性</span></div>`;
}
function renderTable() {
  const table = $("#compareTable");
  if (!S.table.length) { table.innerHTML = `<tbody><tr><td>暂无对比表。</td></tr></tbody>`; return; }
  const missing = /未报告|未发现|未识别|未提供/;
  const rows = S.table.map(row => `<tr>${row.map((cell, ci) => ci === 0 ? `<th scope="row">${esc(cell)}</th>` : `<td>${missing.test(String(cell)) ? `<span class="missing-tag">${esc(cell)}</span>` : esc(cell)}</td>`).join("")}</tr>`).join("");
  table.innerHTML = `<thead><tr><th scope="col">维度</th>${S.papers.map((p, i) => `<th scope="col">论文 ${L[i]}<small>${esc(p.title)}</small></th>`).join("")}</tr></thead><tbody>${rows}</tbody>`;
  table.style.minWidth = `${190 + Math.max(1, S.papers.length) * 190}px`;
}
function termRefsHtml(raw) {
  const refs = normalizeRefs(raw).filter(refExists);
  return refs.length ? `<span class="term-refs">依据句：${refsHtml(refs)}</span>` : "";
}
function renderGlossary() {
  const box = $("#glossary");
  if (!S.terms.length) { box.innerHTML = `<div class="empty-state"><h3>暂无术语</h3><p>自动规则没有找到可归纳的重复术语。可以让 AI 生成术语解释，或保留为空，不强行补词条。</p><button type="button" class="btn" data-open-settings="1">AI 生成术语</button></div>`; return; }
  if (S.activeTerm < 0 || S.activeTerm >= S.terms.length) S.activeTerm = 0;
  box.innerHTML = `<div class="term-list" role="tablist" aria-label="术语列表">${S.terms.map((t, i) => `<button type="button" class="term-btn${i === S.activeTerm ? " active" : ""}" role="tab" aria-selected="${i === S.activeTerm}" data-term="${i}">${esc(t.term)}<span class="term-index">${String(i + 1).padStart(2, "0")}</span></button>`).join("")}</div>
    <div class="term-detail">${S.terms.map((t, i) => `<article class="term-entry${i === S.activeTerm ? " active" : ""}" data-term-entry="${i}"><h3>${esc(t.term)}</h3><p>${esc(t.def)}</p>${t.note ? `<span class="term-note">${esc(t.note)}</span>` : ""}${termRefsHtml(t.refs)}</article>`).join("")}</div>`;
}
function renderAll() {
  if (S.active >= S.conclusions.length) S.active = S.conclusions.length ? 0 : -1;
  if (S.activeTerm >= S.terms.length) S.activeTerm = S.terms.length ? 0 : -1;
  renderPapers(); renderToolbar(); renderConclusions(); renderAnalysisStrip(); renderTable(); renderGlossary();
  applySearch(false);
  if (S.query) $("#searchInput").value = S.query;
}
function scrollToSentence(ref) {
  if (!ref) return;
  const el = $(`#papers .sentence[data-ref="${ref}"]`); if (!el) return;
  /* Compute the visible sticky chrome instead of hard-coding it: the context bar can wrap on phones. */
  const toolbarH = $(".toolbar")?.getBoundingClientRect().height || 0;
  const context = $("#paperContext");
  const contextH = context && !context.hidden ? context.getBoundingClientRect().height + 22 : 0;
  const offset = Math.round(toolbarH + contextH + 12);
  const top = el.getBoundingClientRect().top + scrollY - offset;
  scrollTo({ top: Math.max(0, top), behavior: prefersReducedMotion() ? "auto" : "smooth" });
  el.focus({ preventScroll: true });
}
function selectConclusion(index, opts = {}) {
  if (!S.conclusions[index]) return;
  S.active = index;
  const firstRef = activeRefs()[0] || "";
  S.focusedRef = firstRef;
  $$("#conclusions .citem").forEach((el, i) => { const on = i === index; el.classList.toggle("active", on); const btn = $(".citem-main", el); if (btn) btn.setAttribute("aria-pressed", String(on)); });
  renderEvidence(); updateSentenceHighlights();
  if (opts.scroll !== false && firstRef) scrollToSentence(firstRef);
}
function selectTerm(index) {
  if (!S.terms[index]) return;
  S.activeTerm = index;
  $$("#glossary .term-btn").forEach((el, i) => { const on = i === index; el.classList.toggle("active", on); el.setAttribute("aria-selected", String(on)); });
  $$("#glossary .term-entry").forEach((el, i) => el.classList.toggle("active", i === index));
}
function updateSentenceHighlights() {
  const ev = new Set(activeRefs());
  $$("#papers .sentence").forEach(el => {
    const ref = el.dataset.ref, focus = ref === S.focusedRef;
    el.classList.toggle("is-evidence", ev.has(ref));
    el.classList.toggle("is-focus", focus);
    el.setAttribute("aria-pressed", String(focus));
  });
  renderPaperContext();
  scheduleThreads();
}
/* Sticky context bar inside the original-text section: keeps the active conclusion,
   its reference switches and a way back to the evidence chain visible after the jump. */
function renderPaperContext() {
  const bar = $("#paperContext"); if (!bar) return;
  const c = S.conclusions[S.active];
  if (!c || S.active < 0) { bar.hidden = true; return; }
  const refs = activeRefs();
  const focusRef = S.focusedRef || refs[0] || "";
  bar.hidden = false;
  $("#paperContextIndex").textContent = `${String(S.active + 1).padStart(2, "0")} / ${String(S.conclusions.length).padStart(2, "0")}`;
  const text = $("#paperContextText"); text.textContent = c.text; text.title = c.text;
  $("#paperContextRefs").innerHTML = refs.length
    ? refs.map(r => `<button type="button" class="context-ref${r === focusRef ? " is-current" : ""}" data-context-ref="${esc(r)}"${r === focusRef ? ' aria-current="true"' : ""} aria-label="定位原文句 ${esc(r)}">${esc(r)}</button>`).join("")
    : `<span class="context-none">无原文依据</span>`;
}
/* Dashed evidence threads from the sticky conclusion bar to each source sentence.
   The overlay lives in viewport coordinates and is recomputed on scroll / resize / zoom.
   Lines run in the card's left padding, so they never cross the reading text. */
let threadRaf = 0, threadTick = 0;
function renderEvidenceThreads() {
  const svg = $("#evidenceThread"); if (!svg) return;
  const bar = $("#paperContext"), refs = activeRefs();
  const clear = () => { if (svg.innerHTML) svg.innerHTML = ""; svg.dataset.threadCount = "0"; svg.dataset.threadActive = ""; };
  if (!bar || bar.hidden || !refs.length || S.active < 0) { clear(); return; }
  const br = bar.getBoundingClientRect();
  if (br.width < 1 || br.height < 1 || br.bottom <= 0 || br.top >= innerHeight) { clear(); return; }
  const focusRef = S.focusedRef || refs[0] || "";
  const items = [];
  for (const ref of refs) {
    const el = $(`#papers .sentence[data-ref="${ref}"]`); if (!el) continue;
    const r = el.getBoundingClientRect();
    const y = Math.round(r.top + r.height / 2);
    if (y < br.bottom + 8) continue;
    items.push({ ref, y, railX: Math.round(r.left - 5), anchorX: Math.round(r.left + 1), visible: r.bottom > 0 && r.top < innerHeight });
  }
  if (!items.length) { clear(); return; }
  const groups = new Map();
  for (const it of items) { const g = groups.get(it.railX) || []; g.push(it); groups.set(it.railX, g); }
  const startY = Math.round(br.bottom + 3);
  let markup = "";
  for (const [railX, list] of groups) {
    list.sort((a, b) => a.y - b.y);
    const lastY = list[list.length - 1].y;
    const groupActive = list.some(x => x.ref === focusRef);
    const activeTarget = list.find(x => x.ref === focusRef);
    markup += `<g class="thread-rail${groupActive ? " has-active" : ""}" data-rail="${railX}">`;
    markup += `<circle class="thread-port${groupActive ? " is-active" : ""}" cx="${railX}" cy="${startY}" r="2.4"></circle>`;
    if (activeTarget) {
      markup += `<path class="thread-trunk is-active" d="M ${railX} ${startY} V ${activeTarget.y}"></path>`;
      if (lastY > activeTarget.y) markup += `<path class="thread-trunk" d="M ${railX} ${activeTarget.y} V ${lastY}"></path>`;
    } else {
      markup += `<path class="thread-trunk" d="M ${railX} ${startY} V ${lastY}"></path>`;
    }
    for (const t of list) {
      const on = t.ref === focusRef;
      markup += `<path class="thread-branch${on ? " is-active" : ""}" data-ref="${esc(t.ref)}" d="M ${railX} ${t.y - 7} Q ${railX} ${t.y} ${railX + 4} ${t.y} L ${t.anchorX} ${t.y}"></path>`;
      markup += `<g class="thread-node${on ? " is-active" : ""}" data-ref="${esc(t.ref)}" data-x="${t.anchorX}" data-y="${t.y}" transform="translate(${t.anchorX} ${t.y})"><circle class="thread-ring" r="${on ? 4.6 : 3.3}"></circle><circle class="thread-dot" r="${on ? 2.3 : 1}"></circle></g>`;
    }
    markup += `</g>`;
  }
  svg.innerHTML = markup;
  svg.dataset.threadCount = String(items.length);
  svg.dataset.threadActive = focusRef;
  svg.dataset.threadVisible = String(items.filter(x => x.visible).length);
  svg.dataset.threadTick = String(++threadTick);
}
function scheduleThreads() {
  if (threadRaf) return;
  const raf = window.requestAnimationFrame || (fn => setTimeout(fn, 16));
  threadRaf = raf(() => { threadRaf = 0; renderEvidenceThreads(); });
}
function updateTranslationStatusUI(paper) {
  if (!S.papers.includes(paper)) return;
  const card = $(`#papers .paper-card[data-paper-id="${paper.id}"]`); if (!card) return;
  const slot = $(".paper-badges", card); if (slot) slot.innerHTML = translationPhase(paper);
  const button = $("#btnTranslate"); if (button) button.setAttribute("aria-pressed", String(!!S.showTranslation));
}
function refreshFulltextBox(paper) {
  if (!S.papers.includes(paper)) return;
  const card = $(`#papers .paper-card[data-paper-id="${paper.id}"]`); if (!card) return;
  const old = $(".fulltext", card); if (!old) return;
  const holder = document.createElement("div"); holder.innerHTML = fulltextBlockHtml(paper);
  old.replaceWith(holder.firstElementChild);
  renderToolbar();
}
function applySearch(count = true) {
  const q = String(S.query || "").trim(), box = $("#papers");
  let hits = 0;
  $$("[data-raw]", box).forEach(el => {
    const raw = el.dataset.raw || "";
    if (!q) { el.textContent = raw; return; }
    const re = new RegExp("(" + q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ")", "gi");
    const parts = raw.split(re);
    el.innerHTML = parts.map((part, i) => i % 2 ? (hits++, `<mark class="search-hit">${esc(part)}</mark>`) : esc(part)).join("");
  });
  if (count) $("#searchCount").textContent = q ? `${hits} 处` : "";
  scheduleThreads();
}
const prefersReducedMotion = () => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
