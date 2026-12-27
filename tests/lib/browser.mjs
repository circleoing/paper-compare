// Zero-dependency Edge/Chrome DevTools Protocol driver + static server.
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import net from "node:net";
import http from "node:http";
import { spawn, spawnSync } from "node:child_process";

const sleep = ms => new Promise(resolve => setTimeout(resolve, ms));

function browserCandidates() {
  const env = process.env.BROWSER_PATH;
  const list = [env];
  if (process.platform === "win32") {
    list.push(
      "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Microsoft/Edge/Application/msedge.exe",
      "C:/Program Files/Google/Chrome/Application/chrome.exe",
      "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
      path.join(process.env.LOCALAPPDATA || "", "Google/Chrome/Application/chrome.exe")
    );
  } else if (process.platform === "darwin") {
    list.push(
      "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
      "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
      "/Applications/Chromium.app/Contents/MacOS/Chromium"
    );
  } else {
    list.push("/usr/bin/google-chrome", "/usr/bin/google-chrome-stable", "/usr/bin/chromium", "/usr/bin/chromium-browser", "/snap/bin/chromium");
  }
  return list.filter(Boolean);
}
export function findBrowser() {
  for (const p of browserCandidates()) { try { if (fs.statSync(p).isFile()) return p; } catch {} }
  throw new Error("没有找到 Edge/Chrome/Chromium。请设置 BROWSER_PATH 指向浏览器可执行文件。");
}
export async function freePort() {
  return await new Promise((resolve, reject) => {
    const s = net.createServer();
    s.once("error", reject);
    s.listen(0, "127.0.0.1", () => { const port = s.address().port; s.close(() => resolve(port)); });
  });
}
async function waitJson(url, timeout = 15000) {
  const end = Date.now() + timeout;
  while (Date.now() < end) {
    try { const r = await fetch(url); if (r.ok) return await r.json(); } catch {}
    await sleep(120);
  }
  throw new Error("浏览器调试端口没有就绪：" + url);
}
export async function launchBrowser({ offline = false } = {}) {
  const exe = findBrowser();
  const port = await freePort();
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), "paper-compare-browser-"));
  const args = [
    "--headless=new", "--disable-gpu", "--no-first-run", "--no-default-browser-check", "--disable-sync",
    "--disable-background-networking", "--disable-extensions", "--disable-component-update", "--hide-scrollbars",
    "--remote-debugging-port=" + port, "--remote-allow-origins=*", "--user-data-dir=" + profile, "--window-size=1440,1000"
  ];
  if (offline) args.push("--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1");
  args.push("about:blank");
  const child = spawn(exe, args, { stdio: "ignore", windowsHide: true });
  let exited = false; child.once("exit", () => { exited = true; });
  const version = await waitJson(`http://127.0.0.1:${port}/json/version`);
  const close = async () => {
    if (!exited) {
      if (process.platform === "win32") spawnSync("taskkill", ["/pid", String(child.pid), "/T", "/F"], { stdio: "ignore" });
      else { try { child.kill("SIGTERM"); } catch {} }
      await sleep(250);
    }
    for (let i = 0; i < 5; i++) {
      try { fs.rmSync(profile, { recursive: true, force: true }); break; } catch { await sleep(150); }
    }
  };
  return { exe, port, version, close };
}
export async function connect(port) {
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find(t => t.type === "page");
  if (!target) throw new Error("浏览器没有可用页面");
  const ws = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = () => reject(new Error("无法连接页面 DevTools")); });
  let seq = 0; const pending = new Map(); const listeners = new Map();
  ws.onmessage = ev => {
    const msg = JSON.parse(ev.data);
    if (msg.id) {
      const p = pending.get(msg.id); pending.delete(msg.id);
      if (!p) return;
      if (msg.error) p.reject(new Error(JSON.stringify(msg.error))); else p.resolve(msg.result);
    } else {
      for (const fn of listeners.get(msg.method) || []) fn(msg.params);
    }
  };
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const id = ++seq; pending.set(id, { resolve, reject }); ws.send(JSON.stringify({ id, method, params }));
  });
  const on = (method, fn) => { if (!listeners.has(method)) listeners.set(method, new Set()); listeners.get(method).add(fn); };
  const once = (method, timeout = 30000) => new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error(`等待 ${method} 超时`)), timeout);
    const fn = params => { clearTimeout(timer); listeners.get(method).delete(fn); resolve(params); };
    on(method, fn);
  });
  await send("Page.enable"); await send("Runtime.enable"); await send("Log.enable");
  const logs = [];
  on("Runtime.consoleAPICalled", p => logs.push(`[console.${p.type}] ${p.args.map(a => a.value ?? a.description).join(" ")}`));
  on("Runtime.exceptionThrown", p => logs.push(`[exception] ${p.exceptionDetails?.exception?.description ?? p.exceptionDetails?.text}`));
  on("Log.entryAdded", p => logs.push(`[log.${p.entry.level}] ${p.entry.text}`));
  const evaluate = async (expression, awaitPromise = true) => {
    const r = await send("Runtime.evaluate", { expression, awaitPromise, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description ?? r.exceptionDetails.text);
    return r.result?.value;
  };
  const goto = async (url, wait = 350) => {
    const loaded = once("Page.loadEventFired", 45000);
    await send("Page.navigate", { url }); await loaded; await sleep(wait);
  };
  return { send, once, on, evaluate, goto, sleep, logs, close: () => ws.close() };
}
export async function waitFor(page, expression, timeout = 30000, label = expression) {
  const end = Date.now() + timeout;
  let lastError;
  while (Date.now() < end) {
    try { if (await page.evaluate(expression)) return; } catch (err) { lastError = err; }
    await page.sleep(180);
  }
  throw new Error(`等待超时：${label}${lastError ? "（" + lastError.message + "）" : ""}`);
}
export async function startStatic(root) {
  const port = await freePort();
  const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".pdf": "application/pdf", ".png": "image/png", ".json": "application/json" };
  const server = http.createServer((req, res) => {
    const pathname = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    const rel = pathname === "/" ? "/index.html" : pathname;
    const file = path.resolve(root, "." + rel);
    if (!file.startsWith(path.resolve(root) + path.sep)) { res.writeHead(403); res.end("forbidden"); return; }
    fs.readFile(file, (err, data) => {
      if (err) { res.writeHead(404); res.end("not found"); return; }
      res.writeHead(200, { "Content-Type": mime[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
      res.end(data);
    });
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  return { url: `http://127.0.0.1:${port}`, close: () => new Promise(resolve => server.close(resolve)) };
}
