import { describe, expect, it } from "vitest";
import { check, datesIn } from "../src/engine/checks";
import { amount, isReadable, linesOf, type Item, type Page } from "../src/engine/read";
import { problems, profile, type Answers } from "../src/engine/rules";
import { tableOf } from "../src/engine/structure";
import { checkTable } from "../src/engine/sums";

const A: Answers = { kind: "unincorporated", start: "2025-04-01", end: "2026-03-31", income: 50_000 };
/** A page from rows of [text, right-or-left x] cells, 14 units apart. */
const items = (rows: [string, number][][]): Item[] => rows.flatMap((r, i) => r.map(([str, x]) => ({ str, x: /^[(£\d-]/.test(str) ? x - str.length * 5 : x, y: 60 + i * 14, w: str.length * 5, h: 10 })));
const page = (n: number, rows: [string, number][][]): Page => { const lines = linesOf(items(rows), n); return { n, width: 595, height: 842, lines, readable: isReadable(lines) }; };
const rp = (total = "300", close = "400"): Page => page(1, [
  [["Receipts and Payments Account", 50]], [["for the year ended 31 March 2026", 50]], [["2026", 320], ["2025", 420]],
  [["Donations", 50], ["100", 320], ["90", 420]], [["Grants", 50], ["400", 320], ["300", 420]], [["Total receipts", 50], ["500", 320], ["390", 420]],
  [["Rent of the hall", 50], ["200", 320], ["150", 420]], [["Materials", 50], ["100", 320], ["140", 420]], [["Total payments", 50], [total, 320], ["290", 420]],
  [["Net receipts", 50], ["200", 320], ["100", 420]], [["Cash funds brought forward", 50], ["200", 320], ["100", 420]], [["Cash funds carried forward", 50], [close, 320], ["200", 420]],
]);

describe("amounts", () => {
  it.each([["1,234", 1234], ["£1,234.50", 1234.5], ["(1,234)", -1234], ["(£56)", -56], ["-", 0], ["-12", -12], ["nil", 0]])("%s", (s, v) => expect(amount(s)).toBe(v));
  it.each(["", "abc", "31/03/2026", "1,23", "12%", "£", "Note 3"])("rejects %s", (s) => expect(amount(s)).toBeNull());
});

describe("rules by date", () => {
  it("uses the old limits up to 29 September 2026", () => expect(profile({ ...A, end: "2026-09-29", income: 300_000 })).toMatchObject({ mustAccrue: true, qualified: true, needsExam: 25_000 }));
  it("uses the new limits from 30 September 2026", () => expect(profile({ ...A, end: "2026-09-30", income: 300_000 })).toMatchObject({ mustAccrue: false, qualified: false, needsExam: 40_000 }));
  it("treats a limit as 'over', not 'at'", () => { expect(profile({ ...A, income: 250_000 }).mustAccrue).toBe(false); expect(profile({ ...A, income: 250_000.01 }).mustAccrue).toBe(true); });
  it("always makes companies accrue", () => expect(profile({ ...A, kind: "company", income: 1 }).mustAccrue).toBe(true));
  it("picks the SORP by the start of the year", () => { expect(profile({ ...A, start: "2025-12-31", end: "2026-12-30" }).sorp).toBe(2019); expect(profile({ ...A, start: "2026-01-01", end: "2026-12-31" }).sorp).toBe(2026); });
  it("needs an audit for big assets only above the middle limit", () => { expect(profile({ ...A, income: 260_000, bigAssets: true }).auditLikely).toBe(true); expect(profile({ ...A, income: 200_000, bigAssets: true }).auditLikely).toBe(false); });
  it("rejects bad answers", () => {
    expect(problems({ ...A, end: "2025-01-01" })).toHaveLength(1); expect(problems({ ...A, start: "" })).toHaveLength(1);
    expect(problems({ ...A, income: NaN })).toHaveLength(1); expect(problems({ ...A, income: -5 })).toHaveLength(1); expect(problems(A)).toEqual([]);
  });
});

it("reads dates in several styles", () => expect(datesIn("31st March 2026, 1/4/26, 02.05.2026 and 31 Sept 2026 or 45/13/2026").map((d) => d.iso)).toEqual(["2026-03-31", "2026-04-01", "2026-05-02", "2026-09-31"]));

describe("sums", () => {
  const bad = (p: Page) => checkTable(tableOf({ kind: "rp", lines: p.lines }, 2026)).filter((s) => !s.ok).map((s) => s.id);
  it("says nothing when everything agrees", () => expect(bad(rp())).toEqual([]));
  it("catches a wrong total", () => expect(bad(rp("310"))).toContain("cast"));
  it("catches a wrong closing balance", () => expect(bad(rp("300", "450"))).toEqual(["roll"]));
  it("allows £1 of rounding", () => expect(bad(rp("301", "401"))).toEqual([]));
});

describe("sums: awkward layouts", () => {
  const bad = (kind: "rp" | "bs", rows: [string, number | null][]) => { const p = page(1, rows.map(([l, v]) => v === null ? [[l, 50]] : [[l, 50], [v.toLocaleString("en-GB"), 320]])); return checkTable(tableOf({ kind, lines: p.lines }, 2026)).filter((s) => !s.ok).map((s) => s.id); };
  it("accepts a nil sub-total for an empty section", () => expect(bad("rp", [["Donations", 100], ["Grants", 400], ["Sub total", 500], ["Sub total", 0], ["Total receipts", 500]])).toEqual([]));
  it("doesn't count fixed assets as current assets", () => expect(bad("bs", [["Fixed assets", 1000], ["Debtors", 300], ["Cash at bank", 450], ["Total current assets", 750]])).toEqual([]));
  it("doesn't let part of a list explain a wrong total", () => expect(bad("rp", [["Donations", 100], ["Grants", 400], ["Fees", 30], ["Total receipts", 430]])).toContain("cast"));
  it("reads a deficit without brackets as a deficit", () => expect(bad("rp", [["Donations", 100], ["Grants", 400], ["Total receipts", 500], ["Rent", 400], ["Materials", 300], ["Total payments", 700], ["Deficit for the year", 200], ["Cash funds brought forward", 900], ["Cash funds carried forward", 700]])).toEqual([]));
});

describe("whole documents", () => {
  const st = (pages: Page[], id: string, a = A) => check(pages, a).findings.filter((f) => f.id === id).map((f) => f.status);
  it("doesn't take the year end as the date of signing", () => {
    const sign = (d: string) => { const p = rp(); p.lines.push(...page(1, [...Array(14).fill([]), [["Signed on behalf of the trustees by A Person, Chair", 50]], [[d, 50]]]).lines); return st([p], "sign-accounts"); };
    expect(sign("Accounts to 31 March 2026")).toEqual(["missing"]);
    expect(sign("12 June 2026")).toEqual(["seen"]);
  });
  it("doesn't mistake a bracketed note reference for a placeholder", () => {
    const left = (t: string) => check([rp(), page(2, [[[t, 50]]])], A).findings.filter((f) => /placeholder|left in|template/i.test(f.id + f.title)).map((f) => f.status);
    expect(left("Grants are explained further [Note 5] below")).not.toContain("missing");
  });
  it("flags a company using receipts and payments", () => expect(st([rp()], "basis", { ...A, kind: "company" })).toEqual(["sums"]));
  it("never says missing when a page couldn't be read", () => {
    const blank: Page = { n: 2, width: 595, height: 842, lines: [], readable: false };
    expect(st([rp()], "ier")).toEqual(["missing"]); expect(st([rp(), blank], "ier")).toEqual(["unsure"]);
  });
  it("survives hostile text", () => {
    for (const s of ["", "(", "£".repeat(5000), "a ".repeat(30_000), "reserves ".repeat(5000), "trustees ".repeat(5000), "1 ".repeat(5000), "year ended ".repeat(3000), "signed ".repeat(4000)]) {
      const lines = linesOf([{ str: s, x: 0, y: 0, w: 500, h: 10 }, { str: "the charity total", x: 0, y: 30, w: 90, h: 10 }], 1), t = Date.now();
      expect(() => check([{ n: 1, width: 595, height: 842, lines, readable: true }], A)).not.toThrow();
      expect(Date.now() - t, s.slice(0, 20)).toBeLessThan(2500);
    }
    expect(() => check([], A)).not.toThrow();
  });
  it("never claims compliance or gives an opinion", () => {
    for (const f of check([rp()], A).findings) expect(`${f.title} ${f.say}`).not.toMatch(/\bcompliant|complies|\bpass(es|ed)?\b/i);
  });
});
