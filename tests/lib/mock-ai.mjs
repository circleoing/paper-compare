// Local OpenAI-compatible mock, used only by offline tests. It validates the protocol and citation checks, not a real model's quality.
import http from "node:http";
import { freePort } from "./browser.mjs";

export async function startMockAI() {
  const port = await freePort();
  const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization,content-type", "Access-Control-Allow-Methods": "POST,OPTIONS" };
  const server = http.createServer((req, res) => {
    if (req.method === "OPTIONS") { res.writeHead(204, cors); res.end(); return; }
    if (req.method !== "POST" || !req.url.endsWith("/chat/completions")) { res.writeHead(404, cors); res.end("not found"); return; }
    let body = ""; req.on("data", c => body += c);
    req.on("end", () => {
      const prompt = (JSON.parse(body).messages || []).map(m => m.content || "").join("\n");
      const counts = {}; for (const m of prompt.matchAll(/^([A-E])(\d+)\. /gm)) counts[m[1]] = Math.max(counts[m[1]] || 0, +m[2]);
      let content;
      if (prompt.includes("忠实翻译") || prompt.includes('"translations"')) {
        content = JSON.stringify({ papers: Object.keys(counts).map(id => ({ id, translations: Array.from({ length: counts[id] }, (_, i) => `AI译文：论文 ${id} 第 ${i + 1} 句。`) })) });
      } else {
        content = JSON.stringify({
          conclusions: [
            { text: "两篇摘要都强调编码器架构，并报告了 state-of-the-art 结果。", evidence: ["A2", "B2"], level: "strong", reason: "两篇的对应句都直接陈述了这一点" },
            { text: "只有 A 明确报告使用有限算力，B 摘要没有报告算力数据。", evidence: ["A3"], level: "weak", reason: "B 摘要未出现算力信息，属于缺失而非否定" },
            { text: "A 摘要强调 attention，B 摘要强调 language representation。", evidence: ["A1", "B1"], level: "weak", reason: "两篇各自的原句可以核对" },
            { text: "两篇都报告了 GLUE 准确率。", evidence: ["A99", "Z1"], level: "strong", reason: "这个无效引用应被校验拦下" }
          ],
          papers: [{ id: "A", oneline: "AI：A 研究基于注意力的序列模型。" }, { id: "B", oneline: "AI：B 研究共享架构的语言表示模型。" }],
          terms: [{ term: "Attention", definition: "让模型按相关性聚合序列信息的机制。", refs: ["A1"] }, { term: "Encoder", definition: "把输入序列编码为表示的模型组件。", refs: ["A2", "B1"] }]
        });
      }
      res.writeHead(200, { ...cors, "Content-Type": "application/json" });
      res.end(JSON.stringify({ choices: [{ message: { role: "assistant", content } }] }));
    });
  });
  await new Promise(resolve => server.listen(port, "127.0.0.1", resolve));
  return { base: `http://127.0.0.1:${port}/v1`, close: () => new Promise(resolve => server.close(resolve)) };
}
