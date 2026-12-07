import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdf, type PdfDoc } from "../src/engine/read.ts";
import { sectionsOf, tableOf } from "../src/engine/structure.ts";
const doc = await getDocument({ data: new Uint8Array(readFileSync(process.argv[2])), verbosity: 0 }).promise;
const secs = sectionsOf(await readPdf(doc as unknown as PdfDoc)), want = process.argv[3];
for (const s of secs) {
  if (want === "text") { console.log(`\n## ${s.kind}`); for (const l of s.lines) console.log(`p${l.page} ${l.cells.map((c) => `${c.text}`).join(" | ")}`); continue; }
  console.log(`## ${s.kind} ${s.lines.length} p${s.lines[0]?.page}: ${s.lines[0]?.text.slice(0, 70)}`);
  if (["rp", "sal", "sofa", "bs"].includes(s.kind)) { const t = tableOf(s, Number(process.argv[3] ?? 2026)); console.log("clean", t.clean, t.cols.map((c) => `${Math.round(c.x)}${c.fund}${c.year[0]}`).join(" ")); for (const l of s.lines) { const r = t.rows.find((x) => x.line === l); console.log(r ? `   ${r.label} {${r.note ?? ""}} ${r.v.join(" | ")}` : `   # ${l.cells.map((c) => `${c.text}@${Math.round(c.x1)}`).join(" | ").slice(0, 150)}`); } }
}
