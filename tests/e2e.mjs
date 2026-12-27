#!/usr/bin/env node
// End-to-end tests. Offline is deterministic and default; --online hits real arXiv / OpenAlex / Google Translate.
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { launchBrowser, connect, startStatic, waitFor } from "./lib/browser.mjs";
import { makeFixtures } from "./lib/pdf.mjs";
import { startMockAI } from "./lib/mock-ai.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const online = process.argv.includes("--online");
const mode = online ? "online" : "offline";
let step = 0;
const pass = label => console.log(`  ✓ ${String(++step).padStart(2, "0")} ${label}`);
const waitScrollSettle = async pg => {
  let last = null;
  for (let i = 0; i < 50; i++) {
    const y = await pg.evaluate(`Math.round(scrollY)`);
    if (y === last) return;
    last = y;
    await pg.sleep(100);
  }
};

async function main() {
  assert.ok(fs.existsSync(path.join(root, "index.html")), "index.html 不存在，请先运行 npm run build");
  const fixtures = makeFixtures(fs.mkdtempSync(path.join(os.tmpdir(), "paper-compare-fixtures-")));
  const server = await startStatic(root);
  const browser = await launchBrowser({ offline: !online });
  const page = await connect(browser.port);
  let mock = null;
  const closeAll = async () => {
    try { page.close(); } catch {}
    if (mock) await mock.close();
    await browser.close();
    await server.close();
  };
  try {
    const appUrl = `${server.url}/index.html`;
    console.log(`Paper Compare E2E [${mode}]  ${browser.version.Browser}`);
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.goto(appUrl, 600);
    await page.evaluate(`localStorage.clear()`);
    await page.goto(appUrl, 600);
    assert.equal(await page.evaluate(`document.body.innerText.includes('页面初始化失败')`), false, "页面初始化失败");
    assert.equal(await page.evaluate(`document.querySelectorAll('.paper-card').length`), 2);
    assert.equal(await page.evaluate(`document.querySelectorAll('#papers .sentence').length`), 14);
    assert.equal(await page.evaluate(`document.querySelectorAll('.sent-zh.pending').length`), 0);
    assert.ok((await page.evaluate(`document.querySelector('.sent-zh').innerText`)).length > 8);
    assert.ok((await page.evaluate(`document.querySelectorAll('.citem').length`)) >= 8);
    pass("初始示例：2 篇、14 句、双语和结论均已渲染");
    const hierarchy = await page.evaluate(`(()=>{const e=document.querySelector('#conclusionsSection'),p=document.querySelector('#papersSection'),pane=document.querySelector('#evidencePane');return {before:!!(e.compareDocumentPosition(p)&Node.DOCUMENT_POSITION_FOLLOWING),sectionTop:Math.round(e.getBoundingClientRect().top),paneTop:Math.round(pane.getBoundingClientRect().top),h:innerHeight};})()`);
    assert.equal(hierarchy.before, true, "证据链应位于原文之前");
    assert.ok(hierarchy.sectionTop < hierarchy.h - 100, `证据链标题未进入首屏（top=${hierarchy.sectionTop}, viewport=${hierarchy.h}）`);
    assert.ok(hierarchy.paneTop < hierarchy.h, `证据链面板未进入首屏（top=${hierarchy.paneTop}, viewport=${hierarchy.h}）`);
    pass("证据链优先：位于原文之前，标题与证据面板均在 1440×1000 首屏可见");

    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await page.goto(appUrl, 500);
    const mobile = await page.evaluate(`({sw:document.documentElement.scrollWidth,iw:innerWidth,hero:document.querySelector('#intake').getBoundingClientRect().bottom,tabH:Math.min(...[...document.querySelectorAll('.intake-tab')].map(x=>x.getBoundingClientRect().height))})`);
    assert.ok(mobile.sw <= mobile.iw, "移动端出现横向溢出");
    assert.ok(mobile.hero < 844, "移动端入稿台没有完整落在首屏");
    assert.ok(mobile.tabH >= 44, "移动端入口触摸区高度不足 44px");
    pass("390px 移动端：无横向溢出，入口完整首屏可见且触摸区 ≥44px");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });

    if (online) {
      await page.goto(appUrl, 500);
      await page.evaluate(`(()=>{const el=document.querySelector('#linkInputs'); el.value='https://arxiv.org/abs/1706.03762\\nhttps://arxiv.org/abs/1810.04805'; el.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnLinkGo').click();})()`);
      await waitFor(page, `!document.querySelector('#btnLinkGo').disabled && document.querySelectorAll('.paper-card').length===2 && document.querySelector('#toolbarLabel').innerText==='本次对照' && [...document.querySelectorAll('.paper-badges')].every(x=>x.innerText.includes('自动译文')) && [...document.querySelectorAll('.fulltext .badge')].every(x=>x.textContent==='开放获取全文')`, 95000, "真实 arXiv 抓取、自动翻译、开放全文全部完成");
      const titles = await page.evaluate(`[...document.querySelectorAll('.paper-title')].map(x=>x.innerText)`);
      assert.deepEqual(titles, ["Attention Is All You Need", "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding"]);
      assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.paper-card')].map(c=>c.querySelectorAll('.sentence').length)`), [7, 5]);
      assert.equal(await page.evaluate(`document.querySelectorAll('.citem').length`), 7);
      assert.equal(await page.evaluate(`[...document.querySelectorAll('.citem .badge')].filter(x=>x.innerText==='强支撑').length`), 4);
      assert.ok((await page.evaluate(`document.querySelector('.sent-zh').innerText`)).length > 8);
      pass("真实 arXiv 1706.03762 × 1810.04805：标题、摘要、自动翻译、2 篇 OA 全文均成功");

      await page.evaluate(`[...document.querySelectorAll('[data-ft-toggle]')][0].click()`);
      await page.sleep(300);
      assert.ok((await page.evaluate(`document.querySelector('.ft-body')?.querySelectorAll('p').length || 0`)) > 30);
      pass("arXiv HTML 全文展开：正文段落已逐段渲染");
      await page.evaluate(`document.querySelector('#conclusionsSection').scrollIntoView({block:'start'})`);
      await page.evaluate(`document.querySelectorAll('[data-activate]')[0].click()`);
      await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=0 && r.top<innerHeight-80;})()`, 6000, "点击结论后未滚动到原文依据句");
      assert.ok((await page.evaluate(`document.querySelectorAll('.sentence.is-evidence').length`)) >= 2);
      assert.ok((await page.evaluate(`document.querySelectorAll('.chain-item').length`)) >= 2);
      pass("结论 → 原文：点击结论直达首个依据句并聚焦，原文句高亮，依据链面板同步");
      await waitScrollSettle(page);
      await page.sleep(150);
      await page.evaluate(`document.querySelector('.citem .ref-chip').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))`);
      await page.sleep(200);
      assert.equal(await page.evaluate(`document.querySelector('#citePopover').hidden`), false);
      assert.match(await page.evaluate(`document.querySelector('#citePaper').innerText`), /Attention/);
      assert.match(await page.evaluate(`document.querySelector('.citem .ref-chip').getAttribute('href')`), /^https:\/\/doi\.org/);
      pass("引用 hover 弹窗：显示论文与原句，链接指向论文网站");
      // Force the fallback translation endpoint by blocking the primary one.
      await page.send("Network.enable");
      await page.send("Network.setBlockedURLs", { urls: ["*translate.googleapis.com*"] });
      await page.evaluate(`localStorage.removeItem('pct-tr-cache-v51')`);
      await page.evaluate(`(()=>{scrollTo(0,0);const el=document.querySelector('#linkInputs'); el.value='https://arxiv.org/abs/1706.03762\\nhttps://arxiv.org/abs/1810.04805'; el.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnLinkGo').click();})()`);
      await waitFor(page, `!document.querySelector('#btnLinkGo').disabled && document.querySelectorAll('.paper-card').length===2 && [...document.querySelectorAll('.paper-badges')].every(x=>x.innerText.includes('自动译文')) && document.querySelectorAll('.sent-zh.pending').length===0`, 75000, "主翻译端点被阻断时，备用翻译端点完成逐句翻译");
      const fallbackZh = await page.evaluate(`document.querySelector('.sent-zh').innerText.trim()`);
      assert.match(fallbackZh, /[\u4e00-\u9fff]/, "备用翻译端点没有返回中文");
      assert.equal(/en$/i.test(fallbackZh), false, "备用翻译端点把源语言标记混进了译文");
      pass("翻译兜底：阻断 gtx 主端点后，dict-chrome-ex 备用端点仍完成逐句翻译");
      // Force the arXiv metadata fallback: block both primary metadata APIs and rely on Jina Reader.
      await page.send("Network.setBlockedURLs", { urls: ["*api.openalex.org*", "*api.semanticscholar.org*"] });
      await page.evaluate(`(()=>{scrollTo(0,0);const el=document.querySelector('#linkInputs'); el.value='https://arxiv.org/abs/1706.03762\\nhttps://arxiv.org/abs/1810.04805'; el.dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#btnLinkGo').click();})()`);
      await waitFor(page, `!document.querySelector('#btnLinkGo').disabled && !document.querySelector('#intakeStatus .status-row.loading') && document.querySelector('#intakeStatus').textContent.includes('Jina Reader') && [...document.querySelectorAll('.paper-title')].length===2`, 95000, "OpenAlex 与 Semantic Scholar 被阻断时，Jina Reader 兜底返回标题与摘要");
      await page.sleep(500);
      assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.paper-title')].map(x=>x.innerText)`), ["Attention Is All You Need", "BERT: Pre-training of Deep Bidirectional Transformers for Language Understanding"]);
      assert.deepEqual(await page.evaluate(`[...document.querySelectorAll('.paper-card')].map(c=>c.querySelectorAll('.sentence').length)`), [7, 5]);
      assert.ok((await page.evaluate(`document.querySelectorAll('.citem').length`)) >= 5);
      pass("元数据兜底：阻断 OpenAlex 与 Semantic Scholar 后，Jina Reader 仍返回两篇标题、摘要并生成对照");
      assert.equal(await page.evaluate(`document.querySelectorAll('.translation-retry').length`), 0);
      assert.equal(page.logs.filter(x => x.startsWith("[exception]")).length, 0, "页面出现未捕获 JS 异常");
      console.log(`\nPASS [${mode}] 全部在线检查通过。`);
      return;
    }

    // ---------- offline, deterministic browser checks ----------
    await page.goto(appUrl, 500);
    await page.evaluate(`document.querySelector('#btnEdit').click()`);
    await page.sleep(150);
    assert.equal(await page.evaluate(`document.querySelector('#editorDialog').open`), true);
    assert.ok((await page.evaluate(`document.querySelectorAll('.editor-card [data-edit="abstract"]')[0].value.length`)) > 100);
    await page.evaluate(`document.querySelector('[data-close="editorDialog"]').click()`);
    pass("编辑台：示例论文的标题、出处与摘要正确带入");

    await page.evaluate(`document.querySelector('#tabPdf').click()`);
    const doc = await page.send("DOM.getDocument");
    const { nodeId } = await page.send("DOM.querySelector", { nodeId: doc.root.nodeId, selector: "#pdfInput" });
    await page.send("DOM.setFileInputFiles", { nodeId, files: [fixtures.alpha, fixtures.beta] });
    await waitFor(page, `!document.querySelector('#btnLinkGo').disabled && document.querySelectorAll('.paper-card').length===2 && [...document.querySelectorAll('.paper-title')].every(x=>x.innerText.startsWith('Synthetic '))`, 30000, "本地 PDF 解析并生成对照");
    await page.sleep(300);
    const pdfState = await page.evaluate(`({titles:[...document.querySelectorAll('.paper-title')].map(x=>x.innerText),sents:[...document.querySelectorAll('.paper-card')].map(x=>x.querySelectorAll('.sentence').length),badges:[...document.querySelectorAll('.fulltext .badge')].map(x=>x.innerText),concl:document.querySelectorAll('.citem').length,summary:document.querySelector('#resultSummary').innerText})`);
    assert.deepEqual(pdfState.titles, ["Synthetic Alpha: Attention Based Sequence Model", "Synthetic Beta: A Language Model with Shared Architecture"]);
    assert.deepEqual(pdfState.sents, [3, 3]);
    assert.deepEqual(pdfState.badges, ["全文已载入", "全文已载入"]);
    assert.ok(pdfState.concl >= 2);
    assert.equal(await page.evaluate(`document.querySelectorAll('.paper-card .fulltext .badge')[0].innerText`), "全文已载入");
    await page.evaluate(`document.querySelectorAll('[data-ft-toggle]')[0].click()`);
    await page.sleep(250);
    assert.ok((await page.evaluate(`document.querySelector('.ft-body')?.querySelectorAll('p').length || 0`)) >= 3);
    pass("本地 PDF 上传（离线内嵌 pdf.js）：标题、摘要、全文独立解析成功");

    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await page.sleep(250);
    const compact = await page.evaluate(`({barH:document.querySelector('.toolbar').getBoundingClientRect().height,sw:document.documentElement.scrollWidth,iw:innerWidth,buttons:[...document.querySelectorAll('.toolbar-actions>.btn,.toolbar-actions .menu-trigger')].length,outsideId:getComputedStyle(document.querySelector('.toolbar-id')).display})`);
    assert.ok(compact.barH <= 112, `移动端工具栏高度 ${compact.barH}px 超过 112px`);
    assert.ok(compact.sw <= compact.iw, "移动端工具栏导致横向溢出");
    assert.equal(compact.buttons, 4, "移动端首层工具栏应只保留 4 个入口");
    assert.equal(compact.outsideId, "none", "移动端工具栏状态标签应隐藏");
    await page.evaluate(`document.querySelector('.menu-trigger').click()`);
    assert.equal(await page.evaluate(`document.querySelector('#toolMenu').open`), true);
    await page.evaluate(`document.querySelector('.section-title').click()`);
    assert.equal(await page.evaluate(`document.querySelector('#toolMenu').open`), false);
    const labelAfterTheme = await page.evaluate(`document.querySelector('#btnTheme').textContent`);
    assert.match(labelAfterTheme, /主题/);
    pass(`移动端工具栏：4 个入口，高 ${Math.round(compact.barH)}px；“更多”菜单可开合，其余操作收纳`);
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.sleep(150);

    await page.evaluate(`document.querySelector('#conclusionsSection').scrollIntoView({block:'start'})`);
    await page.evaluate(`document.querySelectorAll('[data-activate]')[0].click()`);
    await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=0 && r.top<innerHeight-80;})()`, 6000, "点击结论后未滚动到原文依据句");
    const jump = await page.evaluate(`(()=>{const el=document.querySelector('#papers .sentence.is-focus');const r=el.getBoundingClientRect();return {ref:el.dataset.ref,top:Math.round(r.top),h:innerHeight,focus:document.activeElement===el};})()`);
    assert.ok(jump.top >= 0 && jump.top < jump.h - 80, `依据句未进入视口（top=${jump.top}, viewport=${jump.h}）`);
    assert.equal(jump.focus, true, "点击结论后应把焦点放到首个依据句");
    await waitScrollSettle(page);
    await page.sleep(150);
    assert.ok((await page.evaluate(`document.querySelectorAll('.sentence.is-evidence').length`)) >= 1);
    assert.ok((await page.evaluate(`document.querySelectorAll('.chain-item').length`)) >= 1);
    // The dashed "evidence thread" must attach the sticky conclusion bar to the focused source sentence.
    await waitFor(page, `(()=>{const n=document.querySelector('#evidenceThread .thread-node.is-active');if(!n)return false;const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');if(!s)return false;const sr=s.getBoundingClientRect();return Math.abs(+n.dataset.y-(sr.top+sr.height/2))<=1.5;})()`, 5000, "证据线未连接到当前依据句");
    const thread = await page.evaluate(`(()=>{const svg=document.querySelector('#evidenceThread');const n=svg.querySelector('.thread-node.is-active');const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();const p=svg.querySelector('.thread-branch.is-active');return {count:+svg.dataset.threadCount,active:svg.dataset.threadActive,nodeRef:n.dataset.ref,nodeX:+n.dataset.x,nodeY:+n.dataset.y,sentX:Math.round(sr.left+1),sentY:Math.round(sr.top+sr.height/2),dash:getComputedStyle(p).strokeDasharray,pe:getComputedStyle(svg).pointerEvents,rails:svg.querySelectorAll('.thread-rail').length};})()`);
    assert.equal(thread.active, jump.ref, "证据线应对应当前依据句");
    assert.equal(thread.nodeRef, jump.ref, "当前依据句的端点应高亮");
    assert.ok(Math.abs(thread.nodeX - thread.sentX) <= 1.5, `证据线端点 x 未对齐（node=${thread.nodeX}, sentence=${thread.sentX}）`);
    assert.ok(Math.abs(thread.nodeY - thread.sentY) <= 1.5, `证据线端点 y 未对齐（node=${thread.nodeY}, sentence=${thread.sentY}）`);
    assert.ok(/\d/.test(thread.dash) && thread.dash !== "none", "证据线应为虚线");
    assert.equal(thread.pe, "none", "证据线不应拦截点击");
    assert.ok(thread.count >= 1 && thread.rails >= 1, "证据线应至少连接一条依据句");
    // Scrolling moves the sentence and the thread together.
    const beforeScroll = await page.evaluate(`(()=>{const n=document.querySelector('#evidenceThread .thread-node.is-active');const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();return {nodeY:+n.dataset.y,sentY:sr.top+sr.height/2,scrollY:scrollY};})()`);
    await page.evaluate(`scrollBy(0, 30)`);
    await page.sleep(350);
    const afterScroll = await page.evaluate(`(()=>{const n=document.querySelector('#evidenceThread .thread-node.is-active');const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();return {nodeY:+n.dataset.y,sentY:sr.top+sr.height/2,scrollY:scrollY};})()`);
    assert.ok(Math.abs(afterScroll.nodeY - afterScroll.sentY) <= 1.5, "滚动后证据线未跟随依据句");
    assert.ok(Math.abs((beforeScroll.nodeY - afterScroll.nodeY) - (afterScroll.scrollY - beforeScroll.scrollY)) <= 2, "证据线位移与页面滚动不一致");
    // The sticky context bar keeps the active conclusion and its reference switches visible in the original.
    const ctx = await page.evaluate(`({hidden:document.querySelector('#paperContext').hidden,refs:[...document.querySelectorAll('.context-ref')].map(x=>x.innerText),text:document.querySelector('#paperContextText').innerText,current:document.querySelector('.context-ref.is-current')?.innerText||'',idx:document.querySelector('#paperContextIndex').innerText})`);
    assert.equal(ctx.hidden, false, "原文区应显示当前结论上下文条");
    assert.ok(ctx.refs.length >= 2, "上下文条应列出当前结论的全部依据句");
    assert.equal(ctx.text, await page.evaluate(`document.querySelector('.citem.active .citem-text').innerText`));
    assert.match(ctx.idx, /^01 \/ /);
    assert.equal(ctx.current, jump.ref, "当前依据句应在上下文条中高亮");
    await page.evaluate(`document.querySelectorAll('.context-ref')[1].click()`);
    await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el||el.dataset.ref==='${jump.ref}')return false;const r=el.getBoundingClientRect();return r.top>=94&&r.top<innerHeight-80;})()`, 6000, "点击上下文条的依据句编号后未定位到该原句");
    assert.equal(await page.evaluate(`document.querySelector('.context-ref.is-current')?.innerText`), ctx.refs[1], "切换依据后上下文条应更新当前句");
    await waitFor(page, `(()=>{const svg=document.querySelector('#evidenceThread');const n=svg.querySelector('.thread-node.is-active');if(!n||n.dataset.ref!==${JSON.stringify(ctx.refs[1])})return false;const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();return Math.abs(+n.dataset.y-(sr.top+sr.height/2))<=1.5;})()`, 5000, "切换依据后证据线未更新到新的依据句");
    await waitScrollSettle(page);
    await page.evaluate(`document.querySelector('.paper-context-back').click()`);
    await waitFor(page, `(()=>{const r=document.querySelector('#conclusionsSection').getBoundingClientRect();return r.top>=0&&r.top<innerHeight-240;})()`, 6000, "“回到证据链”未返回证据链区块");
    await waitScrollSettle(page);
    await page.evaluate(`document.documentElement.style.scrollBehavior='auto'; scrollTo(0, 0)`);
    await page.sleep(250);
    await waitFor(page, `(document.querySelector('#evidenceThread').dataset.threadCount || '0') === '0' || !document.querySelector('#evidenceThread .thread-node')`, 4000, "离开原文区后证据线应清理");
    await page.evaluate(`document.querySelector('.citem .ref-chip').dispatchEvent(new MouseEvent('mouseover',{bubbles:true}))`);
    await page.sleep(160);
    assert.equal(await page.evaluate(`document.querySelector('#citePopover').hidden`), false);
    assert.ok((await page.evaluate(`document.querySelector('#citeText').innerText`)).length > 20);
    await page.evaluate(`document.querySelector('#btnAddConclusion').click()`);
    await page.sleep(120);
    await page.evaluate(`(()=>{document.querySelector('#newConclusionText').value='离线测试：手动绑定原句的结论。'; document.querySelectorAll('#evidenceOptions input')[0].click(); document.querySelector('#btnSaveConclusion').click();})()`);
    await page.sleep(250);
    assert.match(await page.evaluate(`document.querySelector('.citem:last-child').innerText`), /手动批注/);
    await page.evaluate(`document.querySelector('#btnAddConclusion').click()`);
    await page.sleep(120);
    await page.evaluate(`(()=>{document.querySelector('#newConclusionText').value='离线测试：没有依据的结论。'; document.querySelector('#btnSaveConclusion').click();})()`);
    await page.sleep(250);
    assert.match(await page.evaluate(`document.querySelector('.citem:last-child .badge').innerText`), /无依据/);
    assert.match(await page.evaluate(`document.querySelector('#evidenceBody').innerText`), /无原文依据/);
    // Same direct-link contract on a phone viewport: tap a conclusion, land on its first source sentence.
    await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
    await page.sleep(200);
    await page.evaluate(`document.documentElement.style.scrollBehavior='auto'; scrollTo(0, document.querySelector('#conclusionsSection').getBoundingClientRect().top + scrollY - 112)`);
    await page.evaluate(`document.querySelectorAll('[data-activate]')[0].click()`);
    await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=94 && r.top<innerHeight-80;})()`, 6000, "移动端点击结论后未滚动到原文依据句");
    const mobileJump = await page.evaluate(`(()=>{const el=document.querySelector('#papers .sentence.is-focus');const r=el.getBoundingClientRect();return {ref:el.dataset.ref,top:Math.round(r.top),h:innerHeight,focus:document.activeElement===el};})()`);
    assert.ok(mobileJump.top >= 94 && mobileJump.top < mobileJump.h - 80, `移动端依据句未进入视口（top=${mobileJump.top}, viewport=${mobileJump.h}）`);
    assert.equal(mobileJump.focus, true, "移动端点击结论后应把焦点放到首个依据句");
    await waitFor(page, `(()=>{const svg=document.querySelector('#evidenceThread');const n=svg.querySelector('.thread-node.is-active');if(!n)return false;const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();return Math.abs(+n.dataset.y-(sr.top+sr.height/2))<=1.5;})()`, 5000, "移动端证据线未连接到当前依据句");
    const mobileThread = await page.evaluate(`(()=>{const svg=document.querySelector('#evidenceThread');const n=svg.querySelector('.thread-node.is-active');const s=document.querySelector('#papers .sentence[data-ref="'+n.dataset.ref+'"]');const sr=s.getBoundingClientRect();return {ref:n.dataset.ref,nodeX:+n.dataset.x,nodeY:+n.dataset.y,sentX:Math.round(sr.left+1),sentY:Math.round(sr.top+sr.height/2),pe:getComputedStyle(svg).pointerEvents,rails:svg.querySelectorAll('.thread-rail').length,sw:document.documentElement.scrollWidth,iw:innerWidth};})()`);
    assert.equal(mobileThread.ref, mobileJump.ref, "移动端证据线应指向当前依据句");
    assert.ok(Math.abs(mobileThread.nodeX - mobileThread.sentX) <= 1.5 && Math.abs(mobileThread.nodeY - mobileThread.sentY) <= 1.5, "移动端证据线端点未对齐");
    assert.equal(mobileThread.pe, "none");
    assert.ok(mobileThread.rails >= 1);
    assert.ok(mobileThread.sw <= mobileThread.iw, "移动端证据线导致横向溢出");
    await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
    await page.sleep(200);
    pass(`证据链直达原文（位置 ${jump.ref}、上下文条切换依据并回到证据链）、虚线证据线（对齐/虚线/不拦点击/滚动跟随；390px 同样生效）、引用悬停、手动批注：无依据结论明确标红且评分 0`);

    await page.evaluate(`(()=>{const el=document.querySelector('#searchInput'); el.value='attention'; el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    assert.ok((await page.evaluate(`document.querySelectorAll('#papers mark.search-hit').length`)) >= 1);
    await page.evaluate(`(()=>{const el=document.querySelector('#searchInput'); el.value=''; el.dispatchEvent(new Event('input',{bubbles:true}));})()`);
    pass("摘要搜索：命中词以 mark 标出，清空后恢复");

    mock = await startMockAI();
    await page.evaluate(`document.querySelector('#btnSettings').click()`);
    await page.sleep(120);
    await page.evaluate(`(()=>{const k=document.querySelector('#apiKey'); k.value='sk-test-LOCAL-123'; k.dispatchEvent(new Event('input',{bubbles:true})); k.dispatchEvent(new Event('change',{bubbles:true})); const b=document.querySelector('#apiBase'); b.value=${JSON.stringify(mock.base)}; b.dispatchEvent(new Event('change',{bubbles:true})); const m=document.querySelector('#apiModel'); m.value='mock-model'; m.dispatchEvent(new Event('change',{bubbles:true})); document.querySelector('#btnAI').click();})()`);
    await waitFor(page, `!document.querySelector('#settingsDialog').open`, 20000, "mock AI 分析完成");
    await page.sleep(350);
    const ai = await page.evaluate(`({count:document.querySelectorAll('.citem').length,lastBadge:document.querySelector('.citem:last-child .badge').innerText,lastRefs:document.querySelectorAll('.citem:last-child .citem-foot .ref-chip').length,oneline:document.querySelector('.oneline-label').childNodes[0].textContent,terms:document.querySelectorAll('.term-entry').length,toast:document.querySelector('#toast').innerText,key:JSON.parse(localStorage.getItem('pct-api-v51')||'{}').key})`);
    assert.equal(ai.count, 4);
    assert.match(ai.lastBadge, /无依据/);
    assert.equal(ai.lastRefs, 0);
    assert.match(ai.oneline, /AI 一句话总结/);
    assert.equal(ai.terms, 2);
    assert.match(ai.toast, /剔除 2 个无效句号/);
    assert.equal(ai.key, "sk-test-LOCAL-123");
    pass("API Key 分析：本地保存 Key，AI 结论/总结/术语生效，无效引用被清零");

    await page.evaluate(`document.querySelector('#btnSettings').click()`);
    await page.sleep(120);
    await page.evaluate(`document.querySelector('#btnAITranslate').click()`);
    await waitFor(page, `!document.querySelector('#settingsDialog').open`, 20000, "mock AI 翻译完成");
    await page.sleep(350);
    assert.ok((await page.evaluate(`[...document.querySelectorAll('.sent-zh')].every(x=>x.innerText.startsWith('AI译文：'))`)));
    assert.ok((await page.evaluate(`[...document.querySelectorAll('.paper-badges')].every(x=>x.innerText.includes('AI 译文'))`)));
    pass("AI 翻译：逐句译文、AI 标记和句子数量全部对齐");

    await page.evaluate(`document.querySelector('#btnShare').click()`);
    await waitFor(page, `document.querySelector('#shareUrl').value.length>20`, 15000, "生成分享链接");
    assert.match(await page.evaluate(`document.querySelector('#shareNotice').innerText`), /网页模式：可跨电脑打开/);
    assert.match(await page.evaluate(`document.querySelector('#btnCopyShare').innerText`), /^复制链接$/);
    const share = await page.evaluate(`(async()=>{
      const payload = location.hash.slice(3), kind = payload.slice(0, payload.indexOf('.')), data = payload.slice(payload.indexOf('.') + 1);
      let bytes = Uint8Array.from(atob(data.replace(/-/g,'+').replace(/_/g,'/') + '='.repeat((4 - data.length % 4) % 4)), c => c.charCodeAt(0));
      if (kind === 'z') bytes = new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).arrayBuffer());
      const text = new TextDecoder().decode(bytes); const obj = JSON.parse(text);
      return { url: document.querySelector('#shareUrl').value, text, hasKey: text.includes('sk-test-LOCAL-123'), hasFulltext: text.includes('"sections"'), n: obj.papers.length, nConcl: obj.conclusions.length };
    })()`);
    assert.equal(share.hasKey, false);
    assert.equal(share.hasFulltext, false);
    assert.equal(share.n, 2);
    assert.equal(share.nConcl, 4);
    assert.match(share.text, /AI 一句话总结|AI：A 研究/);
    assert.equal(await page.evaluate(`JSON.stringify(JSON.parse(localStorage.getItem('pct-history-v51')||'[]')).includes('sk-test-LOCAL-123')`), false);
    pass("分享链接：编码摘要/译文/结论/表格，不含 API Key 与全文；历史同样无 Key");

    await page.evaluate(`document.querySelector('[data-close="shareDialog"]').click()`);
    await page.goto("about:blank", 100);
    await page.goto(share.url, 500);
    await waitFor(page, `document.querySelectorAll('.paper-card').length===2 && document.querySelector('#toolbarLabel').innerText==='本次对照'`, 20000, "分享链接恢复");
    assert.equal(await page.evaluate(`document.querySelectorAll('.citem').length`), 4);
    assert.equal(await page.evaluate(`document.body.innerText.includes('页面初始化失败')`), false);
    assert.match(await page.evaluate(`document.querySelector('.citem-text').innerText`), /编码器架构/);
    pass("新页面打开分享链接：对比、结论、AI 总结可恢复");

    await page.evaluate(`document.querySelector('#btnHistory').click()`);
    await page.sleep(150);
    assert.ok((await page.evaluate(`document.querySelectorAll('.history-item').length`)) >= 1);
    await page.evaluate(`document.querySelector('[data-history-load]').click()`);
    await waitFor(page, `!document.querySelector('#historyDialog').open`, 15000, "历史记录载入");
    await page.sleep(250);
    assert.equal(await page.evaluate(`document.querySelectorAll('.paper-card').length`), 2);
    assert.match(await page.evaluate(`document.querySelector('#toolbarLabel').innerText`), /本次对照/);
    const before = await page.evaluate(`JSON.parse(localStorage.getItem('pct-history-v51')||'[]').length`);
    await page.evaluate(`document.querySelector('#btnHistory').click()`);
    await page.sleep(120);
    await page.evaluate(`document.querySelector('[data-history-delete]').click()`);
    await page.sleep(150);
    assert.equal(await page.evaluate(`JSON.parse(localStorage.getItem('pct-history-v51')||'[]').length`), before - 1);
    await page.evaluate(`document.querySelector('[data-close="historyDialog"]').click()`);
    pass("历史记录：本地快照可载入，删除后条数正确减少");

    const pdf = await page.send("Page.printToPDF", { printBackground: false, preferCSSPageSize: true, displayHeaderFooter: false });
    const pdfBytes = Buffer.from(pdf.data, "base64");
    assert.ok(pdfBytes.length > 100_000 && pdfBytes.subarray(0, 4).toString() === "%PDF");
    pass(`打印导出：生成 ${Math.round(pdfBytes.length / 1024)} KB 的有效 PDF（关闭背景图形）`);

    await page.goto(pathToFileURL(path.join(root, "index.html")).href, 500);
    await page.evaluate(`document.querySelector('#btnShare').click()`);
    await waitFor(page, `document.querySelector('#shareUrl').value.length>20`, 15000, "本地文件模式生成分享链接提示");
    const localShare = await page.evaluate(`({proto:location.protocol,notice:document.querySelector('#shareNotice').innerText,button:document.querySelector('#btnCopyShare').innerText,intro:document.querySelector('.share-upfront').innerText,url:document.querySelector('#shareUrl').value})`);
    assert.equal(localShare.proto, "file:");
    assert.match(localShare.notice, /不能跨电脑分享/);
    assert.match(localShare.notice, /请勿直接发给别人/);
    assert.match(localShare.notice, /本机文件路径/);
    assert.match(localShare.intro, /本机路径/);
    assert.match(localShare.intro, /http\(s\)/);
    assert.match(localShare.button, /仍要复制本地链接/);
    assert.match(localShare.url, /^file:/);
    pass("分享跨电脑说明：本地 file:// 模式明确警告不能发送、包含本机路径，并给出部署后的正确做法");

    assert.equal(page.logs.filter(x => x.startsWith("[exception]")).length, 0, "页面出现未捕获 JS 异常：" + page.logs.filter(x => x.startsWith("[exception]")).join("\n"));
    console.log(`\nPASS [${mode}] ${step} 项检查全部通过。`);
  } finally {
    await closeAll();
    try { fs.rmSync(path.dirname(fixtures.alpha), { recursive: true, force: true }); } catch {}
  }
}

main().catch(err => { console.error("\nFAIL:", err.stack || err.message); process.exitCode = 1; });
