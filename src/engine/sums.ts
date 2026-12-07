// Arithmetic. A figure is only called wrong when its table was read cleanly.
import type { Fund, Row, Section, Table } from "./structure.ts";

export type Mark = { page: number; x0: number; x1: number; y: number; h: number; ok: boolean };
export type Sum = { id: string; ok: boolean; say: string; page: number; marks: Mark[] };

export const money = (n: number) => (n < 0 ? "-" : "") + "£" + Math.abs(n).toLocaleString("en-GB", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 });
const round = (n: number) => Math.round(n * 100) / 100;

const FUND: Record<Fund, string> = { u: "unrestricted", r: "restricted", e: "endowment", t: "total" };
const colName = (t: Table, c: number) => `${FUND[t.cols[c].fund]}${t.cols[c].year === "prior" ? ", last year" : ""}`;
const mark = (r: Row, c: number, ok: boolean): Mark => ({ page: r.line.page, x0: r.marks[c]?.x0 ?? r.line.x0, x1: r.marks[c]?.x1 ?? r.line.x1, y: r.line.y, h: r.line.h, ok });

/** Rows that answer a question. First match wins unless `last`. */
const find = (t: Table, re: RegExp, not?: RegExp, last = false) => {
  const hits = t.rows.filter((r) => re.test(r.label) && !(not && not.test(r.label)));
  return last ? hits.at(-1) : hits[0];
};

export type Anchors = { inc?: Row; exp?: Row; net?: Row; tran?: Row; open?: Row; close?: Row; gains?: Row; move?: Row };

export function anchors(t: Table): Anchors {
  const inc = find(t, /^total (gross )?(receipts|income|incoming resources)|^(gross|total) (income|receipts)|total receipts|total income/i, /less|over|net|exp|payments/i, true);
  const exp = find(t, /^total (payments|expenditure|expenses|resources expended|outgoings)|total payments|total expenditure/i, /less|over|net|income|receipts/i, true);
  const net = find(t, /^net (of )?(receipts|income|incoming|\(?(expenditure|payments)|surplus|outgoing|movement in cash)|^(\(?deficit\)?|surplus|excess)\b|receipts (less|over) payments|net receipts/i);
  const tran = find(t, /transfers?\b.*(between|funds)|^transfers?$/i);
  const gains = find(t, /(gains?|loss(es)?)\b.*(invest|reval)|net gains/i);
  const open = find(t, /brought forward|b\/f(wd)?\b|last year end|opening (balance|cash|bank|funds)|at (the )?(start|beginning)|at 1 \w+|at 0?1[/.]/i);
  const close = find(t, /carried forward|c\/f(wd)?\b|this year end|closing (balance|cash|bank|funds)|at (the )?(end|close) of|funds at (30|31|28|29)/i, undefined, true);
  const move = find(t, /^net movement/i);
  return { inc, exp, net, tran, open, close, gains, move };
}

const isTotal = (l: string) => /\btotals?\b|sub-?total|^net |^$|carried forward|surplus|deficit|excess|brought forward|less total/i.test(l);

export function checkTable(t: Table): Sum[] {
  const out: Sum[] = [], a = anchors(t), tol = t.pence ? 0.011 : 2;
  const add = (id: string, r: Row, c: number, want: number, how: string) => {
    const got = r.v[c]!, ok = Math.abs(got - want) <= tol;
    out.push({ id, ok, page: r.line.page, marks: [mark(r, c, ok)], say: ok ? "" : `"${r.label || "The total"}" (${colName(t, c)}) shows ${money(got)}, but ${how} ${money(round(want))}.` });
  };

  t.cols.forEach((col, c) => {
    const val = (r?: Row) => (r ? r.v[c] : null);
    // Column totals.
    t.rows.forEach((r, i) => {
      if (r.v[c] === null || !/^(sub-?\s?)?total\b|\btotal (receipts|payments|income|expenditure|cash|current assets|funds)|^$/i.test(r.label)) return;
      if (r === a.close || r === a.net || r === a.open || r === a.move) return;
      if (/total assets|total net assets|total liabilities|less current/i.test(r.label)) return;
      const got = r.v[c]!, tries: number[] = [];
      // Every run of lines ending just above: items alone, sub-totals alone, and loose items plus sub-totals.
      let items = 0, subs = 0, loose = 0, n = 0, since: number | null = null;
      for (let k = i - 1; k >= 0; k--) {
        const x = t.rows[k].v[c] ?? 0;
        if (isTotal(t.rows[k].label)) { if (n && since === null) since = items; subs += x; }
        else { items += x; n++; if (since === null) loose += x; }
        tries.push(items, subs, loose + subs);
      }
      if (!n) return;
      const hit = tries.find((x) => Math.abs(x - got) <= tol);
      if (hit !== undefined) add("cast", r, c, got, "");
      else if (r.label) add("cast", r, c, since ?? items, "the lines above add to");
    });

    const inc = val(a.inc), exp = val(a.exp), net = val(a.net), open = val(a.open), close = val(a.close);
    const gain = val(a.gains) ?? 0, tran = val(a.tran) ?? 0;
    if ((t.kind === "rp" || t.kind === "sofa") && inc !== null && exp !== null && a.net && net !== null) {
      const plain = inc - Math.abs(exp), withGain = plain + gain, want = [plain, withGain, plain + tran].find((w) => Math.abs(w - net) <= tol) ?? plain;
      add("net", a.net, c, want, "what came in less what went out is");
    }
    if ((t.kind === "rp" || t.kind === "sofa") && a.close && open !== null && close !== null && (net !== null || (inc !== null && exp !== null))) {
      const base = net ?? inc! - Math.abs(exp!);
      const opts = [open + base, open + base + tran, open + base + gain, open + base + gain + tran];
      if (a.move && a.move.v[c] !== null) opts.unshift(open + a.move.v[c]!);
      const want = opts.find((w) => Math.abs(w - close) <= tol) ?? opts.at(-1)!;
      add("roll", a.close, c, want, "opening plus the year's movement is");
    }
  });

  // Across the fund columns.
  for (const yr of ["cur", "prior"] as const) {
    const idx = (f: Fund) => t.cols.findIndex((c) => c.fund === f && c.year === yr);
    const tc = idx("t"), parts = (["u", "r", "e"] as Fund[]).map(idx).filter((i) => i >= 0);
    if (tc < 0 || !parts.length || parts.length === 1 && !t.cols.some((c) => c.fund !== "t" && c.year === yr)) continue;
    for (const r of t.rows) {
      if (r.v[tc] === null || parts.every((p) => r.v[p] === null)) continue;
      add("crosscast", r, tc, parts.reduce((s, p) => s + (r.v[p] ?? 0), 0), "the fund columns add to");
    }
  }

  // Opening this year against closing last year.
  if (a.open && a.close) {
    const cur = t.cols.findIndex((c) => c.fund === "t" && c.year === "cur"), pri = t.cols.findIndex((c) => c.fund === "t" && c.year === "prior");
    if (cur >= 0 && pri >= 0 && a.open.v[cur] !== null && a.close.v[pri] !== null) add("bfwd", a.open, cur, a.close.v[pri]!, "last year's column closes at");
  }

  if (t.kind === "bs") {
    const fixed = find(t, /total fixed assets/i) ?? find(t, /tangible assets|fixed assets/i), cur = find(t, /total current assets/i), cred = find(t, /(creditors|liabilities).*(within|one year)|^creditors/i, /after|more than/i);
    const nca = find(t, /net current (assets|liabilit)/i), talcl = find(t, /total assets less/i), long = find(t, /(creditors|liabilities).*(after|more than)/i), na = find(t, /^(total )?net assets/i, /current/i), tf = find(t, /total (charity )?funds|^total funds/i, undefined, true);
    t.cols.forEach((_, c) => {
      const g = (r?: Row) => r?.v[c] ?? null;
      const L = (r?: Row) => -Math.abs(g(r) ?? 0);
      if (nca && g(nca) !== null && cur && g(cur) !== null && cred) add("bs", nca, c, g(cur)! + L(cred), "current assets less creditors is");
      if (talcl && g(talcl) !== null && nca && g(nca) !== null) add("bs", talcl, c, (g(fixed) ?? 0) + g(nca)!, "fixed assets plus net current assets is");
      if (na && g(na) !== null) {
        const base = g(talcl) ?? (g(nca) !== null ? (g(fixed) ?? 0) + g(nca)! : null);
        if (base !== null) add("bs", na, c, base + L(long), "assets less liabilities is");
        if (tf && tf !== na && g(tf) !== null) add("bs", tf, c, g(na)!, "net assets are");
      }
    });
  }
  return out;
}

/** Closing funds in the statement of activity against the statement of position. */
export function checkAgree(act: Table, pos: Table): Sum[] | null {
  const close = anchors(act).close;
  if (!close) return null;
  const out: Sum[] = [], tol = act.pence && pos.pence ? 0.011 : 2;
  for (const yr of ["cur", "prior"] as const) {
    const ac = act.cols.findIndex((c) => c.fund === "t" && c.year === yr);
    const want = ac >= 0 ? close.v[ac] : null;
    if (want === null || want === undefined) continue;
    const pcs = pos.cols.map((c, i) => ({ c, i })).filter((x) => x.c.year === yr);
    if (!pcs.length) continue;
    const rows = pos.kind === "bs"
      ? pos.rows.filter((r) => /total.*funds|^funds|net assets|funds of the charity|^$/i.test(r.label) && !/current/i.test(r.label))
      : pos.rows.filter((r) => /total cash|cash funds|total (funds|monetary|assets)|^total|bank and cash/i.test(r.label));
    const cands = rows.flatMap((r) => pcs.map(({ i }) => ({ r, i, v: r.v[i] }))).filter((x) => x.v !== null);
    // A columnar statement may never show one total.
    const across = rows.map((r) => ({ r, i: pcs[0].i, v: pcs.filter((p) => p.c.fund !== "t").reduce((s, p) => s + (r.v[p.i] ?? 0), 0) }));
    const hit = [...cands, ...across].find((x) => Math.abs(x.v! - want) <= tol) ?? (rows.length ? undefined : pos.rows.flatMap((r) => pcs.map(({ i }) => ({ r, i, v: r.v[i] }))).find((x) => x.v !== null && Math.abs(x.v - want) <= tol));
    if (hit) out.push({ id: "agree", ok: true, say: "", page: hit.r.line.page, marks: [mark(close, ac, true), mark(hit.r, hit.i, true)] });
    else if (cands.length) {
      const near = cands.reduce((b, x) => (Math.abs(x.v! - want) < Math.abs(b.v! - want) ? x : b));
      out.push({ id: "agree", ok: false, page: near.r.line.page, marks: [mark(close, ac, false), mark(near.r, near.i, false)], say: `The year closes at ${money(want)} on page ${close.line.page}${yr === "prior" ? " (last year)" : ""}, but "${near.r.label || "the total"}" on page ${near.r.line.page} is ${money(near.v!)}.` });
    } else return null;
  }
  return out.length ? out : null;
}

/** Each line that points to a note should find its amount in that note. */
export function checkNotes(faces: Table[], notes: Section | undefined): Sum[] {
  if (!notes) return [];
  const starts = new Map<number, number>();
  let at = 0;
  notes.lines.forEach((l, i) => {
    const m = /^(?:note )?(\d{1,2})[.):]?\s+[A-Z]/i.exec(l.text);
    if (m && Number(m[1]) >= at && Number(m[1]) <= at + 3 && !starts.has(Number(m[1]))) { at = Number(m[1]); starts.set(at, i); }
  });
  const order = [...starts.entries()].sort((a, b) => a[1] - b[1]);
  const out: Sum[] = [];
  for (const t of faces) {
    const c = t.cols.findIndex((x) => x.fund === "t" && x.year === "cur");
    if (c < 0 || !t.clean) continue;
    for (const r of t.rows) {
      const got = r.v[c];
      if (r.note === null || !got) continue;
      const k = order.findIndex(([n]) => n === r.note);
      if (k < 0) continue;
      const nums = notes.lines.slice(order[k][1], order[k + 1]?.[1]).flatMap((l) => (l.text.match(/\(?£?\d[\d,]*(?:\.\d\d)?\)?/g) ?? []).map((s) => Math.abs(Number(s.replace(/[^\d.]/g, "")))));
      if (nums.filter((x) => x >= 100).length < 2) continue;
      const ok = nums.some((x) => Math.abs(x - Math.abs(got)) <= (t.pence ? 0.011 : 1));
      out.push({ id: "notes", ok, page: r.line.page, marks: [mark(r, c, ok)], say: ok ? "" : `"${r.label}" is ${money(got)} on page ${r.line.page}, but that figure isn't in note ${r.note} on page ${notes.lines[order[k][1]].page}.` });
    }
  }
  return out;
}
