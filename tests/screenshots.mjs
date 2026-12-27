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
  await waitFor(page, `document.querySelectorAll('.paper-card').length===2 && document.querySelectorAll('.citem').length>=8 && !document.body.innerText.includes('页面初始化失败')`, 10000);
  await shot("desktop.png");

  await page.evaluate(`document.documentElement.style.scrollBehavior='auto'`);
  await page.evaluate(`(()=>{const s=document.querySelector('#conclusionsSection'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 66);})()`);
  await page.sleep(300);
  await shot("evidence.png");

  // Click the second conclusion: land on its first source sentence with the context bar visible.
  await page.evaluate(`document.querySelectorAll('[data-activate]')[1].click()`);
  await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=100 && r.top<innerHeight-80;})()`, 6000);
  await waitFor(page, `!!document.querySelector('#evidenceThread .thread-node.is-active')`, 4000);
  await page.sleep(350);
  await shot("jump.png");

  await page.evaluate(`scrollTo(0,0); document.querySelector('#btnTheme').click()`);
  await page.sleep(300);
  await shot("dark.png");
  await page.evaluate(`document.querySelector('#btnTheme').click()`);
  await page.sleep(200);

  await page.send("Emulation.setDeviceMetricsOverride", { width: 390, height: 844, deviceScaleFactor: 2, mobile: true });
  await page.goto(url, 700);
  await page.sleep(250);
  await shot("mobile.png");
  await page.evaluate(`document.documentElement.style.scrollBehavior='auto'; const s=document.querySelector('.toolbar'); scrollTo(0, s.getBoundingClientRect().top + scrollY - 6);`);
  await page.sleep(200);
  await page.evaluate(`document.querySelector('.menu-trigger').click()`);
  await page.sleep(180);
  await shot("mobile-toolbar.png");
  await page.evaluate(`document.querySelector('.menu-trigger').click(); document.documentElement.style.scrollBehavior='auto'; scrollTo(0, document.querySelector('#conclusionsSection').getBoundingClientRect().top + scrollY - 112);`);
  await page.sleep(200);
  await page.evaluate(`document.querySelectorAll('[data-activate]')[1].click()`);
  await waitFor(page, `(()=>{const el=document.querySelector('#papers .sentence.is-focus');if(!el)return false;const r=el.getBoundingClientRect();return r.top>=94 && r.top<innerHeight-80;})()`, 6000);
  await waitFor(page, `!!document.querySelector('#evidenceThread .thread-node.is-active')`, 4000);
  await page.sleep(350);
  await shot("mobile-jump.png");
  console.log("screenshots written to docs/screenshots");
} finally {
  page.close();
  await browser.close();
  await server.close();
}
