// How often the four answers are read off the accounts correctly. node evals/guess.ts dev
import { readFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdf, type PdfDoc } from "../src/engine/read.ts";
import { guess } from "../src/engine/guess.ts";
const set = process.argv[2] ?? "dev";
for (const e of JSON.parse(readFileSync(`evals/${set}/manifest.json`, "utf8")).filter((x: { fault: string | null }) => !x.fault)) {
  const g = guess(await readPdf((await getDocument({ data: new Uint8Array(readFileSync(`evals/${set}/pdf/${e.file}`)), verbosity: 0 }).promise) as unknown as PdfDoc));
  const bad = (["kind", "start", "end", "income"] as const).filter((k) => g[k] !== e.answers[k]); console.log(e.file, bad.length ? bad.map((k) => `${k}: ${g[k]} not ${e.answers[k]}`).join("; ") : "ok");
}
