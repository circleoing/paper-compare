// Regenerate README screenshots against the offline build. Run with: npm run docs:screenshots
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { launchBrowser, connect, startStatic, waitFor } from "./lib/browser.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "docs/screenshots");
fs.mkdirSync(out, { recursive: true });
const server = await startStatic(root);
const browser = await launchBrowser({ offline: true });
const page = await connect(browser.port);
const shot = async name => {
  const r = await page.send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
  fs.writeFileSync(path.join(out, name), Buffer.from(r.data, "base64"));
};
try {
  const url = `${server.url}/index.html`;
  await page.send("Emulation.setDeviceMetricsOverride", { width: 1440, height: 1000, deviceScaleFactor: 1, mobile: false });
  await page.goto(url, 800);
  await page.evaluate(`localStorage.clear()`);
  await page.goto(url, 700);
  await waitFor(page, `document.querySelectorAll('.paper-card').length===2 && !document.body.innerText.includes('页面初始化失败')`, 10000);
  await shot("desktop.png");
  await page.evaluate(`document.documentElement.style.scrollBehavior='auto'`);
  for (let i = 0; i < 2; i++) {
    await page.evaluate(`(()=>{const s=document.querySelector('#conclusionsSection');scrollTo(0, s.getBoundingClientRect().top + scrollY - 78);})()`);
    await page.sleep(450);
  }
  await shot("evidence.png");
  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(url, 700);
  await shot("mobile.png");
  await page.evaluate(`document.documentElement.style.scrollBehavior='auto'; const s=document.querySelector('.toolbar'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 6);`);
  await page.sleep(200);
  await page.evaluate(`document.querySelector('.menu-trigger').click()`);
  await page.sleep(180);
  await shot("mobile-toolbar.png");
  console.log("screenshots written to docs/screenshots");
} finally {
  page.close();
  await browser.close();
  await server.close();
}
