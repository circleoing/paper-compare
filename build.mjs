import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import { fileURLToPath } from "node:url";

const root = path.dirname(fileURLToPath(import.meta.url));
const read = file => fs.readFileSync(path.join(root, file), "utf8");
const jsDir = path.join(root, "src/js");
const jsFiles = fs.readdirSync(jsDir).filter(f => f.endsWith(".js")).sort();
const app = jsFiles.map(f => fs.readFileSync(path.join(jsDir, f), "utf8")).join("\n\n");
new vm.Script(app, { filename: "app.js" });
const css = read("src/style.css");
const vendor = read("vendor/pdf.min.js");
const worker = read("vendor/pdf.worker.min.js");
for (const [name, text] of [["app.js", app], ["pdf.min.js", vendor], ["pdf.worker.min.js", worker]]) {
  if (/<\/script/i.test(text)) throw new Error(`${name} contains a closing script tag`);
}
const page = read("src/template.html")
  .replace("/*__CSS__*/", () => css)
  .replace("/*__PDFJS__*/", () => vendor)
  .replace("/*__PDFWORKER__*/", () => worker)
  .replace("/*__APPJS__*/", () => app);
if (/\/\*__[A-Z]+__\*\//.test(page)) throw new Error("Unreplaced placeholder");
const target = process.argv[2] || path.join(root, "index.html");
fs.writeFileSync(target, page, "utf8");
console.log(JSON.stringify({ target, bytes: Buffer.byteLength(page), jsFiles }));
