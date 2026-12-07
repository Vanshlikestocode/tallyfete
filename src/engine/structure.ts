import { amount, type Line, type Page } from "./read.ts";

export type Kind = "tar" | "ier" | "audit" | "rp" | "sal" | "sofa" | "bs" | "notes" | "front";
export type Section = { kind: Kind; lines: Line[] };
export type Fund = "u" | "r" | "e" | "t";
export type Col = { x: number; fund: Fund; year: "cur" | "prior" };
export type Row = { label: string; note: number | null; v: (number | null)[]; line: Line; marks: { x0: number; x1: number }[] };
export type Table = { cols: Col[]; rows: Row[]; clean: boolean; pence: boolean; kind: Kind; lines: Line[] };

const HEADINGS: [Kind, RegExp][] = [
  ["ier", /independent examiner'?s?'? (report|statement)|report of (the|an) independent examiner|examiner'?s'? report/i],
  ["audit", /auditor'?s?'? report/i],
  ["sal", /statement of (the )?assets (and|&) liabilities|^(section b )?assets (and|&) liabilities/i],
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
  if (/\b(is|are|was|were|have|has|you|we|I|should|must|which|basis)\b/.test(t)) return null;
  return HEADINGS.find(([, re]) => re.test(t))?.[0] ?? null;
}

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
      if (k && k !== cur.kind) { cur = { kind: k, lines: [] }; out.push(cur); }
      cur.lines.push(l);
    }
  }
  // A statement heading with no figures under it was only a mention: fold it back.
  const merged: Section[] = [];
  for (const s of out) {
    const weak = ["rp", "sal", "sofa", "bs"].includes(s.kind) && s.lines.filter(numeric).length < (s.kind === "sal" ? 1 : 3);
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
    const label = cells.slice(0, i).map((c) => c.text).join(" ").trim();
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
  if (xs.length > 1) {
    const vals = raws.flatMap((r) => r.nums.filter((n) => Math.abs(n.x1 - xs[0]) < 24)).map((n) => n.raw);
    const headed = header.some((l) => l.cells.some((c) => /^notes?$/i.test(c.text) && Math.abs(c.x1 - xs[0]) < 45));
    if (vals.length && vals.every((r) => /^\d{1,2}$|^-$/.test(r)) && (headed || vals.every((r) => Number(r) <= 30))) { noteX = xs[0]; xs = xs.slice(1); }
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
  const firstY = raws.length ? lines.indexOf(raws[0].line) : 0;
  const headCells = lines.slice(0, Math.max(0, firstY + 1)).filter((l) => header.includes(l) || l === lines[firstY]).flatMap((l) => l.cells).concat(header.slice(0, 14).flatMap((l) => l.cells));
  const cols: Col[] = xs.map((x, i) => {
    const words = headCells.filter((c) => {
      const mid = (c.x0 + c.x1) / 2, left = i ? (xs[i - 1] + x) / 2 - 18 : x - 80, right = i < xs.length - 1 ? (x + xs[i + 1]) / 2 : x + 60;
      return c.x1 - c.x0 < 150 && (Math.abs(c.x1 - x) < 14 || mid > left && mid < right && mid > x - 80);
    }).map((c) => c.text).join(" ").toLowerCase();
    const fund: Fund = /unrestricted|general|designated/.test(words) ? "u" : /restricted/.test(words) ? "r" : /endow/.test(words) ? "e" : "t";
    const year = new RegExp(`\\b${endYear - 1}\\b|last year|prior|previous`).test(words) && !new RegExp(`\\b${endYear}\\b`).test(words) ? "prior" : "cur";
    return { x, fund: /total/.test(words) ? "t" : fund, year };
  });
  // Two total columns with no years on them: the right-hand one is last year.
  const ts = cols.filter((c) => c.fund === "t" && c.year === "cur");
  if (ts.length === 2 && !cols.some((c) => c.year === "prior")) ts[1].year = "prior";
  const keys = cols.map((c) => c.fund + c.year);
  const clean = cols.length > 0 && bad <= raws.length * 0.08 && new Set(keys).size === keys.length;
  return { cols, rows, clean, pence: raws.some((r) => r.nums.some((n) => /\.\d\d/.test(n.raw))), kind: sec.kind, lines };
}
