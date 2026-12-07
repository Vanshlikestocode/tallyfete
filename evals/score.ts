// Scores the checks on a folder of invented accounts with one planted fault each.
// node evals/score.ts tuning | heldout [--write]
import { readFileSync, writeFileSync } from "node:fs";
import { getDocument } from "pdfjs-dist/legacy/build/pdf.mjs";
import { readPdf, type PdfDoc } from "../src/engine/read.ts";
import { check, type Finding } from "../src/engine/checks.ts";
import type { Answers } from "../src/engine/rules.ts";

type Entry = { file: string; charity: string; basis: string; answers: Answers; fault: string | null; where?: string };
const set = process.argv[2] ?? "tuning", dir = `evals/${set}`;
const man: Entry[] = JSON.parse(readFileSync(`${dir}/manifest.json`, "utf8"));
const strong = (f: Finding) => f.status === "missing" || f.status === "sums";
const per: Record<string, { planted: number; caught: number; hinted: number; missed: number; clean: number; alarms: number }> = {};
const row = (id: string) => (per[id] ??= { planted: 0, caught: 0, hinted: 0, missed: 0, clean: 0, alarms: 0 });
// A fault only counts as caught if the same point isn't raised on the clean version too.
const cleanSays = new Map<string, Set<string>>();
const key = (f: Finding) => `${f.id}|${f.status}|${f.say}`;
man.sort((a, b) => Number(!!a.fault) - Number(!!b.fault));
const docs: { id: string; charity: string; where: string; got: "caught" | "hinted" | "missed" }[] = [];
const alarmLog: string[] = [], missLog: string[] = [];
for (const e of man) {
  const doc = await getDocument({ data: new Uint8Array(readFileSync(`${dir}/pdf/${e.file}`)), verbosity: 0 }).promise;
  const r = check(await readPdf(doc as unknown as PdfDoc), e.answers);
  await doc.loadingTask.destroy();
  if (e.fault) {
    const mine = r.findings.filter((f) => f.id === e.fault && !cleanSays.get(e.charity)?.has(key(f))), x = row(e.fault);
    x.planted++;
    docs.push({ id: e.fault, charity: e.charity, where: e.where ?? "", got: mine.some(strong) ? "caught" : mine.some((f) => f.status === "unsure") ? "hinted" : "missed" });
    if (mine.some(strong)) x.caught++; else if (mine.some((f) => f.status === "unsure")) { x.hinted++; missLog.push(`hint  ${e.file} ${e.where ?? ""}`); } else { x.missed++; missLog.push(`MISS  ${e.file} ${e.where ?? ""} (${mine.map((f) => f.status)})`); }
  } else {
    cleanSays.set(e.charity, new Set(r.findings.map(key)));
    // False alarms are counted on clean accounts: anything flagged there is wrong.
    for (const id of new Set(r.findings.map((f) => f.id))) { const fs = r.findings.filter((f) => f.id === id); row(id).clean++; if (fs.some(strong)) { row(id).alarms++; alarmLog.push(`ALARM ${e.file} ${id}: ${fs.find(strong)!.say}`); } else if (fs.some((f) => f.status === "unsure")) alarmLog.push(`unsure ${e.file} ${id}: ${fs.find((f) => f.status === "unsure")!.say.slice(0, 120)}`); }
  }
}
const t = Object.values(per).reduce((s, x) => ({ planted: s.planted + x.planted, caught: s.caught + x.caught, hinted: s.hinted + x.hinted, missed: s.missed + x.missed, alarms: s.alarms + x.alarms, clean: s.clean + x.clean }), { planted: 0, caught: 0, hinted: 0, missed: 0, alarms: 0, clean: 0 });
console.log([...missLog, ...alarmLog].join("\n")); console.log(t, "clean documents", man.filter((e) => !e.fault).length);
if (process.argv.includes("--write")) writeFileSync(`${dir}/results.json`, JSON.stringify({ documents: man.length, charities: new Set(man.map((e) => e.charity)).size, cleanDocuments: man.filter((e) => !e.fault).length, total: t, per, docs, alarms: alarmLog.filter((a) => a.startsWith("ALARM")) }, null, 1));
