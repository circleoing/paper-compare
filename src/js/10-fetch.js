/* ───────────────────────── 2. intake: identifiers, APIs, pages, full text, PDF ───────────────────────── */
class UserError extends Error {}
const API_TIMEOUT = 13000;
const PROXIES = [
  { name: "AllOrigins", url: u => "https://api.allorigins.win/raw?url=" + encodeURIComponent(u) },
  { name: "CodeTabs", url: u => "https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(u) }
];
function httpError(status) {
  if (status === 404) return `未收录（HTTP 404）`;
  if (status === 429) return `触发限流（HTTP 429）`;
  if (status === 401 || status === 403) return `拒绝访问（HTTP ${status}）`;
  if (status >= 500) return `服务暂时不可用（HTTP ${status}）`;
  return `接口返回 HTTP ${status}`;
}
async function fetchWithTimeout(url, options = {}, timeout = API_TIMEOUT) {
  const ctl = new AbortController();
  const timer = setTimeout(() => ctl.abort(), timeout);
  try {
    return await fetch(url, { ...options, signal: ctl.signal });
  } catch (err) {
    if (err && err.name === "AbortError") throw new UserError(`请求超时（${Math.round(timeout / 1000)} 秒）`);
    throw new UserError("网络不可达或被浏览器拦截（CORS / 离线）");
  } finally { clearTimeout(timer); }
}
async function fetchResilient(url, options = {}, timeout = API_TIMEOUT, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    let retry = false;
    try {
      const res = await fetchWithTimeout(url, options, timeout);
      if (res.ok) return res;
      lastErr = new UserError(httpError(res.status));
      retry = [429, 500, 502, 503, 504].includes(res.status) && i < attempts - 1;
      if (!retry) throw lastErr;
    } catch (err) {
      lastErr = err;
      const transient = err instanceof UserError && /请求超时|网络不可达/.test(err.message);
      if (!transient || i === attempts - 1) throw err;
      retry = true;
    }
    if (retry) await sleep(550 * (i + 1));
  }
  throw lastErr;
}
async function fetchJson(url, timeout = API_TIMEOUT) {
  const res = await fetchResilient(url, { headers: { Accept: "application/json" }, cache: "no-store" }, timeout);
  if (!res.ok) throw new UserError(httpError(res.status));
  try { return await res.json(); } catch { throw new UserError("返回内容不是有效 JSON"); }
}
async function fetchText(url, timeout = 16000, options = {}) {
  const res = await fetchResilient(url, { cache: "no-store", redirect: "follow", ...options }, timeout);
  if (!res.ok) throw new UserError(httpError(res.status));
  return await res.text();
}

/* Links → DOI / arXiv / PubMed / PMC / S2 / OpenAlex / generic publisher page. */
function cleanDoi(raw) {
  let d = String(raw || "").trim().replace(/^doi:\s*/i, "");
  try { d = decodeURIComponent(d); } catch {}
  const m = d.match(/10\.\d{4,9}\/[^\s"'<>?#]+/i);
  if (!m) return "";
  d = m[0].replace(/[.,;:\]}]+$/g, "");
  while (d.endsWith(")") && (d.match(/\(/g) || []).length < (d.match(/\)/g) || []).length) d = d.slice(0, -1).replace(/[.,;:\]}]+$/g, "");
  return d;
}
function extractDoi(text) {
  const m = String(text || "").match(/10\.\d{4,9}\/[^\s"'<>]+/i);
  return m ? cleanDoi(m[0]) : "";
}
function parseInput(raw) {
  let s = String(raw || "").trim();
  if (!s) return { type: "invalid", reason: "空行" };
  let m;
  s = s.replace(/^doi:\s*/i, "https://doi.org/");
  if ((m = s.match(/arxiv\.org\/(?:abs|pdf|html|format)\/([a-z\-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?/i)) || (m = s.match(/^arxiv:\s*([a-z\-]+(?:\.[A-Z]{2})?\/\d{7}|\d{4}\.\d{4,5})(?:v\d+)?/i)))
    return { type: "arxiv", id: m[1].replace(/^arxiv:\s*/i, "") };
  if ((m = s.match(/(?:pubmed\.ncbi\.nlm\.nih\.gov\/|^pmid:\s*)(\d+)/i))) return { type: "pmid", id: m[1] };
  if ((m = s.match(/pmc\.ncbi\.nlm\.nih\.gov\/(?:articles\/)?(PMC\d{5,})/i)) || /^pmcid:\s*PMC\d/i.test(s)) {
    const id = (s.match(/PMC\d{5,}/i) || [""])[0].toUpperCase(); if (id) return { type: "pmc", id };
  }
  if ((m = s.match(/semanticscholar\.org\/paper\/(?:[^/]+\/)?([0-9a-f]{40})/i))) return { type: "s2", id: m[1], url: s };
  if ((m = s.match(/openalex\.org\/(W\d+)/i))) return { type: "openalex", id: m[1].toUpperCase() };
  const direct = cleanDoi(s);
  if (/^10\.\d{4,9}\//i.test(s.trim()) && direct) return { type: "doi", id: direct };
  if (/^https?:\/\//i.test(s)) {
    if (direct) return { type: "doi", id: direct };
    if ((m = s.match(/nature\.com\/articles\/([a-z0-9.-]+)/i))) return { type: "doi", id: "10.1038/" + m[1] };
    if ((m = s.match(/aclanthology\.org\/([A-Z]\d{2}-\d{4})\/?/i))) return { type: "doi", id: "10.18653/v1/" + m[1] };
    if (/cnki\.net|wanfangdata|vip\.com/i.test(s)) return { type: "unsupported", reason: "知网 / 万方 / 维普页面没有可直接查询的公开标识，且通常反爬。请复制页面上的 DOI 粘贴，或使用「手动粘贴」/ 上传 PDF。" };
    return { type: "url", url: s };
  }
  return { type: "invalid", reason: "未识别到 DOI / arXiv / PMID / 出版社链接" };
}
const typeLabel = t => ({ doi: "DOI", arxiv: "arXiv", pmid: "PubMed", pmc: "PMC", s2: "Semantic Scholar", openalex: "OpenAlex", url: "页面链接" }[t] || "未识别");
function identifierLabel(raw) {
  const p = parseInput(raw);
  if (p.type === "arxiv") return "arXiv:" + p.id;
  if (p.type === "doi") return "DOI:" + p.id;
  if (p.type === "pmid") return "PMID:" + p.id;
  if (p.type === "pmc") return p.id;
  if (p.type === "url") return sourceHost(p.url) || "链接";
  return p.type === "unsupported" ? "不支持" : "未识别";
}
function emptyRecord() { return { title: "", abstract: "", authors: "", venue: "", year: "", doi: "", arxivId: "", pmid: "", pmcid: "", pdfUrls: [], landingUrls: [], url: "", oa: false }; }
function absRecord() { return { name: "", data: emptyRecord(), titleRank: 9, metaRank: 9, abstractRank: 9 }; }
function cleanUrlList(a) { return unique(a.filter(validUrl)); }
function epmcRecord(x) {
  const r = emptyRecord();
  r.title = cleanTitle(x.title); r.abstract = cleanAbstract(x.abstractText); r.authors = String(x.authorString || "").trim();
  r.venue = cleanTitle(x.journalInfo?.journal?.title || x.journalTitle || x.bookOrReportDetails?.publisher || "").replace(/\.$/, "");
  r.year = x.pubYear ? String(x.pubYear) : ""; r.doi = cleanDoi(x.doi || ""); r.pmid = x.pmid ? String(x.pmid) : ""; r.pmcid = x.pmcid ? String(x.pmcid).toUpperCase() : "";
  r.url = r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : (r.pmcid ? `https://pmc.ncbi.nlm.nih.gov/articles/${r.pmcid}/` : "");
  r.oa = r.pmcid || x.isOpenAccess === "Y";
  if (r.pmcid) r.landingUrls.push(`https://europepmc.org/articles/${r.pmcid}`);
  return r;
}
function openAlexRecord(x) {
  const r = emptyRecord();
  r.title = cleanTitle(x.title || x.display_name); r.abstract = cleanAbstract(invertedAbstract(x.abstract_inverted_index));
  r.authors = (x.authorships || []).map(a => a.author?.display_name).filter(Boolean).slice(0, 8).join(", ");
  r.venue = cleanTitle(x.primary_location?.source?.display_name || x.host_venue?.display_name || "");
  r.year = x.publication_year ? String(x.publication_year) : "";
  r.doi = cleanDoi(x.doi || ""); r.pmid = String(x.ids?.pmid || "").match(/(\d+)\/?$/)?.[1] || ""; r.pmcid = String(x.ids?.pmcid || "").match(/(PMC\d+)/i)?.[1]?.toUpperCase() || "";
  const locs = [x.best_oa_location, x.primary_location, ...(x.locations || [])].filter(Boolean);
  r.pdfUrls = cleanUrlList(locs.map(l => l.pdf_url));
  r.landingUrls = cleanUrlList(locs.map(l => l.landing_page_url).concat(x.open_access?.oa_url || ""));
  r.url = r.doi ? `https://doi.org/${r.doi}` : (r.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${r.pmid}/` : (x.id || ""));
  r.oa = !!x.open_access?.is_oa;
  return r;
}
function crossrefRecord(x) {
  const r = emptyRecord();
  const titleParts = [x.title?.[0], x.subtitle?.[0]].filter(Boolean);
  r.title = cleanTitle(titleParts.join(": ")); r.abstract = cleanAbstract(x.abstract);
  r.authors = (x.author || []).map(a => [a.given, a.family].filter(Boolean).join(" ")).filter(Boolean).slice(0, 8).join(", ");
  r.venue = cleanTitle(x["container-title"]?.[0] || x.event?.name || "");
  const dp = x.issued?.["date-parts"]?.[0] || x["published-print"]?.["date-parts"]?.[0] || x["published-online"]?.["date-parts"]?.[0];
  r.year = dp?.[0] ? String(dp[0]) : ""; r.doi = cleanDoi(x.DOI || "");
  r.pdfUrls = cleanUrlList((x.link || []).filter(l => /pdf/i.test(l["content-type"] || "") || /\.pdf($|[?#])/i.test(l.URL || "")).map(l => l.URL));
  r.landingUrls = cleanUrlList([x.URL || "", x.resource?.primary?.URL || ""]);
  r.url = r.doi ? `https://doi.org/${r.doi}` : (x.URL || "");
  return r;
}
function s2Record(x) {
  const r = emptyRecord(), ids = x.externalIds || {};
  r.title = cleanTitle(x.title); r.abstract = cleanAbstract(x.abstract); r.authors = (x.authors || []).map(a => a.name).filter(Boolean).slice(0, 8).join(", ");
  r.venue = cleanTitle(x.venue || x.publicationVenue?.name || ""); r.year = x.year ? String(x.year) : "";
  r.doi = cleanDoi(ids.DOI || ""); r.arxivId = ids.ArXiv || ""; r.pmid = ids.PubMed ? String(ids.PubMed) : ""; r.pmcid = ids.PubMedCentral ? "PMC" + ids.PubMedCentral : "";
  r.pdfUrls = cleanUrlList([x.openAccessPdf?.url || ""]); r.landingUrls = cleanUrlList([x.url || ""]);
  r.url = x.url || (r.doi ? `https://doi.org/${r.doi}` : ""); r.oa = !!x.openAccessPdf?.url || !!r.pmcid;
  return r;
}
function invertedAbstract(inv) {
  if (!inv) return "";
  const words = [];
  for (const [word, positions] of Object.entries(inv)) for (const p of positions) words[p] = word;
  return words.filter(Boolean).join(" ");
}
function metaValue(doc, names) {
  for (const n of names) {
    const el = doc.querySelector(`meta[name="${n}" i]`) || doc.querySelector(`meta[property="${n}" i]`);
    if (el && el.content && el.content.trim()) return el.content.trim();
  }
  return "";
}
function metaValues(doc, name) { return $$(`meta[name="${name}" i]`, doc).map(m => m.content?.trim()).filter(Boolean); }
function recordFromHtml(html, baseUrl) {
  const doc = htmlParser.parseFromString(html, "text/html");
  const r = emptyRecord(), record = { r, found: false };
  const scholarlyTitle = metaValue(doc, ["citation_title", "dc.title"]);
  const title = metaValue(doc, ["citation_title", "dc.title", "og:title", "twitter:title"]);
  let fallbackTitle = doc.querySelector("title")?.textContent || "";
  fallbackTitle = fallbackTitle.replace(/\s+[|\-–—]\s+[^|\-–—]{2,60}$/, "").trim();
  r.title = cleanTitle(title || fallbackTitle);
  const declaredAbstract = cleanAbstract(metaValue(doc, ["citation_abstract", "dc.description"]));
  const fallbackAbstract = cleanAbstract(metaValue(doc, ["description", "og:description", "twitter:description"]));
  if (declaredAbstract.length >= 20) r.abstract = declaredAbstract;
  else if (fallbackAbstract.length >= 80) r.abstract = fallbackAbstract;
  const rawDoi = cleanDoi(metaValue(doc, ["citation_doi", "dc.identifier", "prism.doi", "dc.identifier.doi"])) || extractDoi(html.match(/"(?:doi|DOI)"\s*:\s*"([^"]+)"/)?.[1] || "");
  r.doi = rawDoi;
  r.arxivId = (metaValue(doc, ["citation_arxiv_id", "arxiv_id"]) || "").replace(/^arxiv:\s*/i, "");
  r.authors = unique(metaValues(doc, "citation_author").concat(metaValue(doc, ["dc.creator", "author"]) ? [metaValue(doc, ["dc.creator", "author"])] : [])).slice(0, 8).join(", ");
  r.venue = cleanTitle(metaValue(doc, ["citation_journal_title", "citation_conference_title", "prism.publicationName", "og:site_name"]));
  const date = metaValue(doc, ["citation_publication_date", "citation_date", "citation_online_date", "dc.date", "article:published_time"]);
  r.year = date.match(/\b(19|20)\d{2}\b/)?.[0] || "";
  r.pdfUrls = cleanUrlList([metaValue(doc, ["citation_pdf_url"]), ...$$('link[rel="alternate"][type="application/pdf"]', doc).map(l => l.href)].map(u => { try { return new URL(u, baseUrl).href; } catch { return ""; } }));
  const canonical = doc.querySelector('link[rel="canonical"]')?.href || metaValue(doc, ["og:url"]);
  r.landingUrls = cleanUrlList([canonical, baseUrl]);
  r.url = /^https?:/i.test(canonical || "") ? canonical : baseUrl;
  record.found = !!(scholarlyTitle || r.doi || r.arxivId || metaValue(doc, ["citation_abstract", "dc.description", "citation_pdf_url"]));
  return record;
}
function recordFromJina(markdown, baseUrl) {
  const md = String(markdown || "");
  const r = emptyRecord();
  r.title = cleanTitle(md.match(/^Title:\s*(.+)$/m)?.[1] || "");
  const content = (md.split(/Markdown Content:\s*/i)[1] || md).replace(/^[ \t]{0,3}>\s?/gm, "");
  const clean = s => s.replace(/!\[[^\]]*\]\([^)]*\)/g, " ").replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/<[^>]+>/g, " ").replace(/[#>*_`]+/g, " ").replace(/\s+/g, " ").trim();
  let text = "";
  const heading = content.match(/(?:^|\n)\s{0,3}#{1,6}\s*(?:abstract|summary)\s*\n+([\s\S]*?)(?=\n\s{0,3}#{1,6}\s|\n\s{0,3}(?:\*\*)?(?:keywords?|introduction|1\.?\s+introduction)\b|$)/i);
  if (heading) text = clean(heading[1]);
  if (text.length < 80) {
    const inline = content.match(/(?:^|\n)\s{0,3}\*{0,2}(?:abstract|summary)\*{0,2}\s*[:—–-]\s*([\s\S]*?)(?=\n\s*\n|\n\s{0,3}#{1,6}\s|\n\s{0,3}(?:comments|subjects|keywords?|introduction)\s*:|$)/i);
    if (inline) text = clean(inline[1]);
  }
  if (text) r.abstract = clean(text.split(/Do not remove:/i)[0]).slice(0, 5000);
  if (r.abstract.length < 80) r.abstract = "";
  r.doi = extractDoi(md.slice(0, 3500));
  r.url = baseUrl; r.venue = sourceHost(baseUrl); r.landingUrls = [baseUrl];
  if (/Warning:\s*Target URL returned error|Just a moment\.\.\.|Access denied|Forbidden/i.test(md) && !r.abstract) { r.title = ""; r.doi = ""; }
  return { r, found: !!(r.title && (r.abstract || r.doi)) };
}
function parseAtom(xml, arxivId) {
  const doc = htmlParser.parseFromString(xml, "text/xml");
  const entry = doc.querySelector("entry");
  if (!entry || doc.querySelector("parsererror")) throw new UserError("arXiv Atom 返回无法解析");
  const r = emptyRecord();
  r.title = cleanTitle(entry.querySelector("title")?.textContent || "");
  r.abstract = cleanAbstract(entry.querySelector("summary")?.textContent || "");
  r.authors = $$("author > name", entry).map(n => n.textContent.trim()).filter(Boolean).slice(0, 8).join(", ");
  r.year = (entry.querySelector("published")?.textContent || "").slice(0, 4);
  r.arxivId = arxivId; r.venue = "arXiv";
  r.doi = cleanDoi(entry.querySelector("doi")?.textContent || "");
  r.pdfUrls = [`https://arxiv.org/pdf/${arxivId}`]; r.landingUrls = [`https://arxiv.org/abs/${arxivId}`];
  r.url = `https://arxiv.org/abs/${arxivId}`; r.oa = true;
  if (!r.title && !r.abstract) throw new UserError("arXiv Atom 没返回标题或摘要");
  return r;
}

/* Fetch a publisher/landing page through direct + two CORS relays; never claim success without metadata. */
async function fetchPage(url) {
  const errs = [];
  if (/\.pdf($|[?#])/i.test(url)) return fetchPdfUrlRecord(url);
  const tries = [
    { name: "页面直连", reader: false, fetch: () => fetchText(url, 18000) },
    { name: "Jina Reader", reader: true, fetch: () => fetchText("https://r.jina.ai/" + url, 26000) },
    ...PROXIES.map(p => ({ name: p.name, reader: false, fetch: () => fetchText(p.url(url), 10000) }))
  ];
  for (const t of tries) {
    try {
      const text = await t.fetch();
      if (!text || text.length < 200) throw new UserError("返回内容过短");
      const { r, found } = t.reader ? recordFromJina(text, url) : recordFromHtml(text, url);
      if (!found) throw new UserError(t.reader ? "页面被拦截，或没有可用的 Abstract 段落" : "页面里没有 citation / DC 标题、摘要或 DOI");
      return { record: r, attempt: { name: "页面元数据", ok: true, detail: `${t.name} · ${r.abstract ? "含摘要/描述" : r.doi ? "仅 DOI" : "仅标题"}` }, prologue: "页面元数据" };
    } catch (err) { errs.push(`${t.name}：${err.message}`); }
  }
  throw new UserError(`没能读取论文页面（${errs.join("；")}）。请在出版社页面复制 DOI，或使用「手动粘贴」/ 上传 PDF。`);
}
async function fetchBinaryFlexible(url, timeout = 45000) {
  const errs = [];
  const tries = [{ name: "直连", u: url }, ...PROXIES.map(p => ({ name: p.name, u: p.url(url) }))];
  for (const t of tries) {
    try {
      const res = await fetchWithTimeout(t.u, { headers: { Accept: "application/pdf,*/*" }, redirect: "follow" }, timeout);
      if (!res.ok) throw new UserError(httpError(res.status));
      const buf = await res.arrayBuffer();
      const magic = new TextDecoder().decode(new Uint8Array(buf, 0, Math.min(5, buf.byteLength)));
      if (buf.byteLength < 500 || !magic.startsWith("%PDF")) throw new UserError("返回内容不是 PDF");
      return { buffer: buf, via: t.name };
    } catch (err) { errs.push(`${t.name}：${err.message}`); }
  }
  throw new UserError(`下载 PDF 失败（${errs.join("；")}）`);
}
async function fetchPdfUrlRecord(url) {
  const { buffer, via } = await fetchBinaryFlexible(url);
  const pdf = await extractPdfBuffer(buffer, { sourceName: sourceHost(url) || "PDF 链接" });
  const r = emptyRecord();
  r.title = pdf.title; r.abstract = pdf.abstract; r.url = url; r.landingUrls = [url];
  r.oa = true;
  const attempt = { name: "PDF 链接", ok: true, detail: `${via} · ${pdf.pageCount} 页 · ${pdf.abstract ? "含摘要" : "缺摘要"}` };
  return { record: r, attempt, prologue: await pdfFull(pdf, `PDF 链接（${via}）`) };
}
function pdfFull(pdf, label) {
  return { status: "user", source: label, url: "", sections: [{ head: "PDF 原文", paras: pdf.paragraphs || pdf.fullText.split(/\n{2,}/).filter(Boolean) }], chars: pdf.fullText.length };
}

/* Resolve one identifier through several real sources; each attempt is recorded, including failures. */
async function runAttempts(specs) {
  return await Promise.all(specs.map(async spec => {
    try {
      const data = await spec.run();
      if (!data.title && !data.abstract) throw new UserError("未返回标题或摘要");
      return { name: spec.name, ok: true, data, detail: data.title && data.abstract ? "标题 + 摘要" : data.title ? "仅有标题" : "仅有摘要", ranks: { title: spec.titleRank, abstract: spec.abstractRank, meta: spec.metaRank } };
    } catch (err) { return { name: spec.name, ok: false, detail: err.message || "未知错误" }; }
  }));
}
function mergeRecords(attempts, seeds = []) {
  const entries = seeds.slice();
  for (const a of attempts) if (a.ok && a.data && a.ranks) entries.push({ source: a.name, data: a.data, titleRank: a.ranks.title, abstractRank: a.ranks.abstract, metaRank: a.ranks.meta });
  const out = emptyRecord();
  const withTitle = entries.filter(e => e.data.title).sort((a, b) => a.titleRank - b.titleRank);
  const withAbs = entries.filter(e => e.data.abstract).sort((a, b) => a.abstractRank - b.abstractRank || b.data.abstract.length - a.data.abstract.length);
  if (withTitle[0]) { out.title = withTitle[0].data.title; out.titleSource = withTitle[0].source; }
  if (withAbs[0]) { out.abstract = withAbs[0].data.abstract; out.abstractSource = withAbs[0].source; }
  out.authors = entries.filter(e => e.data.authors).sort((a, b) => a.metaRank - b.metaRank)[0]?.data.authors || "";
  out.venue = entries.filter(e => e.data.venue).sort((a, b) => a.metaRank - b.metaRank)[0]?.data.venue || "";
  out.year = entries.filter(e => e.data.year).sort((a, b) => a.metaRank - b.metaRank)[0]?.data.year || "";
  out.pdfUrls = cleanUrlList(entries.flatMap(e => e.data.pdfUrls || []));
  out.landingUrls = cleanUrlList(entries.flatMap(e => e.data.landingUrls || []).concat(entries.map(e => e.data.url || "")));
  const first = (key) => entries.map(e => e.data[key]).find(Boolean) || "";
  out.doi = cleanDoi(first("doi") || "") || cleanDoi(entries.map(e => e.data.url).filter(Boolean).join(" ")) || "";
  out.arxivId = first("arxivId"); out.pmid = first("pmid"); out.pmcid = first("pmcid");
  out.oa = entries.some(e => e.data.oa) || !!out.pmcid || !!out.arxivId;
  out.url = first("url");
  out.titleSource = out.titleSource || "";
  out.abstractSource = out.abstractSource || "";
  out.seedFull = entries.find(e => e.data.seedFull)?.data.seedFull || null;
  return out;
}
function finalizeResult(merged, attempts) {
  const title = cleanTitle(merged.title || ""), abstract = cleanAbstract(merged.abstract || "");
  const links = {
    doi: merged.doi || "", arxivId: merged.arxivId || "", pmid: merged.pmid || "", pmcid: merged.pmcid || "",
    pdfUrls: cleanUrlList(merged.pdfUrls || []), landingUrls: cleanUrlList(merged.landingUrls || []),
    url: merged.doi ? `https://doi.org/${merged.doi}` : merged.arxivId ? `https://arxiv.org/abs/${merged.arxivId}` : merged.pmid ? `https://pubmed.ncbi.nlm.nih.gov/${merged.pmid}/` : (merged.url || merged.landingUrls[0] || ""),
    isOa: !!merged.oa
  };
  const parts = [];
  const authors = shortAuthors(merged.authors);
  if (authors) parts.push(authors);
  if (merged.venue) parts.push(merged.venue);
  if (merged.year) parts.push(merged.year);
  if (merged.doi) parts.push("DOI " + merged.doi);
  else if (merged.arxivId) parts.push("arXiv:" + merged.arxivId);
  else if (merged.pmid) parts.push("PMID " + merged.pmid);
  if (!parts.length && sourceHost(links.url)) parts.push(sourceHost(links.url));
  return {
    title, abstract, hasAbstract: abstract.length > 0,
    meta: parts.join(" · "), authors, venue: merged.venue || "", year: merged.year || "",
    links, attempts, titleSource: merged.titleSource || "", abstractSource: merged.abstractSource || "",
    seedFull: merged.seedFull || null
  };
}
function shortAuthors(a) {
  if (Array.isArray(a)) a = a.filter(Boolean).join(", ");
  let s = String(a || "").trim();
  if (!s) return "";
  if (s.includes("et al")) return s.replace(/\s+/g, " ").replace(/,?\s*et al\.?.*$/i, " et al.").replace(/, et al\.$/, " et al.");
  const parts = s.split(/,|;|\band\b/i).map(x => x.trim()).filter(Boolean);
  if (parts.length > 3 || s.length > 90) return (parts[0] || s.slice(0, 70)) + " et al.";
  return s;
}
const doiSpecs = doi => [
  { name: "OpenAlex", titleRank: 1, metaRank: 1, abstractRank: 2, run: async () => openAlexRecord(await fetchJson(`https://api.openalex.org/works/https://doi.org/${encodeURIComponent(doi)}`)) },
  { name: "Europe PMC", titleRank: 2, metaRank: 2, abstractRank: 1, run: async () => { const r = await epmcSearch(`DOI:"${doi}"`); if (!r) throw new UserError("检索无结果"); return epmcRecord(r); } },
  { name: "Crossref", titleRank: 3, metaRank: 3, abstractRank: 3, run: async () => crossrefRecord((await fetchJson("https://api.crossref.org/works/" + encodeURIComponent(doi))).message) },
  { name: "Semantic Scholar", titleRank: 4, metaRank: 4, abstractRank: 4, run: async () => s2Record(await fetchJson(`https://api.semanticscholar.org/graph/v1/paper/DOI:${encodeURIComponent(doi)}?fields=title,abstract,year,venue,authors,externalIds,openAccessPdf,url`)) }
];
const s2Fields = "title,abstract,year,venue,authors,externalIds,openAccessPdf,url";
async function epmcSearch(query) {
  const data = await fetchJson("https://www.ebi.ac.uk/europepmc/webservices/rest/search?query=" + encodeURIComponent(query) + "&format=json&resultType=core&pageSize=5");
  return data.resultList?.result?.[0] || null;
}
function openAlexFromFilter(filter) { return async () => { const data = await fetchJson("https://api.openalex.org/works?filter=" + encodeURIComponent(filter) + "&per-page=1"); return openAlexRecord(data.results?.[0] || {}); }; }
async function resolveByDoi(doi, seeds = [], baseAttempts = []) {
  const attempts = await runAttempts(doiSpecs(doi));
  const merged = mergeRecords(attempts, seeds);
  if (!merged.title && !merged.abstract) throw new UserError("公开接口没有返回可用摘要。可粘贴摘要，或稍后重试。");
  return finalizeResult(merged, [...baseAttempts, ...attempts]);
}
async function resolveByArxiv(id, seeds = [], baseAttempts = []) {
  let attempts = await runAttempts([
    { name: "OpenAlex", titleRank: 1, metaRank: 1, abstractRank: 2, run: async () => openAlexRecord(await fetchJson(`https://api.openalex.org/works/arxiv:${encodeURIComponent(id)}`)) },
    { name: "Semantic Scholar", titleRank: 2, metaRank: 2, abstractRank: 3, run: async () => s2Record(await fetchJson(`https://api.semanticscholar.org/graph/v1/paper/ARXIV:${encodeURIComponent(id)}?fields=${s2Fields}`)) }
  ]);
  let merged = mergeRecords(attempts, seeds);
  if (!merged.title || !merged.abstract) {
    try {
      const md = await fetchText(`https://r.jina.ai/https://arxiv.org/abs/${id}`, 22000);
      const { r, found } = recordFromJina(md, `https://arxiv.org/abs/${id}`);
      if (!found) throw new UserError("页面被拦截，或没有 Abstract");
      attempts.push({ name: "arXiv 页面（Jina Reader）", ok: true, data: r, detail: r.abstract ? "标题 + 摘要" : "仅有标题", ranks: { title: 4, abstract: 3, meta: 6 } });
    } catch (err) { attempts.push({ name: "arXiv 页面（Jina Reader）", ok: false, detail: err.message }); }
    merged = mergeRecords(attempts, seeds);
  }
  if (!merged.title || !merged.abstract) {
    try {
      const xml = await fetchText("https://api.allorigins.win/raw?url=" + encodeURIComponent(`https://export.arxiv.org/api/query?id_list=${id}`), 10000)
        .catch(() => fetchText("https://api.codetabs.com/v1/proxy?quest=" + encodeURIComponent(`https://export.arxiv.org/api/query?id_list=${id}`), 10000));
      attempts.push({ name: "arXiv Atom（经代理）", ok: true, data: parseAtom(xml, id), detail: "标题 + 摘要", ranks: { title: 3, abstract: 2, meta: 5 } });
    } catch (err) { attempts.push({ name: "arXiv Atom（经代理）", ok: false, detail: err.message }); }
    merged = mergeRecords(attempts, seeds);
  }
  merged.arxivId = merged.arxivId || id; merged.oa = true;
  if (!merged.title && !merged.abstract) throw new UserError("所有来源都没有返回 arXiv 论文的可用摘要。请稍后重试，或打开 arXiv 页面手动粘贴摘要。");
  if (!merged.pdfUrls.some(u => u.includes(`/pdf/${id}`))) merged.pdfUrls.unshift(`https://arxiv.org/pdf/${id}`);
  merged.landingUrls.unshift(`https://arxiv.org/abs/${id}`);
  if (!merged.url) merged.url = `https://arxiv.org/abs/${id}`;
  return finalizeResult(merged, [...baseAttempts, ...attempts]);
}
async function resolveByEpmcId(kind, id, seeds = [], baseAttempts = []) {
  const query = kind === "pmid" ? `EXT_ID:${id} AND SRC:MED` : `PMCID:${id}`;
  const specs = [
    { name: "Europe PMC", titleRank: 1, metaRank: 1, abstractRank: 1, run: async () => { const r = await epmcSearch(query); if (!r) throw new UserError("检索无结果"); return epmcRecord(r); } },
    { name: "Semantic Scholar", titleRank: 2, metaRank: 2, abstractRank: 3, run: async () => s2Record(await fetchJson(`https://api.semanticscholar.org/graph/v1/paper/${kind.toUpperCase()}:${encodeURIComponent(id)}?fields=${s2Fields}`)) },
    { name: "OpenAlex", titleRank: 3, metaRank: 3, abstractRank: 2, run: openAlexFromFilter(kind === "pmid" ? `pmid:${id}` : `pmcid:${id}`) }
  ];
  const attempts = await runAttempts(specs);
  let merged = mergeRecords(attempts, seeds);
  if (kind === "pmid" && !merged.pmid) merged.pmid = id;
  if (kind === "pmc") merged.pmcid = merged.pmcid || id;
  if (!merged.title && !merged.abstract) throw new UserError("Europe PMC / Semantic Scholar / OpenAlex 都没查到这篇，请核对链接。");
  return finalizeResult(merged, [...baseAttempts, ...attempts]);
}
async function resolveByS2(id, url, seeds = [], baseAttempts = []) {
  const attempts = [];
  try {
    const r = s2Record(await fetchJson(`https://api.semanticscholar.org/graph/v1/paper/${encodeURIComponent(id)}?fields=${s2Fields}`));
    attempts.push({ name: "Semantic Scholar", ok: true, data: r, detail: r.title && r.abstract ? "标题 + 摘要" : r.title ? "仅有标题" : "仅有摘要", ranks: { title: 1, abstract: 1, meta: 1 } });
  } catch (err) { attempts.push({ name: "Semantic Scholar", ok: false, detail: err.message }); }
  let merged = mergeRecords(attempts, seeds);
  if (!merged.title && !merged.abstract && url) {
    try {
      const page = await fetchPage(url);
      attempts.push(page.attempt);
      merged = mergeRecords(attempts, [...seeds, { source: "页面元数据", data: page.record, titleRank: 5, metaRank: 5, abstractRank: 5 }]);
    } catch (err) { attempts.push({ name: "Semantic Scholar 页面", ok: false, detail: err.message }); }
  }
  if (!merged.title && !merged.abstract) throw new UserError("Semantic Scholar 接口与页面都没返回可用标题/摘要。");
  return finalizeResult(merged, [...baseAttempts, ...attempts]);
}
async function resolveByOpenAlex(id) {
  const attempts = [{ name: "OpenAlex", ok: true, data: openAlexRecord(await fetchJson(`https://api.openalex.org/works/${id}`)), detail: "标题 + 摘要", ranks: { title: 1, abstract: 2, meta: 1 } }];
  const merged = mergeRecords(attempts);
  if (!merged.title && !merged.abstract) throw new UserError("OpenAlex 没有返回可用标题或摘要。");
  return finalizeResult(merged, attempts);
}
async function resolveFromUrl(url) {
  const page = await fetchPage(url);
  if (page.prologue && typeof page.prologue === "object") {
    const merged = mergeRecords([page.attempt], [{ source: "PDF 链接", data: page.record, titleRank: 1, metaRank: 1, abstractRank: 1 }]);
    merged.seedFull = page.prologue;
    return finalizeResult(merged, [page.attempt]);
  }
  const r = page.record, seed = { source: "页面元数据", data: r, titleRank: 5, metaRank: 5, abstractRank: 5 };
  if (r.doi) return resolveByDoi(r.doi, [seed], [page.attempt]);
  if (r.arxivId) return resolveByArxiv(r.arxivId, [seed], [page.attempt]);
  const merged = mergeRecords([page.attempt], [seed]);
  if (!merged.title && !merged.abstract) throw new UserError("页面元数据里没有标题或摘要；请改粘 DOI / arXiv 链接，或使用「手动粘贴」。");
  return finalizeResult(merged, [page.attempt]);
}
async function resolveIdentifier(ident) {
  if (ident.type === "unsupported") throw new UserError(ident.reason);
  if (ident.type === "invalid") throw new UserError(ident.reason || "未识别到论文标识");
  if (ident.type === "doi") return resolveByDoi(ident.id);
  if (ident.type === "arxiv") return resolveByArxiv(ident.id);
  if (ident.type === "pmid" || ident.type === "pmc") return resolveByEpmcId(ident.type, ident.id);
  if (ident.type === "s2") return resolveByS2(ident.id, ident.url);
  if (ident.type === "openalex") return resolveByOpenAlex(ident.id);
  if (ident.type === "url") return resolveFromUrl(ident.url);
  throw new UserError("不支持的链接类型");
}

/* ── PDF: pdf.js is vendored inline; worker is created from a Blob so file:// works offline. ── */
let pdfWorkerUrl = "";
const PDF_MAX_BYTES = 40 * 1024 * 1024, PDF_MAX_PAGES = 120;
function ensurePdf() {
  if (!window.pdfjsLib) throw new UserError("PDF 解析库未初始化（请刷新页面重试）");
  if (!pdfWorkerUrl) {
    const source = $("#pdfWorkerSrc")?.textContent || "";
    if (!source) throw new UserError("PDF worker 未加载");
    pdfWorkerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
    pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;
  }
}
function pdfItemsToLines(items) {
  const lines = [];
  let cur = null;
  const flush = () => { if (cur && cur.text.trim()) lines.push(cur); cur = null; };
  for (const it of items) {
    const str = it.str ?? "";
    if (!str.trim()) { if (it.hasEOL) flush(); continue; }
    const x = it.transform?.[4] ?? 0, y = it.transform?.[5] ?? 0;
    const size = Math.hypot(it.transform?.[2] ?? 0, it.transform?.[3] ?? 0) || it.height || 10;
    if (!cur) cur = { text: str, x, y, size, lastX: x + (it.width || 0) };
    else {
      const newLine = Math.abs(y - cur.y) > Math.max(2, cur.size * 0.45) || it.hasEOL || x < cur.lastX - Math.max(20, cur.size * 2);
      if (newLine) {
        flush();
        cur = { text: str, x, y, size, lastX: x + (it.width || 0) };
      } else {
        if (x - cur.lastX > cur.size * 0.18 && !/\s$/.test(cur.text) && !/^\s/.test(str)) cur.text += " ";
        cur.text += str; cur.lastX = x + (it.width || 0); cur.size = Math.max(cur.size, size);
      }
    }
    if (it.hasEOL) flush();
  }
  flush();
  return lines.map(l => ({ text: l.text.replace(/\s+/g, " ").trim(), x: l.x, y: l.y, size: l.size })).filter(l => l.text);
}
function pdfParagraphs(pageLines) {
  const paras = [], cur = [];
  let prev = null;
  const flush = () => { const t = cur.join(" ").replace(/\s+/g, " ").trim(); if (t.length > 1) paras.push(t); cur.length = 0; };
  for (const pg of pageLines) {
    for (const ln of pg.lines) {
      if (prev && (prev.page !== pg.page || prev.y - ln.y > Math.max(16, (prev.size + ln.size) * 0.9) || Math.abs(prev.size - ln.size) > 4.2)) flush();
      cur.push(ln.text); prev = { ...ln, page: pg.page };
    }
    flush();
  }
  return paras;
}
function pdfTitle(pageLines, infoTitle) {
  const lines = pageLines[0]?.lines || [];
  const stop = lines.findIndex(l => /^(abstract|summary)\b/i.test(l.text));
  const headLines = stop > 0 ? lines.slice(0, stop) : lines.slice(0, 26);
  const noise = /arxiv|doi\.org|journal|volume|received|published|copyright|preprint|provided proper attribution|hereby grants permission|reproduce the tables|photocopy/i;
  const pool = headLines.filter(l => l.text.length >= 5 && l.text.length < 280 && !noise.test(l.text));
  const sizes = lines.filter(l => l.text.length >= 18).map(l => l.size).sort((a, b) => a - b);
  const median = sizes[Math.floor(sizes.length / 2)] || 10;
  const maxSize = Math.max(0, ...pool.map(l => l.size));
  const candidates = maxSize ? pool.filter(l => l.size >= maxSize * 0.9) : [];
  let title = "";
  if (candidates.length && candidates.length <= 4 && maxSize >= median * 1.08) {
    const top = candidates.slice(0, 3);
    title = top.map(l => l.text).join(" ").replace(/\s+/g, " ").trim();
    if (title.length > 280) title = title.slice(0, 280).trim();
  }
  const metaTitle = cleanTitle(infoTitle || "");
  if (!title && metaTitle && !/^(untitled|microsoft word|main|document|paper|unknown)/i.test(metaTitle)) title = metaTitle;
  return title;
}
function repairHyphens(text, vocab) {
  return text.replace(/([A-Za-z]+)-[\s\n]+([A-Za-z]+)/g, (m, a, b) => vocab.has((a + b).toLowerCase()) ? a + b : a + "-" + b);
}
function pdfAbstract(pageLines) {
  const vocab = new Set(pageLines.flatMap(p => p.lines.flatMap(l => l.text.toLowerCase().match(/[a-z]{4,}/g) || [])));
  let found = "";
  for (const pg of pageLines.slice(0, 2)) {
    const lines = pg.lines;
    const start = lines.findIndex(l => /^(abstract|summary)\b/i.test(l.text));
    if (start < 0) continue;
    const following = lines.slice(start + 1, start + 5).map(l => l.size);
    const bodySize = following.length ? following.sort((a, b) => a - b)[Math.floor(following.length / 2)] : lines[start].size;
    const inline = lines[start].text.replace(/^(abstract|summary)\s*[:.\-–—]?\s*/i, "").trim();
    const collected = inline.length >= 40 ? [inline] : [];
    let prevY = null;
    for (let j = start + 1; j < lines.length; j++) {
      const l = lines[j]; if (!l.text) continue;
      if (/^(keywords?|key words|index terms|(?:1|i)\.?\s+introduction|introduction)\b/i.test(l.text)) break;
      if (/^[*†‡]/.test(l.text) || /equal contribution|work performed while|copyright|©|arxiv:/i.test(l.text)) break;
      if (l.size < bodySize * 0.92) break;
      if (prevY !== null && l.y > prevY + 5) break;
      if (prevY !== null && prevY - l.y > Math.max(23, bodySize * 2.5)) break;
      collected.push(l.text); prevY = l.y;
    }
    const rest = repairHyphens(collected.join("\n"), vocab).replace(/\s+/g, " ").trim();
    if (rest.length >= 100) { found = rest; break; }
  }
  if (!found) {
    const raw = pageLines.slice(0, 2).flatMap(p => p.lines.map(l => l.text)).join("\n").replace(/-\s*\n\s*/g, "-");
    const m = raw.match(/(?:^|\n)\s*(?:abstract|summary)\s*[:.\-–—]?\s*\n?([\s\S]{100,7000})/i);
    if (!m) return "";
    let rest = m[1].trim();
    const end = rest.search(/\n\s*(?:keywords?|key words|index terms|1\.?\s+introduction|introduction\b|i\.\s+introduction|摘要|关键词)/i);
    if (end > 100) rest = rest.slice(0, end);
    found = rest.replace(/\s+/g, " ").trim();
  }
  if (found.length > 5000) found = found.slice(0, 5000).trimEnd() + "…";
  return found;
}
async function extractPdfBuffer(buffer, opts = {}) {
  ensurePdf();
  if (!buffer || buffer.byteLength < 500) throw new UserError("PDF 文件为空或已损坏");
  if (buffer.byteLength > PDF_MAX_BYTES) throw new UserError(`PDF 超过 ${Math.round(PDF_MAX_BYTES / 1048576)} MB 上限`);
  let doc;
  try { doc = await pdfjsLib.getDocument({ data: new Uint8Array(buffer), isEvalSupported: false, disableFontFace: true, useSystemFonts: true }).promise; }
  catch (err) { throw new UserError("PDF 无法读取：" + (err?.message || "文件损坏或加密")); }
  if (doc.numPages > PDF_MAX_PAGES) throw new UserError(`PDF 有 ${doc.numPages} 页，超过 ${PDF_MAX_PAGES} 页上限`);
  const meta = await doc.getMetadata().catch(() => ({}));
  const pageLines = [];
  for (let i = 1; i <= doc.numPages; i++) {
    if (opts.onProgress) opts.onProgress(i, doc.numPages);
    const page = await doc.getPage(i);
    let tc;
    try { tc = await page.getTextContent({ normalizeWhitespace: true, disableCombineTextItems: false }); }
    catch { tc = { items: [] }; }
    pageLines.push({ page: i, lines: pdfItemsToLines(tc.items || []) });
    page.cleanup?.();
  }
  const totalChars = pageLines.reduce((n, p) => n + p.lines.reduce((m, l) => m + l.text.length, 0), 0);
  if (totalChars < 120) throw new UserError("PDF 没有可提取的文字层，可能是扫描版。本工具不做 OCR，请粘贴摘要/全文。");
  const title = pdfTitle(pageLines, meta?.info?.Title || "");
  const abstract = pdfAbstract(pageLines);
  const vocab = new Set(pageLines.flatMap(p => p.lines.flatMap(l => l.text.toLowerCase().match(/[a-z]{4,}/g) || [])));
  const paragraphs = pdfParagraphs(pageLines).map(p => repairHyphens(p, vocab));
  return { title, abstract, fullText: paragraphs.join("\n\n"), paragraphs, pageCount: doc.numPages, sourceName: opts.sourceName || "PDF" };
}
async function extractPdfFile(file, opts = {}) {
  if (!file) throw new UserError("没有选中 PDF 文件");
  if (file.size > PDF_MAX_BYTES) throw new UserError(`「${file.name}」超过 ${Math.round(PDF_MAX_BYTES / 1048576)} MB 上限`);
  if (file.type && file.type !== "application/pdf" && !/\.pdf$/i.test(file.name)) throw new UserError(`「${file.name}」不是 PDF 文件`);
  const buf = await file.arrayBuffer();
  return extractPdfBuffer(buf, { ...opts, sourceName: file.name });
}

/* ── Open-access full text: user full text > Europe PMC XML > arXiv HTML > PDFs > OA landing HTML. ── */
function parseJatsFulltext(xml) {
  const doc = htmlParser.parseFromString(xml, "application/xml");
  if (doc.querySelector("parsererror")) throw new UserError("Europe PMC XML 无法解析");
  const body = doc.querySelector("body");
  if (!body) throw new UserError("Europe PMC 记录没有正文 body");
  const sections = [];
  const walk = (sec, trail) => {
    const titleEl = [...sec.children].find(c => c.tagName.toLowerCase() === "title");
    const head = titleEl ? cleanHeading(titleEl.textContent) : "";
    const next = head ? [...trail, head] : trail;
    const paras = [...sec.children].filter(c => ["p", "list", "disp-quote"].includes(c.tagName.toLowerCase())).map(c => cleanHeading(c.textContent)).filter(t => t.length > 20);
    if (paras.length) sections.push({ head: next.join(" / "), paras });
    [...sec.children].filter(c => c.tagName.toLowerCase() === "sec").forEach(c => walk(c, next));
  };
  const top = [...body.children].filter(c => c.tagName.toLowerCase() === "sec");
  if (top.length) top.forEach(s => walk(s, []));
  else {
    const paras = [...body.querySelectorAll("p")].map(p => cleanHeading(p.textContent)).filter(t => t.length > 20);
    if (paras.length) sections.push({ head: "正文", paras });
  }
  if (!sections.length) throw new UserError("Europe PMC XML 没有解析到正文段落");
  return sections;
}
function parseArxivHtmlFulltext(html) {
  const doc = htmlParser.parseFromString(html, "text/html");
  const sections = [];
  const directPara = (el) => [...el.children].filter(c => c.matches(".ltx_para, p")).map(c => cleanHeading(c.textContent)).filter(t => t.length > 20);
  const walk = (sec, trail) => {
    const headEl = [...sec.children].find(c => /^H[1-6]$/i.test(c.tagName));
    const head = headEl ? cleanHeading(headEl.textContent) : "";
    const next = head ? [...trail, head] : trail;
    const paras = directPara(sec);
    if (paras.length) sections.push({ head: next.join(" / "), paras });
    [...sec.children].filter(c => c.matches("section, .ltx_section, .ltx_subsection, .ltx_paragraph")).forEach(c => walk(c, next));
  };
  const roots = [...doc.querySelectorAll(".ltx_section")].filter(s => !s.parentElement.closest(".ltx_section"));
  roots.forEach(s => walk(s, []));
  const abs = doc.querySelector(".ltx_abstract");
  if (abs) {
    const paras = [...abs.querySelectorAll(".ltx_para, p")].map(p => cleanHeading(p.textContent)).filter(t => t.length > 20);
    if (paras.length) sections.unshift({ head: "Abstract", paras: [...new Set(paras)] });
  }
  if (!sections.length) throw new UserError("arXiv HTML 中没有解析到正文");
  return sections;
}
function parseHtmlFulltext(html) {
  const doc = htmlParser.parseFromString(html, "text/html");
  $$("script,style,nav,header,footer,aside,dialog,form,iframe,noscript", doc).forEach(n => n.remove());
  const root = doc.querySelector("article, main, [role=main]") || doc.body;
  const paras = $$("p", root).map(p => cleanHeading(p.textContent)).filter(t => t.length > 55);
  const seen = new Set(); const uniqueParas = paras.filter(p => { if (seen.has(p)) return false; seen.add(p); return true; });
  if (uniqueParas.length < 2) throw new UserError("页面正文段落不足，无法确认是论文全文");
  return [{ head: "页面正文（开放获取）", paras: uniqueParas.slice(0, 90) }];
}
function openLandingCandidates(links) {
  return (links.landingUrls || []).filter(u => validUrl(u) && !/doi\.org|pubmed\.ncbi|arxiv\.org\/(abs|pdf)|europepmc\.org\/article/i.test(u));
}
async function loadFulltext(paper) {
  const ft = paper.fulltext || (paper.fulltext = { status: "idle" });
  if (ft.status === "loading" || ft.status === "oa" || ft.status === "user") return;
  if (paper.userFull) {
    const paras = String(paper.userFull).split(/\n{2,}|\n/).map(s => s.trim()).filter(s => s.length > 0);
    paper.fulltext = { status: "user", source: "你提供/上传的原文", url: "", sections: [{ head: "用户提供的全文", paras }], chars: paper.userFull.length };
    if (S.papers.includes(paper)) refreshFulltextBox(paper);
    return;
  }
  ft.status = "loading"; ft.message = "";
  if (S.papers.includes(paper)) refreshFulltextBox(paper);
  const links = paper.links || {};
  const candidates = [];
  if (links.pmcid) candidates.push({
    label: `Europe PMC 开放获取全文 · ${links.pmcid}`, url: `https://europepmc.org/articles/${links.pmcid}`,
    run: async () => { const xml = await fetchText(`https://www.ebi.ac.uk/europepmc/webservices/rest/${links.pmcid}/fullTextXML`, 66000); return parseJatsFulltext(xml); }
  });
  if (links.arxivId) {
    candidates.push({
      label: "arXiv HTML（开放获取）", url: `https://arxiv.org/html/${links.arxivId}`,
      run: async () => { const html = await fetchText(`https://arxiv.org/html/${links.arxivId}`, 24000); return parseArxivHtmlFulltext(html); }
    });
    candidates.push({
      label: "arXiv PDF（开放获取）", url: `https://arxiv.org/pdf/${links.arxivId}`,
      run: async () => { const { buffer, via } = await fetchBinaryFlexible(`https://arxiv.org/pdf/${links.arxivId}`); const pdf = await extractPdfBuffer(buffer, { sourceName: "arXiv PDF" }); if (!pdf.paragraphs.length) throw new UserError("PDF 没有正文段落"); return [{ head: `PDF 原文 · arXiv:${links.arxivId}（${via}）`, paras: pdf.paragraphs }]; }
    });
  }
  for (const pdf of (links.isOa ? (links.pdfUrls || []) : []).slice(0, 5)) {
    if (links.arxivId && pdf.includes(`/pdf/${links.arxivId}`)) continue;
    candidates.push({
      label: `开放获取 PDF · ${sourceHost(pdf) || "链接"}`, url: pdf,
      run: async () => { const { buffer, via } = await fetchBinaryFlexible(pdf); const result = await extractPdfBuffer(buffer, { sourceName: "开放获取 PDF" }); if (!result.paragraphs.length) throw new UserError("PDF 没有正文段落"); return [{ head: `PDF 原文（${via}）`, paras: result.paragraphs }]; }
    });
  }
  if (links.isOa) for (const pageUrl of openLandingCandidates(links).slice(0, 2)) {
    if (links.arxivId && pageUrl.includes("arxiv.org")) continue;
    candidates.push({
      label: `开放获取页面 · ${sourceHost(pageUrl)}`, url: pageUrl,
      run: async () => { const html = await fetchText(pageUrl, 20000).catch(() => fetchText(PROXIES[0].url(pageUrl), 24000).catch(() => fetchText(PROXIES[1].url(pageUrl), 24000))); return parseHtmlFulltext(html); }
    });
  }
  const errors = [];
  for (const c of candidates) {
    try {
      const sections = await c.run();
      const chars = sections.reduce((n, s) => n + s.paras.reduce((m, p) => m + p.length, 0), 0);
      if (!sections.length || chars < 200) throw new UserError("正文内容过少");
      paper.fulltext = { status: "oa", source: c.label, url: c.url, sections, chars };
      if (S.papers.includes(paper)) refreshFulltextBox(paper);
      return;
    } catch (err) { errors.push(err.message); }
  }
  const paywalled = !candidates.length && !links.isOa;
  paper.fulltext = {
    status: paywalled ? "paywalled" : "error", source: "未取得开放获取全文", url: candidates[0]?.url || "",
    message: paywalled ? "未发现可自动获取的开放获取全文，可能受出版社付费墙或版权限制。这里不编造全文，仅呈现摘要。" :
      `开放获取全文本次获取失败（${errors.join("；") || "来源未返回正文"}）。摘要对比仍可用，可重试、查看原文或上传 PDF。`,
    attempts: errors
  };
  if (S.papers.includes(paper)) refreshFulltextBox(paper);
}
function queueFulltexts(papers, force = false) {
  for (const p of papers) {
    const status = p.fulltext?.status || "idle";
    if (p.userFull) {
      if (!["user", "loading"].includes(status)) loadFulltext(p);
    } else if (status === "idle" || (force && status === "error")) loadFulltext(p);
  }
}
