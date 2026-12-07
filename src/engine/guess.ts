// Reads the four answers off the accounts, so the examiner confirms them instead of typing them.
import { datesIn } from "./checks.ts";
import type { Page } from "./read.ts";
import type { Answers } from "./rules.ts";
import { sectionsOf, tableOf } from "./structure.ts";
import { anchors, blocks } from "./sums.ts";

const day = (iso: string, years: number, days: number) => { const d = new Date(`${iso}T00:00:00Z`); if (Number.isNaN(d.getTime())) return ""; d.setUTCDate(d.getUTCDate() + days); d.setUTCFullYear(d.getUTCFullYear() + years); return d.toISOString().slice(0, 10); };

export function guess(pages: Page[]): { kind: Answers["kind"]; start: string; end: string; income: number | null } {
  const read = pages.filter((p) => p.readable), text = read.flatMap((p) => p.lines.map((l) => l.text)).join(" ");
  const kind = /company limited by guarantee|(registered )?company (number|no)|companies act 2006/i.test(text) ? "company" : /charitable incorporated organisation|\bCIO\b/.test(text) ? "cio" : "unincorporated";
  const votes = new Map<string, number>();
  for (const m of text.matchAll(/\b(?:ended|ending|to|at)\b(?: on)?:? (.{0,24})/gi)) { const d = datesIn(m[1])[0]; if (d && d.at < 3) votes.set(d.iso, (votes.get(d.iso) ?? 0) + 1); }
  const end = [...votes].filter(([d]) => /-(28|29|30|31|05)$/.test(d)).sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? 1 : -1))[0]?.[0] ?? "";
  let start = end && day(end, -1, 1);
  if (end) {
    const span = [...text.matchAll(/\b(?:from|period) (.{0,24}?) to (.{0,24})/gi)].map((m) => [datesIn(m[1])[0]?.iso, datesIn(m[2])[0]?.iso]).find(([a, b]) => a && b === end);
    const months = /\b(six|seven|eight|nine|ten|eleven|thirteen|fourteen|fifteen|eighteen) months (ended|ending|to)\b/i.exec(text), n = months ? { six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, thirteen: 13, fourteen: 14, fifteen: 15, eighteen: 18 }[months[1].toLowerCase()]! : 0;
    if (span) start = span[0]!;
    else if (n) { const d = new Date(`${end}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + 1); d.setUTCMonth(d.getUTCMonth() - n); start = d.toISOString().slice(0, 10); }
  }
  let income: number | null = null;
  const secs = sectionsOf(read), act = secs.filter((s) => s.kind === "sofa").sort((a, b) => b.lines.length - a.lines.length)[0] ?? secs.filter((s) => s.kind === "rp").sort((a, b) => b.lines.length - a.lines.length)[0];
  if (act && end) {
    const t = tableOf(act, Number(end.slice(0, 4))), c = Math.max(0, t.cols.findIndex((x) => x.fund === "t" && x.year === "cur"));
    const parts = blocks(t).map((b) => anchors(b).inc?.v[c] ?? null); if (parts.every((x) => x !== null)) income = parts.reduce<number>((s, x) => s + x!, 0);
  }
  return { kind, start, end, income };
}
