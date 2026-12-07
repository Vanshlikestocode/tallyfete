import { amount, type Line, type Page } from "./read.ts";

export type Kind = "tar" | "ier" | "audit" | "rp" | "sal" | "sofa" | "bs" | "notes" | "front";
export type Section = { kind: Kind; lines: Line[] };
export type Fund = "u" | "r" | "e" | "t";
export type Col = { x: number; fund: Fund; year: "cur" | "prior" };
export type Row = { label: string; note: number | null; v: (number | null)[]; line: Line; marks: { x0: number; x1: number }[] };
export type Table = { cols: Col[]; rows: Row[]; clean: boolean; pence: boolean; kind: Kind; lines: Line[] };

const HEADINGS: [Kind, RegExp][] = [
  ["ier", /independent examiner'?s?'? (report|statement)|report of (the|an) independent examiner|examiner'?s'? report|^independent examination( report)?$/i],
  ["audit", /auditor'?s?'? report/i],
  ["sal", /statement of (the )?assets (and|&) liabilities|^(section b )?assets (and|&) liabilities|\bassets (and|&) liabilities (as )?at\b|^what (we|the \w+) (owns?|have|has)\b.*\bowes?\b/i],
  ["sofa", /statement of financial activit/i],
  ["bs", /^balance sheet\b|\bbalance sheet (as )?at\b/i],
  ["notes", /^notes\b.{0,12}\b(to|forming|on)\b.*(accounts|statements)|^notes$|^notes to /i],
  ["rp", /receipts? (and|&) payments?\b|^statement of receipts/i],
  ["tar", /(trustees?'?s?'?|annual|committee'?s?)( annual)? report|report of the (trustees|management committee|directors)/i],
];

function headingKind(l: Line): Kind | null {
  const t = l.text.replace(/^(section [a-z]|\d+\.?)\s+/i, "");
  if (t.length > 120 || /[.;,]$/.test(t) || !/^[A-Z"(]/.test(t) || l.cells.filter((c) => amount(c.text) !== null).length > 1) return null;
  // A sentence that happens to fit on one line isn't a heading.
  if (!/^what we own\b/i.test(t) && /\b(is|are|was|were|have|has|you|we|I|should|must|which|basis)\b/.test(t)) return null;
  const k = HEADINGS.find(([, re]) => re.test(t))?.[0] ?? null;
  // Last year's statement, repeated in full, belongs to the notes.
  return k === "sofa" && /\b(last|prior|previous|comparative)\b/i.test(t) ? null : k;
}
const STATEMENT = new Set<Kind>(["rp", "sal", "sofa", "bs"]);

const numeric = (l: Line) => l.cells.length > 1 && l.cells.slice(1).some((c) => amount(c.text) !== null && /\d/.test(c.text));

export function sectionsOf(pages: Page[]): Section[] {
  const key = (l: Line) => l.text.replace(/\d+/g, "#").toLowerCase();
  const seenOn = new Map<string, Set<number>>();
  for (const p of pages) for (const l of p.lines) (seenOn.get(key(l)) ?? seenOn.set(key(l), new Set()).get(key(l))!).add(l.page);
  const first = new Set<string>();
  let cur: Section = { kind: "front", lines: [] };
  const out = [cur];
  for (const p of pages) {
    const kinds = new Set(p.lines.map(headingKind).filter(Boolean));
    const contents = kinds.size >= 3 && p.lines.some((l) => /^(contents|index)\b/i.test(l.text));
    for (const l of p.lines) {
      let k = contents ? null : headingKind(l);
      // Running headers: only their first appearance can open a section.
      if (k && (seenOn.get(key(l))?.size ?? 0) >= 3) { if (first.has(key(l))) k = null; first.add(key(l)); }
      // A numbered heading inside the notes is a note, whatever it's called.
      if (k && (STATEMENT.has(k) || k === "ier") && cur.kind === "notes" && /^(note )?\d/i.test(l.text)) k = null;
      if (k && k !== cur.kind) { cur = { kind: k, lines: [] }; out.push(cur); }
      cur.lines.push(l);
    }
  }
  // A statement heading with no figures under it was only a mention: fold it back.
  const merged: Section[] = [];
  for (const s of out) {
    const weak = STATEMENT.has(s.kind) && s.lines.filter(numeric).length < (s.kind === "sal" ? 1 : 3);
    const prev = merged.at(-1);
    if (prev && (weak || prev.kind === s.kind)) prev.lines.push(...s.lines); else merged.push({ ...s });
  }
  return merged;
}

export const textOf = (lines: Line[]) => lines.map((l) => l.text).join(" ").replace(/ {2,}/g, " ");

/** Reads the figures in a statement into columns. `clean` is false when alignment was doubtful. */
export function tableOf(sec: Section, endYear: number): Table {
  const { lines } = sec;
  type Raw = { line: Line; label: string; nums: { v: number; x0: number; x1: number; raw: string }[] };
  const raws: Raw[] = [];
  const header: Line[] = [];
  const yearish = (c: string) => /^(19|20)\d\d$/.test(c);
  for (const l of lines) {
    const cells = l.cells, nums: Raw["nums"] = [];
    let i = cells.length;
    while (i > 0) {
      const c = cells[i - 1], v = amount(c.text);
      if (v === null) { if (/^£$/.test(c.text) && nums.length) { i--; continue; } break; }
      nums.unshift({ v, x0: c.x0, x1: c.x1, raw: c.text }); i--;
    }
    const label = cells.slice(0, i).map((c) => c.text).join(" ").replace(/(\s?[.…_]){3,}/g, "").trim();
    const heady = nums.length > 0 && nums.every((n) => yearish(n.raw)) || /\b(unrestricted|restricted|endowment|total)\b.*\b(funds?|total|unrestricted|restricted)\b/i.test(l.text) && !nums.length;
    if (nums.length && !heady && !(nums.length === 1 && /^(page|\d*)$/i.test(label) && nums[0].v < 200 && !/,/.test(nums[0].raw))) {
      // A bare dash inside prose isn't a figure.
      if (nums.every((n) => !/\d/.test(n.raw)) && label.length > 60) continue;
      raws.push({ line: l, label, nums });
    } else header.push(l);
  }
  // Labels that wrap sit on lines of their own, above or below the figures.
  const at = new Map(lines.map((l, i) => [l, i])), rawLines = new Set(raws.map((r) => r.line));
  const bit = (i: number, r: Raw) => { const l = lines[i]; return l && l.page === r.line.page && !rawLines.has(l) && l.cells.length === 1 && Math.abs(l.y - r.line.y) < 1.7 * l.h && l.x0 < r.nums[0].x0 - 40 ? l.text : ""; };
  for (const r of raws) {
    const i = at.get(r.line)!;
    if (!r.label) r.label = `${bit(i - 1, r)} ${bit(i + 1, r)}`.trim();
    else {
      if (/^[a-z(]/.test(r.label)) r.label = `${bit(i - 1, r)} ${r.label}`.trim();
      const nx = bit(i + 1, r); if (/^[a-z(]/.test(nx)) r.label += ` ${nx}`;
    }
  }
  const edges = raws.flatMap((r) => r.nums.map((n) => n.x1)).sort((a, b) => a - b);
  const clusters: { x: number; n: number; lo: number; hi: number }[] = [];
  for (const x of edges) {
    const c = clusters.at(-1);
    if (c && x - c.hi < 9) { c.x = (c.x * c.n + x) / (c.n + 1); c.n++; c.hi = x; } else clusters.push({ x, n: 1, lo: x, hi: x });
  }
  const min = Math.max(2, raws.length * 0.12);
  let xs = clusters.filter((c) => c.n >= min).map((c) => c.x);
  const near = (x: number) => { let b = -1, d = 1e9; xs.forEach((c, i) => { if (Math.abs(c - x) < d) { d = Math.abs(c - x); b = i; } }); return d < 24 ? b : -1; };

  // Note column: leftmost, small whole numbers only, with money columns to its right.
  let noteX: number | null = null;
  for (const at of [xs[0], xs.at(-1)!]) {
    if (xs.length < 2 || noteX !== null) break;
    const vals = raws.flatMap((r) => r.nums.filter((n) => Math.abs(n.x1 - at) < 24)).map((n) => n.raw);
    const headed = header.some((l) => l.cells.some((c) => /^notes?$/i.test(c.text) && Math.abs(c.x1 - at) < 45));
    if (vals.length && vals.every((r) => /^\d{1,2}$|^-$/.test(r)) && (headed || at === xs[0] && vals.every((r) => Number(r) <= 30))) { noteX = at; xs = xs.filter((x) => x !== at); }
  }
  let bad = 0;
  const rows: Row[] = [];
  for (const r of raws) {
    const v: (number | null)[] = xs.map(() => null); let note: number | null = null; const marks: Row["marks"] = [];
    let used = 0;
    for (const n of r.nums) {
      if (noteX !== null && Math.abs(n.x1 - noteX) < 24 || (noteX === null && /^\d{1,2}$/.test(n.raw) && near(n.x1) < 0)) { note = Number(n.raw) || null; continue; }
      const k = near(n.x1);
      if (k < 0 || v[k] !== null) { bad++; continue; }
      v[k] = n.v; marks[k] = { x0: n.x0, x1: n.x1 }; used++;
    }
    if (used) rows.push({ label: r.label, note, v, line: r.line, marks });
  }
  // A balance sheet often uses an inner and an outer column for each year. No line uses both, so fold them together.
  if (sec.kind === "bs") for (let k = 0; xs.length > 2 && k < xs.length - 1; k++) {
    if (rows.some((r) => r.v[k] !== null && r.v[k + 1] !== null)) continue;
    for (const r of rows) { r.v[k] ??= r.v[k + 1]; r.marks[k] ??= r.marks[k + 1]; r.v.splice(k + 1, 1); r.marks.splice(k + 1, 1); }
    xs[k] = xs[k + 1]; xs = xs.filter((_, q) => q !== k + 1);
  }

  // Words above the first figures, placed by position: "Unrestricted Restricted" can be one run of text.
  const firstRow = rows.length ? lines.indexOf(rows[0].line) : 0;
  const top = lines.slice(Math.max(0, firstRow - 12), firstRow + 1).filter((l) => header.includes(l));
  const words = top.flatMap((l) => l.cells).filter((c) => c.x1 - c.x0 < 170).flatMap((c) => {
    const per = (c.x1 - c.x0) / c.text.length;
    return [...c.text.matchAll(/\S+/g)].map((m) => ({ t: m[0].toLowerCase(), x0: c.x0 + m.index * per, x1: c.x0 + (m.index + m[0].length) * per }));
  });
  const funds: Fund[] = xs.map((x, i) => {
    const left = i ? (xs[i - 1] + x) / 2 - 18 : x - 80, right = i < xs.length - 1 ? (x + xs[i + 1]) / 2 : x + 60;
    const w = words.filter((c) => { const mid = (c.x0 + c.x1) / 2; return Math.abs(c.x1 - x) < 14 || mid > left && mid < right && mid > x - 80; }).map((c) => c.t).join(" ");
    return /total/.test(w) ? "t" : /unrestricted|general|designated/.test(w) ? "u" : /restricted/.test(w) ? "r" : /endow/.test(w) ? "e" : "t";
  });
  // The figures themselves say which column is a total, and that beats the headings.
  for (let t = xs.length - 1; t >= 2; t--) for (let a = 0; a <= t - 2; a++) {
    const use = rows.filter((r) => r.v[t] !== null && r.v.slice(a, t).some((x) => x !== null));
    const fits = use.filter((r) => Math.abs(r.v.slice(a, t).reduce<number>((n, x) => n + (x ?? 0), 0) - r.v[t]!) <= 2);
    if (use.length < 4 || fits.length < use.length * 0.75 || !fits.some((r) => r.v.slice(a, t).filter(Boolean).length > 1)) continue;
    funds[t] = "t";
    for (let k = a; k < t; k++) if (funds[k] === "t") funds[k] = k === a ? "u" : "r";
    t = a; break;
  }
  // Fund columns and the total after them are one year; a total alone is another.
  const unit: number[] = []; let u = 0;
  funds.forEach((f, i) => { if (i && funds[i - 1] === "t") u++; unit.push(u); });
  const yearOf = (t: string) => { const m = /(?:^|\D)(20\d\d)\s?[-/]\s?(?:20)?(\d\d)$/.exec(t); if (m) return 2000 + Number(m[2]); const d = /\d{1,2}[./]\d{1,2}[./](?:20)?(\d\d)$/.exec(t); if (d) return 2000 + Number(d[1]); const y = /(20\d\d)/.exec(t); return y ? Number(y[1]) : /^(last|prior|previous)$/.test(t) ? endYear - 1 : null; };
  const edge = xs.length ? xs[0] - 70 : 0;
  const years = top.filter((l) => !headingKind(l)).flatMap((l) => l.cells).filter((c) => c.text.length < 34 && c.x1 > edge).flatMap((c) => { const per = (c.x1 - c.x0) / c.text.length; return [...c.text.replace(/,/g, " ").matchAll(/\S+/g)].map((m) => ({ x: c.x0 + (m.index + m[0].length) * per, y: yearOf(m[0].toLowerCase()) })); })
    .filter((w) => w.y === endYear || w.y === endYear - 1).sort((p, q) => p.x - q.x);
  const flipped = years.length > 1 && years[0].y === endYear - 1 && years.at(-1)!.y === endYear;
  const n = u + 1, only = years.length > 0 && years.every((w) => w.y === endYear - 1);
  const cols: Col[] = xs.map((x, i) => ({ x, fund: funds[i], year: (n === 1 ? only : flipped ? unit[i] === 0 : unit[i] === n - 1) ? "prior" : "cur" }));
  const totals = cols.filter((c) => c.fund === "t").map((c) => c.year);
  const clean = cols.length > 0 && n <= 2 && bad <= raws.length * 0.08 && new Set(totals).size === totals.length;
  return { cols, rows, clean, pence: raws.some((r) => r.nums.some((n) => /\.\d\d/.test(n.raw))), kind: sec.kind, lines };
}
