// Dump CV text the same way the browser does (pdf.js, lines grouped by y). Usage: node scripts/cv-text.mjs <pdf>
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readFileSync } from "node:fs";
const doc = await getDocument({ data: new Uint8Array(readFileSync(process.argv[2])) }).promise;
const out = [], links = [];
for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const { items } = await page.getTextContent();
  const rows = new Map();
  for (const it of items) { if (!it.str?.trim()) continue; const y = Math.round(it.transform[5] / 2) * 2; (rows.get(y) ?? rows.set(y, []).get(y)).push(it); }
  for (const y of [...rows.keys()].sort((a, b) => b - a)) out.push(rows.get(y).sort((a, b) => a.transform[4] - b.transform[4]).map((it) => it.str).join(" "));
  for (const a of await page.getAnnotations()) if (a.url) links.push(a.url);
}
console.log(JSON.stringify({ text: out.join("\n"), links }));
