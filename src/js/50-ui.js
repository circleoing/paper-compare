/* ───────────────────────── 6. events & boot ───────────────────────── */
function setTheme(dark, persist = true) {
  document.documentElement.dataset.theme = dark ? "dark" : "light";
  const btn = $("#btnTheme");
  if (btn) { const label = btn.querySelector("[data-theme-label]"); if (label) label.textContent = dark ? "切到浅色主题" : "切到深色主题"; else btn.textContent = dark ? "切到浅色主题" : "切到深色主题"; btn.setAttribute("aria-pressed", String(dark)); }
  if (persist) store.set("pct-theme", dark ? "dark" : "light");
}
function closeToolMenu() { const menu = $("#toolMenu"); if (menu) menu.open = false; }
function activateTab(name) {
  $$(".intake-tab").forEach(t => { const on = t.dataset.tab === name; t.setAttribute("aria-selected", String(on)); t.tabIndex = on ? 0 : -1; });
  $$(".intake-panel").forEach(p => { p.hidden = p.id !== "panel" + name.replace(/^./, c => c.toUpperCase()); });
}
function updateLinkHint() {
  const el = $("#linkHint"), input = $("#linkInputs"); if (!el || !input) return;
  const lines = input.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean);
  const set = (text, kind = "") => { el.textContent = text; el.className = "input-hint" + (kind ? " " + kind : ""); };
  if (!lines.length) return set("至少 2 条链接");
  if (lines.length > 5) return set("一次最多比较 5 篇，请保留前 5 条。", "error");
  const parsed = lines.map(line => ({ line, ident: parseInput(line) }));
  const bad = parsed.findIndex(x => x.ident.type === "invalid" || x.ident.type === "unsupported");
  if (bad >= 0) return set(`第 ${bad + 1} 行还没识别为论文链接：请用 DOI / arXiv / PubMed 或出版社页面。`, "error");
  const keys = parsed.map(x => `${x.ident.type}:${x.ident.id || x.ident.url}`);
  if (new Set(keys).size !== keys.length) return set("有重复链接；重复行会被跳过，不会重复抓取。", "error");
  if (lines.length < 2) return set("还需至少 1 条链接才能对比。");
  const counts = {};
  parsed.forEach(x => { const k = typeLabel(x.ident.type); counts[k] = (counts[k] || 0) + 1; });
  set(`已识别 ${lines.length} 条：${Object.entries(counts).map(([k, n]) => `${k} × ${n}`).join("，")}`, "ok");
}
function handleJobAction(action) {
  if (action === "build-valid") buildFromJob();
  else if (action === "open-editor") openEditor({ mode: "job" });
  else if (action === "retry-links") startLinkCompare();
  else if (action === "repick-pdf") $("#pdfInput")?.click();
}
function loadTheme() {
  const saved = store.get("pct-theme", "light");
  setTheme(saved === "dark", false);
}
function bindDialogs() {
  $$("dialog.modal").forEach(d => d.addEventListener("close", syncModalBody));
  $$("dialog.modal form").forEach(f => f.addEventListener("submit", e => e.preventDefault()));
  $("#settingsDialog").addEventListener("close", () => saveSettingsFromForm(true));
}
function bindTabs() {
  const tabs = $$(".intake-tab");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => activateTab(tab.dataset.tab));
    tab.addEventListener("keydown", e => {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
      e.preventDefault(); const idx = tabs.indexOf(tab);
      const next = e.key === "Home" ? 0 : e.key === "End" ? tabs.length - 1 : (idx + (e.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
      tabs[next].focus(); activateTab(tabs[next].dataset.tab);
    });
  });
}
function bindIntake() {
  $("#btnLinkGo").addEventListener("click", startLinkCompare);
  $("#linkInputs").addEventListener("input", updateLinkHint);
  $("#linkInputs").addEventListener("keydown", e => { if ((e.ctrlKey || e.metaKey) && e.key === "Enter") { e.preventDefault(); startLinkCompare(); } });
  $("#btnSampleLinks").addEventListener("click", () => {
    activateTab("links");
    $("#linkInputs").value = "https://arxiv.org/abs/1706.03762\nhttps://arxiv.org/abs/1810.04805";
    updateLinkHint(); $("#linkInputs").focus();
  });
  $("#btnPdfPick").addEventListener("click", () => $("#pdfInput").click());
  $("#pdfDrop").addEventListener("keydown", e => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); $("#pdfInput").click(); } });
  $("#pdfInput").addEventListener("change", async e => { const files = [...(e.target.files || [])]; e.target.value = ""; if (files.length) await startPdfCompare(files); });
  const drop = $("#pdfDrop");
  for (const ev of ["dragenter", "dragover"]) drop.addEventListener(ev, e => { e.preventDefault(); e.stopPropagation(); drop.classList.add("is-drag"); });
  drop.addEventListener("dragleave", e => { if (!drop.contains(e.relatedTarget)) drop.classList.remove("is-drag"); });
  drop.addEventListener("drop", async e => {
    e.preventDefault(); e.stopPropagation(); drop.classList.remove("is-drag");
    const files = [...(e.dataTransfer?.files || [])];
    if (files.some(f => !/\.pdf$/i.test(f.name) && f.type !== "application/pdf")) toast("已忽略非 PDF 文件。", "error");
    if (files.length) await startPdfCompare(files);
  });
  $("#btnOpenEditor").addEventListener("click", () => openEditor({ mode: "blank" }));
  $("#intakeStatus").addEventListener("click", e => {
    if (e.target.closest("[data-job-close]")) { JOB = { mode: "", running: false, rows: [], summary: "", compact: false, built: false }; renderJobStatus(); return; }
    const act = e.target.closest("[data-job-action]")?.dataset.jobAction; if (act) handleJobAction(act);
  });
}
function bindToolbar() {
  $("#btnTranslate").addEventListener("click", () => {
    S.showTranslation = !S.showTranslation;
    $("#btnTranslate").setAttribute("aria-pressed", String(S.showTranslation));
    document.body.classList.toggle("show-zh", S.showTranslation);
    if (S.showTranslation) queueTranslations(S.papers);
    renderEvidence();
    updateSentenceHighlights();
  });
  $("#btnEdit").addEventListener("click", () => { closeToolMenu(); openEditor({ mode: "current" }); });
  $("#btnSettings").addEventListener("click", () => { closeToolMenu(); openSettings(); });
  $("#btnShare").addEventListener("click", openShare);
  $("#btnHistory").addEventListener("click", () => { closeToolMenu(); openHistory(); });
  $("#btnTheme").addEventListener("click", () => { closeToolMenu(); setTheme(document.documentElement.dataset.theme !== "dark"); });
  $("#btnPrint").addEventListener("click", () => {
    toast("已打开打印窗口：请把目标打印机选为「另存为 PDF」。", "ok");
    setTimeout(() => window.print(), 40);
  });
  $("#searchInput").addEventListener("input", e => { S.query = e.target.value; applySearch(true); });
}
function bindResultInteractions() {
  $("#papers").addEventListener("click", e => {
    const retryTranslate = e.target.closest("[data-retry-translate]");
    if (retryTranslate) {
      const paper = S.papers.find(p => p.id === retryTranslate.dataset.retryTranslate);
      if (paper) { paper._translating = false; paper.translation = { status: "idle", engine: "auto" }; translatePaper(paper); }
      return;
    }
    const ftBtn = e.target.closest("[data-ft-toggle],[data-ft-load],[data-ft-retry],[data-ft-edit]");
    if (ftBtn) {
      const id = ftBtn.dataset.ftToggle || ftBtn.dataset.ftLoad || ftBtn.dataset.ftRetry || ftBtn.dataset.ftEdit;
      const paper = S.papers.find(p => p.id === id); if (!paper) return;
      if (ftBtn.dataset.ftToggle) { S.openFull.has(id) ? S.openFull.delete(id) : S.openFull.add(id); refreshFulltextBox(paper); }
      else if (ftBtn.dataset.ftLoad) { if (paper.fulltext?.status !== "loading") loadFulltext(paper); }
      else if (ftBtn.dataset.ftRetry) { paper.fulltext = { status: "idle" }; refreshFulltextBox(paper); loadFulltext(paper); }
      else if (ftBtn.dataset.ftEdit) { openEditor({ mode: "current", focusFullId: id }); }
      return;
    }
    const ftPara = e.target.closest(".ft-body p[data-ref]");
    if (ftPara) {
      S.focusedRef = ftPara.dataset.ref; updateSentenceHighlights();
      $(`#papers .sentence[data-ref="${S.focusedRef}"]`)?.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" });
      return;
    }
    const sent = e.target.closest(".sentence"); if (!sent) return;
    S.focusedRef = S.focusedRef === sent.dataset.ref ? "" : sent.dataset.ref;
    updateSentenceHighlights();
    if (S.focusedRef) hideCiteNow();
  });
  $("#conclusions").addEventListener("click", e => {
    if (e.target.closest(".ref-chip")) return;
    const item = e.target.closest(".citem"); if (item) selectConclusion(Number(item.dataset.i));
    else if (e.target.closest("[data-open-add]")) openConclusionDialog();
    else if (e.target.closest("[data-open-settings]")) openSettings();
  });
  $("#paperContext").addEventListener("click", e => {
    const btn = e.target.closest("[data-context-ref]"); if (!btn) return;
    S.focusedRef = btn.dataset.contextRef;
    updateSentenceHighlights();
    scrollToSentence(S.focusedRef);
  });
  $("#glossary").addEventListener("click", e => {
    if (e.target.closest(".ref-chip")) return;
    const term = e.target.closest("[data-term]"); if (term) selectTerm(Number(term.dataset.term));
    else if (e.target.closest("[data-open-settings]")) openSettings();
  });
  $("#analysisStrip").addEventListener("click", e => { if (e.target.closest("[data-open-settings]")) openSettings(); });
  $("#btnAddConclusion").addEventListener("click", openConclusionDialog);
  $("#btnSaveConclusion").addEventListener("click", saveManualConclusion);
  $("#evidenceOptions").addEventListener("change", () => {
    const count = $$("#evidenceOptions input:checked").length, sel = $("#newConclusionLevel");
    if (!count) sel.value = "none"; else if (sel.value === "none") sel.value = "strong";
  });
  // Citation links: open the paper website for external URLs; internal links locate the exact sentence.
  document.addEventListener("click", e => {
    const chip = e.target.closest(".ref-chip"); if (!chip) return;
    hideCiteNow();
    const href = chip.getAttribute("href") || "";
    if (href.startsWith("#")) {
      e.preventDefault(); const ref = chip.dataset.ref, el = $(`#papers .sentence[data-ref="${ref}"]`);
      if (!el) return; S.focusedRef = ref; updateSentenceHighlights();
      el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "center" }); el.focus({ preventScroll: true });
    }
  });
  // Hover / focus popover for every citation chip.
  document.addEventListener("mouseover", e => {
    const chip = e.target.closest(".ref-chip"); if (!chip) return;
    clearTimeout(citeTimer); showCite(chip);
  });
  document.addEventListener("mouseout", e => { if (e.target.closest(".ref-chip")) scheduleHideCite(); });
  document.addEventListener("focusin", e => { const chip = e.target.closest(".ref-chip"); if (!chip) return; clearTimeout(citeTimer); showCite(chip); });
  document.addEventListener("focusout", e => { if (e.target.closest(".ref-chip")) scheduleHideCite(); });
  window.addEventListener("scroll", hideCiteNow, true);
  window.addEventListener("resize", hideCiteNow);
}
function bindEditor() {
  $("#editorRows").addEventListener("input", e => {
    const f = e.target.dataset.edit; if (!f) return;
    const card = e.target.closest(".editor-card"); if (!card) return;
    const i = Number(card.dataset.i); if (editors[i]) editors[i][f] = e.target.value;
  });
  $("#editorRows").addEventListener("click", e => {
    const rm = e.target.closest("[data-editor-remove]"); if (rm) { const i = Number(rm.dataset.editorRemove); if (editors.length > 2) { editors.splice(i, 1); renderEditors(); } return; }
    const fetch = e.target.closest("[data-editor-fetch]"); if (fetch) handleEditorDoi(Number(fetch.dataset.editorFetch));
  });
  $("#editorRows").addEventListener("change", e => {
    const pdf = e.target.closest("[data-editor-pdf]"); if (pdf && pdf.files?.[0]) handleEditorPdf(Number(pdf.dataset.editorPdf), pdf.files[0]);
  });
  $("#btnAddPaper").addEventListener("click", () => { if (editors.length < 5) { editors.push(blankEditor()); renderEditors(); } });
  $("#btnEditorExample").addEventListener("click", () => {
    editors = EXAMPLE.papers.map(p => editorFromPaper({ ...p, sentences: p.sentences.map(s => ({ text: s[0], zh: s[1] || "" })) })); editorFullFocus = -1; renderEditors();
    setFormMsg($("#editorMsg"), "已填入示例摘要。生成后会按当前规则重新分析，不会沿用示例结论。");
  });
  $("#btnEditorBuild").addEventListener("click", buildFromEditors);
}
function bindSettings() {
  $("#btnKeyToggle").addEventListener("click", () => {
    const input = $("#apiKey"), show = input.type === "password";
    input.type = show ? "text" : "password"; $("#btnKeyToggle").textContent = show ? "隐藏" : "显示";
  });
  for (const id of ["apiKey", "apiBase", "apiModel"]) $(`#${id}`).addEventListener("change", () => saveSettingsFromForm(true));
  $("#btnAI").addEventListener("click", () => handleAI("analyze"));
  $("#btnAITranslate").addEventListener("click", () => handleAI("translate"));
  $("#btnClearKey").addEventListener("click", () => {
    SETTINGS.key = ""; saveSettings(); $("#apiKey").value = ""; setFormMsg($("#aiMsg"), "已清除这台设备上保存的 API Key。", "ok");
  });
  $("#autoTranslate").addEventListener("change", e => {
    autoTranslate = e.target.checked; store.set("pct-auto-v51", autoTranslate);
    if (autoTranslate) queueTranslations(S.papers);
    else for (const p of S.papers) {
      if (p._translating || p.translation?.status === "loading") {
        p._trRun = (p._trRun || 0) + 1; p._translating = false;
        p.translation = { status: p.sentences.every(s => s.zh) ? "done" : "idle", engine: p.translation?.engine || "auto" };
        updateTranslationStatusUI(p); updatePendingTranslations(p);
      }
    }
  });
}
function bindShareHistory() {
  $("#btnCopyShare").addEventListener("click", copyShareUrl);
  $("#historyBody").addEventListener("click", e => {
    const del = e.target.closest("[data-history-delete]");
    if (del) { const id = del.dataset.historyDelete; store.set(HISTORY_KEY, readHistory().filter(x => x.id !== id)); renderHistory(); return; }
    const load = e.target.closest("[data-history-load]"); if (load) loadHistoryEntry(load.dataset.historyLoad);
  });
}
function bindGlobal() {
  document.addEventListener("click", e => {
    const menu = $("#toolMenu"); if (menu?.open && !e.target.closest("#toolMenu")) menu.open = false;
    const close = e.target.closest("[data-close]");
    if (close) { const d = document.getElementById(close.dataset.close); if (d?.open) d.close(); return; }
    const openSet = e.target.closest("[data-open-settings]"); if (openSet) { openSettings(); return; }
    const openAdd = e.target.closest("[data-open-add]"); if (openAdd) openConclusionDialog();
  });
  document.addEventListener("keydown", e => {
    if (e.key === "Escape") { closeToolMenu(); hideCiteNow(); return; }
    if (e.key === "/" && !e.ctrlKey && !e.metaKey && !e.altKey) {
      const t = e.target;
      if (t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.tagName === "SELECT" || t.isContentEditable)) return;
      if (modalStack().length) return;
      e.preventDefault(); $("#searchInput").focus();
    }
  });
  window.addEventListener("hashchange", async () => {
    if (!location.hash.startsWith("#v=") || JOB.running) return;
    try {
      const state = hydrateState(await unpackShare(location.hash.slice(3)));
      if (!state) throw new UserError("对比数据不完整");
      S = state; S.mode = "custom"; renderAll(); saveHistory({ forceNew: true });
      queueFulltexts(S.papers); queueTranslations(S.papers); scrollToResults();
      toast("已从新的分享链接恢复对比。", "ok");
    } catch (err) { toast("分享链接无法恢复：" + err.message, "error"); }
  });
}
function bindEvidenceThread() {
  const kick = () => scheduleThreads();
  window.addEventListener("scroll", kick, { passive: true });
  window.addEventListener("resize", kick);
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", kick);
    window.visualViewport.addEventListener("scroll", kick);
  }
  if (window.ResizeObserver) {
    const ro = new ResizeObserver(kick);
    for (const sel of ["#papers", "#paperContext", "#papersSection", ".toolbar"]) { const el = $(sel); if (el) ro.observe(el); }
  }
  window.addEventListener("load", kick);
  if (document.fonts?.ready) document.fonts.ready.then(kick).catch(() => {});
  kick();
}
async function boot() {
  loadSettings(); loadTheme(); bindDialogs(); bindTabs(); bindIntake(); bindToolbar(); bindResultInteractions(); bindEditor(); bindSettings(); bindShareHistory(); bindGlobal(); bindEvidenceThread();
  await restoreInitial();
  updateLinkHint();
  if (!location.hash) setTimeout(() => { if (!JOB.running) updateLinkHint(); }, 0);
}
boot().catch(err => { console.error(err); toast("页面初始化失败：" + err.message, "error"); });
})();
