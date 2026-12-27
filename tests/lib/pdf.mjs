// Build tiny, original two-paper PDF fixtures in memory. No third-party papers are distributed with this repo.
import fs from "node:fs";

const esc = s => String(s).replace(/\\/g, "\\\\").replace(/\(/g, "\\(").replace(/\)/g, "\\)");
function makePdf(pageLines) {
  const commands = [];
  for (const line of pageLines) commands.push(`BT /${line.font} ${line.size} Tf 72 ${line.y} Td (${esc(line.text)}) Tj ET`);
  const stream = commands.join("\n") + "\n";
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    "<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
    "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>",
    `<< /Length ${Buffer.byteLength(stream, "latin1")} >>\nstream\n${stream}endstream`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>",
    "<< /Type /Font /Subtype /Type1 /BaseFont /Times-Roman >>"
  ];
  let out = "%PDF-1.4\n";
  const offsets = [0];
  objects.forEach((obj, i) => { offsets.push(Buffer.byteLength(out, "latin1")); out += `${i + 1} 0 obj\n${obj}\nendobj\n`; });
  const xref = Buffer.byteLength(out, "latin1");
  out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) out += String(offsets[i]).padStart(10, "0") + " 00000 n \n";
  out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return Buffer.from(out, "latin1");
}
export function makeFixtures(dir) {
  fs.mkdirSync(dir, { recursive: true });
  const alpha = makePdf([
    { font: "F1", size: 18, y: 760, text: "Synthetic Alpha: Attention Based Sequence Model" },
    { font: "F2", size: 10, y: 715, text: "Abstract" },
    { font: "F2", size: 10, y: 695, text: "This synthetic paper studies a compact attention model for sequence tasks." },
    { font: "F2", size: 10, y: 680, text: "We introduce a state-of-the-art encoder architecture with shared training signals." },
    { font: "F2", size: 10, y: 665, text: "Experiments show accurate results while using limited compute." },
    { font: "F2", size: 10, y: 596, text: "1 Introduction" },
    { font: "F2", size: 10, y: 574, text: "The model uses self-attention and an encoder stack for local PDF parsing tests." },
    { font: "F2", size: 10, y: 558, text: "This body paragraph is synthetic and is not a real research claim." }
  ]);
  const beta = makePdf([
    { font: "F1", size: 18, y: 760, text: "Synthetic Beta: A Language Model with Shared Architecture" },
    { font: "F2", size: 10, y: 715, text: "Abstract" },
    { font: "F2", size: 10, y: 695, text: "We present a language representation model built on the transformer architecture." },
    { font: "F2", size: 10, y: 680, text: "The model reports state-of-the-art results on sequence tasks." },
    { font: "F2", size: 10, y: 665, text: "Its encoder is simple to pre-train and fine-tune." },
    { font: "F2", size: 10, y: 596, text: "1 Introduction" },
    { font: "F2", size: 10, y: 574, text: "This synthetic body paragraph exists only to exercise PDF paragraph extraction." }
  ]);
  const a = `${dir}/synthetic-alpha.pdf`, b = `${dir}/synthetic-beta.pdf`;
  fs.writeFileSync(a, alpha); fs.writeFileSync(b, beta);
  return { alpha: a, beta: b };
}
