// Runs the real checks on the demo accounts and saves one statement, with its ticks, for the home page.
import { readFileSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdf, type PdfDoc } from "../src/engine/read.ts";
import { check } from "../src/engine/checks.ts";
import { sectionsOf, tableOf } from "../src/engine/structure.ts";
import type { Answers } from "../src/engine/rules.ts";
const answers: Answers = JSON.parse(readFileSync("src/demo.json", "utf8")).rp;
const doc = await getDocument({ data: new Uint8Array(readFileSync("public/demo/rp.pdf")), verbosity: 0 }).promise;
const pages = await readPdf(doc as unknown as PdfDoc), r = check(pages, answers);
const t = tableOf(sectionsOf(pages).find((s) => s.kind === "rp")!, 2026);
const state = (y: number, page: number, x1?: number) => { const m = r.marks.filter((k) => k.page === page && k.y === y && k.x1 === x1); return m.some((k) => !k.ok) ? "bad" : m.length ? "ok" : ""; };
writeFileSync("src/hero.json", JSON.stringify({ sums: r.marks.length, problem: r.findings.find((f) => f.id === "cast" && f.status === "sums")?.say, rows: t.rows.map((x) => ({ label: x.label, v: x.v, m: x.v.map((_, i) => state(x.line.y, x.line.page, x.marks[i]?.x1)) })) }, null, 1));
for (const f of r.findings) if (f.status !== "seen") console.log(f.status, f.id, f.say);
