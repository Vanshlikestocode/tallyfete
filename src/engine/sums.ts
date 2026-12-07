// Arithmetic. A figure is only called wrong when its table was read cleanly.
import type { Fund, Row, Section, Table } from "./structure.ts";

export type Mark = { page: number; x0: number; x1: number; y: number; h: number; ok: boolean };
export type Sum = { prior?: boolean; id: string; ok: boolean; say: string; page: number; marks: Mark[] };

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
  const spent = "payments|expenditure|expenses|spending|spent|costs|outgoings|paid out|money out|resources expended";
  let inc = find(t, /^total (gross )?(receipts|income|incoming resources|money in)|^(gross|total) (income|receipts)|total receipts|total income/i, /less|over|net|exp|payments/i, true);
  let exp = find(t, new RegExp(`^total (${spent})|total (${spent})`, "i"), /less|over|net|income|receipts/i, true);
  // "Income from … Total … Expenditure on … Total".
  const bare = t.rows.filter((r) => /^totals?$/i.test(r.label));
  if (!inc && !exp && bare.length >= 2 && t.kind !== "bs" && t.kind !== "sal") [inc, exp] = bare;
  const net = find(t, /^net (of )?(receipts|income|incoming|\(?(expenditure|payments|spending)|surplus|outgoing|movement in cash)|^\(?(surplus|deficit|excess)\b|(receipts|income) (less|over|minus) (payments|expenditure|spending)|net receipts/i, /brought|carried/i);
  const tran = find(t, /transfers?\b.*(between|funds)|^(gross )?transfers?$/i);
  const gains = find(t, /(gains?|loss(es)?)\b.*(invest|reval)|net gains/i, /before/i);
  const open = find(t, /brought forward|b\/f(wd)?\b|last year end|opening (balance|cash|bank|funds)|at (the )?(start|beginning)|at (1|1st|0?1[/.]|first) ?\w*|\bfrom last year\b/i);
  const close = find(t, /carried forward|c\/f(wd)?\b|this year end|closing (balance|cash|bank|funds)|at (the )?(end|close)\b|\bat (28|29|30|31)(st|th)?\b/i, undefined, true);
  const move = find(t, /^net movement/i);
  return { inc, exp, net, tran, open, close, gains, move };
}

/** Some charities give each fund an account of its own, one under another. */
export function blocks(t: Table): Table[] {
  if (t.kind !== "rp") return [t];
  const ends = t.rows.map((r, i) => (/carried forward|closing (balance|cash|bank)|at (the )?end of|c\/f/i.test(r.label) ? i : -1)).filter((i) => i >= 0);
  if (ends.length < 2 || t.rows.filter((r) => /^total (receipts|income|money in)/i.test(r.label)).length < 2) return [t];
  return ends.map((e, k) => ({ ...t, rows: t.rows.slice(k ? ends[k - 1] + 1 : 0, k === ends.length - 1 ? t.rows.length : e + 1) }));
}

/** Sums of any of a few lines, for rows the statement puts between one total and the next. */
const anyOf = (xs: number[]) => xs.slice(0, 5).reduce<number[]>((s, x) => [...s, ...s.map((y) => y + x)], [0]);

const isTotal = (l: string) => /\btotals?\b|sub-?total|^net |^$|carried forward|^\(?(surplus|deficit|excess)|brought forward|less total/i.test(l);

export function checkTable(whole: Table): Sum[] {
  return blocks(whole).flatMap(checkBlock);
}

function checkBlock(t: Table): Sum[] {
  const out: Sum[] = [], a = anchors(t), tol = t.pence ? 0.011 : 2;
  const add = (id: string, r: Row, c: number, want: number, how: string) => {
    const got = r.v[c]!, ok = Math.abs(got - want) <= tol;
    out.push({ id, ok, prior: t.cols[c].year === "prior", page: r.line.page, marks: [mark(r, c, ok)], say: ok ? "" : `"${r.label || "The total"}" (${colName(t, c)}) shows ${money(got)}, but ${how} ${money(round(want))}.` });
  };

  t.cols.forEach((col, c) => {
    const val = (r?: Row) => (r ? r.v[c] : null);
    // Column totals.
    t.rows.forEach((r, i) => {
      if (r.v[c] === null || !/^(sub-?\s?)?total\b|\btotal (receipts|payments|income|expenditure|cash|current assets|funds)|^$/i.test(r.label)) return;
      if (r === a.close || r === a.net || r === a.open || r === a.move) return;
      if (/total assets|total net assets|total liabilities|less current/i.test(r.label)) return;
      const got = r.v[c]!, tries: number[] = [];
      // Runs of lines ending just above and starting at the top, at a heading or after a sub-total: items alone,
      // sub-totals alone, or loose items plus sub-totals. Never back past the receipts total, or the total of the other half.
      let items = 0, subs = 0, loose = 0, n = 0, nsubs = 0, since: number | null = null;
      for (let k = i - 1; k >= 0; k--) {
        const row = t.rows[k], x = row.v[c] ?? 0;
        if (row === a.inc || row === a.exp || row === a.net || row === a.open) { since ??= items; tries.push(items); break; }
        if (isTotal(row.label)) { if (n && since === null) since = items; subs += x; nsubs++; }
        else { items += x; n++; if (since === null) loose += x; }
        const above = k ? t.lines.slice(t.lines.indexOf(t.rows[k - 1].line) + 1, t.lines.indexOf(row.line)) : [];
        if (k === 0 || isTotal(t.rows[k - 1].label) || t.kind === "bs" && /\b(fixed|tangible) assets/i.test(t.rows[k - 1].label) || above.some((l) => l.cells.length === 1)) { tries.push(items); if (nsubs) tries.push(subs, loose + subs); }
      }
      // An empty section: a nil sub-total straight after another one.
      if (!n || !got && i && isTotal(t.rows[i - 1].label)) return;
      const hit = tries.find((x) => Math.abs(x - got) <= tol);
      if (hit !== undefined) add("cast", r, c, got, "");
      // A line with no label is usually a sub-total, but only a balance sheet is regular enough to say so.
      else if (r.label || t.kind === "bs" && n > 1 && t.rows[i - 1]?.v[c] != null) add(r.label ? "cast" : "bs", r, c, since ?? items, "the lines above add to");
    });

    // "Deficit 5,000" is five thousand down, brackets or not.
    const down = a.net && /^\(?(deficit|net (payments|expenditure|outgoing|spending))/i.test(a.net.label) && !/surplus|income|receipts|incoming/i.test(a.net.label);
    const shown = val(a.net), inc = val(a.inc), exp = val(a.exp), net = down && shown !== null ? -Math.abs(shown) : shown, open = val(a.open), close = val(a.close);
    const between = (x: Row, y: Row) => anyOf(t.rows.slice(t.rows.indexOf(x) + 1, Math.max(0, t.rows.indexOf(y))).filter((r) => r !== a.open && r !== a.net && r !== a.move && !/^net |total|^$/i.test(r.label)).map((r) => r.v[c] ?? 0).filter(Boolean));
    if ((t.kind === "rp" || t.kind === "sofa") && inc !== null && exp !== null && a.net && net !== null) {
      const plain = inc - Math.abs(exp), want = between(a.exp!, a.net).map((x) => plain + x).find((w) => Math.abs(w - net) <= tol) ?? plain;
      add("net", a.net, c, net === shown || Math.abs(want - net) > tol ? want : shown!, "what came in less what went out is");
    }
    if ((t.kind === "rp" || t.kind === "sofa") && a.close && open !== null && close !== null && (net !== null || (inc !== null && exp !== null))) {
      const base = net ?? inc! - Math.abs(exp!), moved = a.move?.v[c] ?? null;
      const opts = between(a.net ?? a.exp!, a.close).map((x) => open + base + x);
      if (moved !== null) opts.unshift(open + moved);
      const want = opts.find((w) => Math.abs(w - close) <= tol) ?? (moved !== null ? open + moved : opts.at(-1)!);
      add("roll", a.close, c, want, "opening plus the year's movement is");
    }
  });

  // Across the fund columns.
  for (const yr of ["cur", "prior"] as const) {
    const tc = t.cols.findIndex((c) => c.fund === "t" && c.year === yr), parts = t.cols.flatMap((c, i) => (c.fund !== "t" && c.year === yr ? [i] : []));
    if (tc < 0 || !parts.length) continue;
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
    const cur = find(t, /total current assets/i), cred = find(t, /(creditors|liabilities|amounts).*(within|one year)|^creditors/i, /after|more than|net current/i);
    const nca = find(t, /net current (assets|liabilit)/i), talcl = find(t, /total assets less/i), long = find(t, /(creditors|liabilities).*(after|more than)/i), na = find(t, /^(total )?net assets/i, /current/i), tf = find(t, /total (charity )?funds/i, undefined, true);
    t.cols.forEach((_, c) => {
      const g = (r?: Row) => r?.v[c] ?? null;
      const L = (r?: Row) => -Math.abs(g(r) ?? 0);
      // Fixed assets: whatever comes before the first current asset.
      const k = t.rows.findIndex((r) => /current|debtors|stock|cash|bank|owed to us|prepay/i.test(r.label));
      const items = t.rows.slice(0, Math.max(0, k)).filter((r) => !isTotal(r.label)).reduce((s, r) => s + (r.v[c] ?? 0), 0), shown = t.rows.slice(0, Math.max(0, k)).filter((r) => isTotal(r.label)).at(-1)?.v[c];
      const fx = shown ?? items;
      if (nca && g(nca) !== null && cur && g(cur) !== null && cred) add("bs", nca, c, g(cur)! + L(cred), "current assets less creditors is");
      if (talcl && g(talcl) !== null && nca && g(nca) !== null) add("bs", talcl, c, fx + g(nca)!, "fixed assets plus net current assets is");
      if (na && g(na) !== null) {
        const base = g(talcl) ?? (g(nca) !== null ? fx + g(nca)! : null);
        if (base !== null) add("bs", na, c, base + L(long), "assets less liabilities is");
        if (tf && tf !== na && g(tf) !== null) add("bs", tf, c, g(na)!, "net assets are");
      }
    });
  }
  return out;
}

/** Closing funds in the statement of activity against the statement of position. */
export function checkAgree(act: Table, pos: Table): Sum[] | null {
  const parts = blocks(act).map((b) => anchors(b).close).filter((r): r is Row => !!r), last = parts.at(-1);
  if (!last) return null;
  const close: Row = parts.length > 1 ? { ...last, v: last.v.map((_, i) => parts.reduce((s, r) => s + (r.v[i] ?? 0), 0)) } : last;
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
      // The note may give it in pieces.
      const near = (x: number) => Math.abs(x - Math.abs(got)) <= (t.pence ? 0.011 : 2);
      const ok = nums.some((x, i) => near(x) || nums.some((y, q) => q > i && near(x + y)));
      out.push({ id: "notes", ok, page: r.line.page, marks: [mark(r, c, ok)], say: ok ? "" : `"${r.label}" is ${money(got)} on page ${r.line.page}, but that figure isn't in note ${r.note} on page ${notes.lines[order[k][1]].page}.` });
    }
  }
  return out;
}
