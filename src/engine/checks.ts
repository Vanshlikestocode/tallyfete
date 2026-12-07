import type { Line, Page } from "./read.ts";
import { profile, SRC, type Answers, type Profile, type Rule } from "./rules.ts";
import { sectionsOf, tableOf, type Kind, type Section, type Table } from "./structure.ts";
import { anchors, blocks, checkAgree, checkNotes, checkTable, money, type Mark, type Sum } from "./sums.ts";

export type Status = "missing" | "sums" | "unsure" | "seen";
export type Group = "The documents" | "The sums" | "Trustees' report" | "Signatures and dates" | "Your report" | "Notes";
export type Finding = { id: string; group: Group; title: string; status: Status; say: string; page: number | null; quote?: string; rule: Rule };
export type Result = { findings: Finding[]; marks: Mark[]; basis: "rp" | "accruals" | "unknown"; unreadable: number[]; profile: Profile; cast: number };

type Hit = { page: number; quote: string; at: number };
class Text {
  text = ""; lines: Line[]; private starts: [number, Line][] = [];
  constructor(lines: Line[]) {
    this.lines = [];
    this.add(lines);
  }
  add(lines: Line[]) {
    this.lines = [...this.lines, ...lines];
    for (const l of lines) { this.starts.push([this.text.length, l]); this.text += l.text + " "; }
  }
  page(at: number) { let p = this.lines[0]?.page ?? 1; for (const [s, l] of this.starts) { if (s > at) break; p = l.page; } return p; }
  find(...res: RegExp[]): Hit | null {
    for (const re of res) {
      const m = re.exec(this.text);
      if (m) {
        const a = Math.max(0, m.index - 40), b = Math.min(this.text.length, m.index + m[0].length + 60);
        return { page: this.page(m.index), at: m.index, quote: (a ? "…" : "") + this.text.slice(a, b).trim() + (b < this.text.length ? "…" : "") };
      }
    }
    return null;
  }
}

const NAME = /(?:(?:Mr|Mrs|Ms|Miss|Mx|Dr|Rev'?d?|Cllr|Sir|Dame|Prof)\.? )?\b(?:[A-Z][a-z'-]+|[A-Z]\.?) (?:[A-Z]\.? ?)*[A-Z][a-z]+(?:['-][A-Z][a-z]+)*\b/g;
const NOT_NAME = /charit|commission|trust|report|street|road|lane|avenue|house|hall|annual|account|total|fund|treasurer|chair|secretary|the |independent|examiner|act\b|financ|structure|govern|manage|object|activit|unit|office|bank|year|page|and |for |january|february|march|april|may |june|july|august|september|october|november|december/i;
/** Things shaped like people's names. */
const names = (s: string, avoid = "") => new Set([...s.matchAll(NAME)].map((m) => m[0]).filter((n) => !NOT_NAME.test(n + " ") && !avoid.includes(n)).map((n) => n.split(" ").at(-1)!));

const MONTHS = ["january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december"];
const DATE = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(Jan(?:uary)?|Feb(?:ruary)?|Mar(?:ch)?|Apr(?:il)?|May|June?|July?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Oct(?:ober)?|Nov(?:ember)?|Dec(?:ember)?),?\s+(\d{4})\b|\b(\d{1,2})[/.](\d{1,2})[/.](\d{4}|\d{2})\b/gi;
export function datesIn(s: string) {
  return [...s.matchAll(DATE)].map((m) => {
    const d = Number(m[1] ?? m[4]), mo = m[2] ? MONTHS.findIndex((x) => x.startsWith(m[2].toLowerCase().slice(0, 3))) + 1 : Number(m[5]);
    const y = Number(m[3] ?? (m[6].length === 2 ? "20" + m[6] : m[6]));
    return { iso: `${y}-${String(mo).padStart(2, "0")}-${String(d).padStart(2, "0")}`, at: m.index };
  }).filter((d) => /^\d{4}-(0[1-9]|1[0-2])-([0-2]\d|3[01])$/.test(d.iso));
}
const say = (iso: string) => { const [y, m, d] = iso.split("-").map(Number); return `${d} ${MONTHS[m - 1][0].toUpperCase()}${MONTHS[m - 1].slice(1)} ${y}`; };

export function check(pages: Page[], a: Answers): Result {
  const p = profile(a), endYear = Number(a.end.slice(0, 4));
  const unreadable = pages.filter((x) => !x.readable).map((x) => x.n);
  const secs = sectionsOf(pages.filter((x) => x.readable));
  const of = (...k: Kind[]) => secs.filter((s) => k.includes(s.kind)).flatMap((s) => s.lines);
  const all = new Text(pages.flatMap((x) => x.lines));
  const tar = new Text(of("tar", "front")), ier = new Text(of("ier")), notes = new Text([...of("notes"), ...of("sofa", "bs")]);
  const body = new Text(secs.filter((s) => s.kind !== "ier").flatMap((s) => s.lines));
  const biggest = (k: Kind): Section | undefined => secs.filter((s) => s.kind === k).sort((x, y) => y.lines.length - x.lines.length)[0];
  const sofa = biggest("sofa"), rp = biggest("rp"), act = sofa ?? rp, pos = biggest("bs") ?? biggest("sal");
  const basis = sofa ? "accruals" : rp ? "rp" : all.find(/receipts and payments basis/i) ? "rp" : "unknown";
  const accr = basis === "accruals" || (basis === "unknown" && p.mustAccrue);
  const findings: Finding[] = [];
  const sorpRef = (n26: string, n19: string): Rule => ({ ref: p.sorp === 2026 ? `SORP 2026, para ${n26}` : `SORP 2019, para ${n19}`, url: SRC.sorp });
  const R = {
    bench: (n: string): Rule => ({ ref: `Commission benchmark: ${n}`, url: SRC.bench }),
    tar: (h: string, n26?: string, n19?: string): Rule => (accr && n26 ? sorpRef(n26, n19 ?? n26) : { ref: `Commission report guidance: ${h}`, url: SRC.tar }),
    cc32: (r: string): Rule => ({ ref: `CC32, ${r}`, url: SRC.cc32 }),
  };
  const put = (id: string, group: Group, title: string, status: Status, text: string, rule: Rule, hit?: { page: number | null; quote?: string } | null) =>
    findings.push({ id, group, title, rule, page: hit?.page ?? null, quote: hit?.quote,
      status: status === "missing" && unreadable.length ? "unsure" : status,
      say: status === "missing" && unreadable.length ? `${text} It may be on a page that couldn't be read.` : text });
  /** Look for wording: strong match is seen, weak is unsure, none is missing. */
  const look = (id: string, group: Group, title: string, t: Text, strong: RegExp[], weak: RegExp[], miss: string, rule: Rule) => {
    const s = t.find(...strong); if (s) return put(id, group, title, "seen", "Found. Read it and decide if it's enough.", rule, s);
    const w = t.find(...weak); if (w) return put(id, group, title, "unsure", "Something close is there, but not clearly this.", rule, w);
    put(id, group, title, "missing", miss, rule);
  };

  /** Things people put in their own words: not finding them is a reason to look, not a finding. */
  const soft = (id: string, group: Group, title: string, t: Text, res: RegExp[], miss: string, rule: Rule) => {
    const s = t.find(...res);
    put(id, group, title, s ? "seen" : "unsure", s ? "Found. Read it and decide if it's enough." : miss, rule, s ?? tarLines[0]);
  };

  // ---- Documents
  const D: Group = "The documents";
  const tarLines = of("tar");
  const doc = (id: string, title: string, s: Line[], miss: string, rule: Rule) => s.length ? put(id, D, title, "seen", "Found.", rule, { page: s[0].page }) : put(id, D, title, "missing", miss, rule);
  const tarSays = tar.find(/public benefit/i, /trustees?.{0,60}(who served|during the year)/i, /objects of the charity|charity's (objects|purposes)/i);
  if (tarLines.length && !tarSays && textLen(tarLines) < 400) doc("tar", "Trustees' annual report", [], "There's a heading, but no report under it.", R.bench("trustees' annual report"));
  else doc("tar", "Trustees' annual report", tarLines, "No trustees' annual report was found. Every registered charity needs one.", R.bench("trustees' annual report"));
  if (of("audit").length && !ier.lines.length) put("ier", D, "Examiner's report", "unsure", "There's an auditor's report, not an examiner's. If this is an audit, this tool doesn't apply.", R.bench("external scrutiny report"), { page: of("audit")[0].page });
  else doc("ier", "Examiner's report", ier.lines, "No independent examiner's report was found. Fine if you haven't written it yet.", R.bench("external scrutiny report"));
  if (act) doc("accounts", sofa ? "Statement of financial activities" : "Receipts and payments account", act.lines, "", R.bench("the accounts"));
  else put("accounts", D, "The year's income and spending", "missing", "Neither a receipts and payments account nor a statement of financial activities was found.", R.bench("the accounts"), all.find(/income (and|&) expenditure account|profit (and|&) loss/i));
  doc("position", sofa ? "Balance sheet" : "Statement of assets and liabilities", pos?.lines ?? [], accr ? "No balance sheet was found." : "No statement of assets and liabilities was found.", R.bench("the accounts"));
  const thr: Rule = { ref: "Commission thresholds", url: SRC.thresholds };
  if (p.mustAccrue && basis === "rp") put("basis", D, "Basis of the accounts", "sums", a.kind === "company" ? "These are receipts and payments accounts. A charitable company can't use them." : `These are receipts and payments accounts, but income of ${money(a.income)} is over the ${money(p.rpMax)} limit for this year end.`, a.kind === "company" ? { ref: "Commission rules for charitable companies", url: SRC.companies } : thr, act && { page: act.lines[0].page });
  else if (basis === "rp" && biggest("bs") && !biggest("sal")) put("basis", D, "Basis of the accounts", "unsure", "Receipts and payments accounts with a balance sheet. If nothing non-cash went through, it should be called a statement of assets and liabilities; otherwise these are accruals accounts.", R.cc32("Direction 10, para 10.2"), { page: pos!.lines[0].page });
  else put("basis", D, "Basis of the accounts", basis === "unknown" ? "unsure" : "seen", basis === "unknown" ? "Couldn't tell which basis these use." : `${basis === "rp" ? "Receipts and payments" : "Accruals"}, which the answers allow.`, thr, act && { page: act.lines[0].page });
  if (p.auditLikely) put("audit", D, "Audit needed?", "sums", "On these answers the charity is over the audit limit, so an independent examination may not be allowed.", thr);
  else if (!p.examRequired) put("audit", D, "Examination needed?", "unsure", `Income is at or under ${money(p.needsExam)}, so the law doesn't require an examination. The governing document or a funder might.`, thr);
  if (accr && !p.tier1 && p.sorp === 2026) put("tier", D, "SORP tier", "unsure", "Income over £500,000 puts this in tier 2. Its extra requirements aren't checked here.", sorpRef("35", ""));

  // ---- Sums
  const S: Group = "The sums";
  const tables: Table[] = [act, pos].filter((s): s is Section => !!s).map((s) => tableOf(s, endYear));
  const actT = act && tables[0], posT = pos && tables.at(-1)!;
  if (act) {
    const t = new Text(act.lines), f = t.find(/unrestricted/i, /restricted/i);
    const money2 = body.find(/restricted (fund|grant|income|donation)/i);
    if (f || posT && new Text(posT.lines).find(/unrestricted/i)) put("funds", D, "Types of fund shown", "seen", "Found.", R.bench("funds identified"), f ?? undefined);
    else put("funds", D, "Types of fund shown", money2 ? "missing" : "unsure", money2 ? "The papers mention restricted money, but the statement doesn't separate it." : "The statement doesn't name any type of fund. Fine only if everything is unrestricted, and it should say so.", R.bench("funds identified"), money2 ?? { page: act.lines[0].page });
  }
  const sums: Sum[] = tables.flatMap((t) => checkTable(t));
  if (actT && posT) sums.push(...(checkAgree(actT, posT) ?? []));
  sums.push(...checkNotes(tables, biggest("notes")));
  const SUMS: [string, string, Rule][] = [
    ["cast", "Column totals", R.bench("accounts add up")], ["crosscast", "Fund columns against the total", R.bench("accounts add up")],
    ["net", "Surplus or deficit", R.bench("accounts add up")], ["roll", "Opening balance to closing balance", R.bench("internally consistent")],
    ["bfwd", "Opening balance against last year", R.bench("internally consistent")], ["agree", "One statement against the other", R.bench("internally consistent")],
    ["bs", "Balance sheet", R.bench("accounts add up")], ["notes", "Notes against the statements", R.bench("internally consistent")],
  ];
  const marks: Mark[] = [];
  const doubtful = tables.some((t) => !t.clean);
  for (const [id, title, rule] of SUMS) {
    const mine = sums.filter((s) => s.id === id), bad = mine.filter((s) => !s.ok);
    if (id === "bs" && (!posT || posT.kind !== "bs") || id === "notes" && !accr) continue;
    if (id === "crosscast" && !mine.length && actT && !actT.cols.some((c) => c.fund !== "t")) continue;
    // Many failures at once means the table was misread, not that the treasurer can't add.
    const misread = (doubtful && bad.length > 0) || bad.length > 3 && bad.length > mine.length / 2;
    if (!misread) marks.push(...mine.flatMap((s) => s.marks));
    if (!mine.length) put(id, S, title, "unsure", "Couldn't read enough of the figures to check this. Do it by hand.", rule, act ? { page: act.lines[0].page } : null);
    else if (misread) put(id, S, title, "unsure", `Some figures didn't agree, but the layout was hard to read, so check by hand: ${bad[0].say}`, rule, bad[0]);
    else if (bad.length) { const each = byRow(bad); each.slice(0, 6).forEach((b, i) => put(id, S, title, "sums", b.say + (i === 5 && each.length > 6 ? ` And ${each.length - 6} more.` : ""), rule, b)); }
    else put(id, S, title, "seen", `${mine.length} ${mine.length === 1 ? "sum" : "sums"} checked and agreed.`, rule, mine[0]);
  }
  if (accr && actT) {
    const has = actT.cols.some((c) => c.year === "prior");
    const apart = has ? null : all.find(/(last|prior|previous) (year|period)'?s? (statement|sofa)|(prior|previous|comparative)[^.]{0,20}statement of financial|statement of financial activities[^.]{0,30}(prior|previous|comparative|last year)/i);
    put("comparatives", S, "Last year's figures", has ? "seen" : apart || !actT.clean ? "unsure" : "missing", has ? "Found." : apart ? "They seem to be in a statement of their own. Check it." : "No column for last year was found in the statement.", sorpRef("4.10", "4.2"), { page: act!.lines[0].page });
  }

  // Figures quoted in the trustees' report.
  // With an account per fund there is no one total to compare with.
  const an = actT && blocks(actT).length === 1 ? anchors(actT) : {};
  const tot = actT ? actT.cols.findIndex((c) => c.fund === "t" && c.year === "cur") : -1, one = tot >= 0 ? tot : 0;
  const known = new Set(tables.flatMap((t) => t.rows.flatMap((r) => r.v.filter((x, i): x is number => x !== null && t.cols[i].year === "cur").map((x) => Math.round(Math.abs(x))))));
  const NARR: [string, RegExp, number | null | undefined][] = [
    ["income", /\b(?:total |gross )?(?:income|receipts)\b(?: for the year| in the year| this year| during the year)?(?: was| were| came to| totalled| amounted to| of| stood at|:)+ (?:a total of )?£(\d[\d,]*(?:\.\d\d)?)(?![\d,.]*\d|\s?(?:k|m|bn|million|thousand)\b)/gi, an.inc?.v[one]],
    ["spending", /\b(?:total )?(?:expenditure|payments|spending|costs)\b(?: for the year| in the year| this year| during the year)?(?: was| were| came to| totalled| amounted to| of| stood at|:)+ (?:a total of )?£(\d[\d,]*(?:\.\d\d)?)(?![\d,.]*\d|\s?(?:k|m|bn|million|thousand)\b)/gi, an.exp?.v[one]],
    ["reserves", /\breserves?\b[^.£]{0,70}£(\d[\d,]*(?:\.\d\d)?)(?![\d,.]*\d|\s?(?:k|m|bn|million|thousand)\b)/gi, undefined],
  ];
  let narr = 0;
  let matched = 0;
  const wrongFigure = (what: string, v: number, want: number | null | undefined, sure: boolean, hit: { page: number; quote: string }) => {
    if (known.has(Math.round(v))) return void matched++;
    if (want === undefined || want === null) return void put("narrative", S, "Trustees' report against the accounts", "unsure", `The report gives ${what} of ${money(v)}. That figure isn't in the statements, so check how it was worked out.`, R.cc32("Direction 12, para 12.3"), hit);
    // "about £12,000" is allowed to be rounded.
    if (v % 100 === 0 && Math.abs(v - Math.abs(want)) < Math.max(100, want * 0.01)) return void matched++;
    put("narrative", S, "Trustees' report against the accounts", sure ? "sums" : "unsure", `The report gives ${what} of ${money(v)}. The accounts show ${money(Math.abs(want))}.`, R.cc32("Direction 12"), hit);
  };
  const num = (t: string) => Number(t.replace(/,/g, "")), said = new Set<number>();
  // "We took in £x and spent £y."
  for (const m of tar.text.matchAll(/\b(?:income|receipts|received|took in|takings|raised)\b[^.£]{0,40}£(\d[\d,]*(?:\.\d\d)?)(?![\d,.]*\d|\s?(?:k|m|bn|million|thousand)\b)(?: \([^)]*\))?,?[^.£]{0,60}?\b(?:spent|spending|paid out|payments|expenditure|outgoings|costs)\b[^.£]{0,30}£(\d[\d,]*(?:\.\d\d)?)(?![\d,.]*\d|\s?(?:k|m|bn|million|thousand)\b)/gi)) {
    if (narr >= 12) break;
    const hit = { page: tar.page(m.index), quote: m[0] }, x = num(m[1]), y = num(m[2]);
    narr += 2; said.add(x).add(y);
    wrongFigure("income", x, an.inc?.v[one], true, hit); wrongFigure("spending", y, an.exp?.v[one], true, hit);
  }
  for (const [what, re, want] of NARR) for (const m of tar.text.matchAll(re)) {
    const v = num(m[1]), hit = { page: tar.page(m.index), quote: m[0] };
    if (said.has(v)) continue;
    if (++narr > 12) break;
    if (what === "reserves" && [...known].some((x) => known.has(Math.round(x - v)) && x > v)) { matched++; continue; } // one figure less another, such as funds less fixed assets
    if (/target|policy|aim|at least|between|equivalent|months|weeks/i.test(m[0])) continue;
    wrongFigure(what, v, want, /^[A-Z]|total|gross|for the year|in the year/.test(m[0]), hit);
  }
  if (!findings.some((f) => f.id === "narrative")) put("narrative", S, "Trustees' report against the accounts", matched ? "seen" : "unsure", matched ? `${matched} figure${matched > 1 ? "s" : ""} in the report matched the accounts.` : "No figures in the report could be matched. Compare them by eye.", R.cc32("Direction 12"), tarLines[0]);
  if (an.inc && an.inc.v[one] && Math.abs(an.inc.v[one]! - a.income) > Math.max(2, a.income * 0.02))
    put("income", S, "Your income answer", "unsure", `You entered ${money(a.income)}; the accounts show ${money(an.inc.v[one]!)}. Gross income leaves out some receipts, so they can differ, but it decides which rules apply.`, thr, { page: an.inc.line.page });

  // ---- Trustees' report
  const T: Group = "Trustees' report";
  if (tarLines.length) {
    look("tar-number", T, "Charity number", body, [/(charity|charitable|registered|registration)[^\d]{0,40}?\b\d{6,7}\b/i], [/charity (number|no)/i], "No charity registration number was found.", R.tar("reference details", "1.55", "1.27"));
    look("tar-address", T, "Charity's address", body, [/\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/], [/(principal|registered|contact|correspondence) (office|address)|address:/i], "No address for the charity was found.", R.tar("reference details", "1.55", "1.27"));
    const title = pages[0]?.lines.slice(0, 4).map((l) => l.text).join(" ") ?? "";
    // The people who sign aren't a list of who served.
    const lists = [...tar.text.matchAll(/(trustees|directors|committee|members|names?)\b/gi)].filter((m) => !/(signed|approved|behalf|agreed|order)\b[^.]{0,60}$/i.test(tar.text.slice(Math.max(0, m.index - 70), m.index))).map((m) => ({ at: m.index, n: names(tar.text.slice(m.index, m.index + 260).split(/\b(?:signed|approved|agreed) (?:by|on|at)\b/i)[0], title).size })).sort((x, y) => y.n - x.n)[0];
    const nNames = lists?.n ?? 0;
    put("tar-trustees", T, "Trustees' names", nNames >= 3 ? "seen" : nNames === 2 ? "unsure" : "missing", nNames >= 3 ? "Found a list of names. Check it's complete." : nNames ? "Only a name or two was found, not a list of trustees." : "No list of trustees was found.", R.tar("reference details", "1.55", "1.27"), nNames ? { page: tar.page(lists.at), quote: tar.text.slice(lists.at, lists.at + 140) } : null);
    look("tar-govdoc", T, "Governing document", tar, [/trust deed|declaration of trust|constitution\b|articles of association|memorandum and articles|royal charter|commission scheme|\bscheme (dated|of)|\bwill of\b|governed by/i], [/governing document/i], "The report doesn't say what the governing document is.", R.tar("structure and governance", "1.50", "1.25"));
    if (accr) soft("tar-appoint", T, "How trustees are appointed", tar, [/(trustees?|committee|directors)\b[^.]{0,120}\b(appoint|elect|recruit|co-opt|nominat|chosen|vote|invited)|\b(appoint|elect|recruit|co-opt|nominat|vote|choose)\w*[^.]{0,60}(trustees?|committee|directors)/i], "Couldn't find how trustees are appointed. Look for it.", R.tar("", "1.50", "1.25"));
    else soft("tar-appoint", T, "Who can appoint trustees", tar, [/(trustees?|committee|directors)\b[^.]{0,120}\b(appoint|elect|recruit|co-opt|nominat|chosen|vote|invited)|\b(appoint|elect|recruit|co-opt|nominat|vote|choose)\w*[^.]{0,60}(trustees?|committee|directors)/i], "Couldn't find who appoints trustees. The report must say if an outside person or body can.", R.tar("structure and governance"));
    soft("tar-purposes", T, "The charity's purposes", tar, [/\b(objects?|purposes?|objectives|aims)\b[^.]{0,60}?(\bof the (charity|cio|trust|company|association)|\b(is|are)\b|: )|\b(objects?|purposes?|aims) "?(to|the|for)\b|\b(established|set up|exists|formed|founded) (to|for)\b|what we('re| are) (for|here to do)|why we exist/i], "Couldn't find the charity's purposes. Look for them.", R.tar("objectives", "1.19", "1.17"));
    look("tar-benefit", T, "Public benefit statement", tar, [/(regard|considered|consideration|complied|account|read|aware|referred|mind)[^.]{0,140}public benefit|public benefit[^.]{0,120}(regard|guidance)/i], [/public benefit/i], "The report doesn't say whether the trustees had regard to the Commission's public benefit guidance.", R.tar("objectives", "1.20", "1.18"));
    soft("tar-achieve", T, "Main achievements", tar, [/achiev(?!ements? and performance (financial|structure|public))|highlights?\b|accomplish|what we (did|got done|managed)|(review|work|story) of the (year|period)|(our|the) year in (numbers|brief|review)|in the past year we/i], "Couldn't find what was achieved. Look for it.", R.tar("achievements", "1.27", "1.20"));
    look("tar-reserves", T, "Reserves", tar, [/reserves?\b[^.]{0,200}(£|months|weeks|not (to )?hold|no policy|unnecessary|policy (is|of|that)|(is|are) to (hold|keep|maintain))|no reserves/i, /(£|months|weeks|\b(aim|keep|hold)\w*)[^.]{0,120}reserves?/i], [/reserves?/i], "The report doesn't explain any reserves policy, or say there isn't one.", R.tar("financial review", "1.37", "1.22"));
    if (accr) soft("tar-review", T, "Financial review", tar, [/financial (review|position|performance|results?|summary)|review of (the )?financ|\b(finances?|money|money went)\b.{0,30}\b(income|we|receipts|total)\b/i, /\b(income|received|took in|receipts)\b[^.]{0,60}£[^.]{0,80}\b(spent|spending|expenditure|outgoings|costs)\b/i], "Couldn't find a review of the charity's finances. Look for it.", R.tar("", "1.34", "1.21"));
    if (accr && p.sorp === 2026) {
      soft("tar-plans", T, "Plans for the future", tar, [/(plans?|planning|priorities|aims?|hope|intend)\b[^.]{0,60}(future|coming|next year|ahead|forthcoming)|(future plans|the future\b|next year|coming year|looking (ahead|forward)|years? ahead)/i, new RegExp(`\\b(in|during|for|by) ${endYear + 1}\\b[^.]{0,20}\\b(we|the trustees|the charity)\\b|\\b(will|intend|plan|hope)\\w*\\b[^.]{0,80}\\b${endYear + 1}\\b`, "i")], "Couldn't find plans for the future. SORP 2026 asks every charity for them.", R.tar("", "1.47"));
      look("tar-volunteers", T, "Volunteers", tar, [/volunteer/i], [/give (their|up) time|unpaid/i], "The report doesn't explain what volunteers contribute. SORP 2026 asks every charity for this.", R.tar("", "1.21"));
    }
    const close = an.close;
    if (actT?.clean && close) {
      const neg = actT.cols.findIndex((c, i) => c.year === "cur" && (close.v[i] ?? 0) < 0);
      if (neg >= 0) look("deficit", T, "Fund in deficit", tar, [/deficit[^.]{0,200}(fund|because|due|arose|eliminat|clear|repay|recover)|overdrawn/i], [/deficit/i], `A fund closes at ${money(close.v[neg]!)} and the report doesn't explain it.`, R.tar("financial review", "1.35", "1.24"));
    }
  }

  // ---- Signatures and dates
  const G: Group = "Signatures and dates";
  const strong = /\bsigned\b|\bapproved by\b|on behalf of/i;
  const signed = /\b(signed|approved|agreed|adopted)\b[^.]{0,160}|on behalf of (the )?(trustees|board|charity|committee)/gi;
  const stamps = (t: Text) => [...t.text.matchAll(signed)].map((m) => ({ at: m.index, page: t.page(m.index), quote: m[0].slice(0, 160), dates: datesIn(t.text.slice(m.index, m.index + 320)).map((d) => d.iso).filter((d) => d > a.end || d > a.start && d < a.end && strong.test(m[0])) }));
  const sign = (id: string, title: string, t: Text, miss: string, rule: Rule) => {
    const st = stamps(t), ok = st.find((s) => s.dates.some((d) => d > a.end)) ?? st.find((s) => s.dates.length);
    put(id, G, title, ok ? "seen" : "missing", ok ? `Dated ${say(ok.dates.find((d) => d > a.end) ?? ok.dates[0])}. Check the signature itself.` : st.length ? "There's a place to sign, but no date was found." : miss, rule, ok ?? st[0]);
    return ok?.dates.find((d) => d > a.end) ?? ok?.dates[0];
  };
  const tarDate = tarLines.length ? sign("sign-tar", "Trustees' report signed and dated", tar, "The trustees' report doesn't look signed or dated.", R.tar("about reports")) : undefined;
  const accText = new Text([...(act?.lines ?? []), ...(pos && pos !== act ? pos.lines : [])]);
  // Receipts and payments accounts are often signed after the notes.
  if (!accr && !stamps(accText).some((x) => x.dates.length) && stamps(new Text(of("notes"))).some((x) => x.dates.length)) accText.add(of("notes"));
  const accDate = act || pos ? sign("sign-accounts", accr ? "Balance sheet signed and dated" : "Accounts signed and dated", accText, "The accounts don't look signed or dated by a trustee.", accr ? sorpRef("10.10", "10.8") : R.cc32("Direction 13, para 13.16")) : undefined;
  const ierDates = datesIn(ier.text).map((d) => d.iso).filter((d) => d > a.end), ierDate = ierDates.at(-1);
  const approved = [tarDate, accDate].filter((d): d is string => !!d).sort().at(-1);
  if (approved && approved <= a.end) put("dates-order", G, "Order of signing", "sums", `The trustees' approval is dated ${say(approved)}, on or before the year end.`, R.cc32("Direction 13, para 13.16"));
  else if (ierDate && approved && ierDate < approved) put("dates-order", G, "Order of signing", "sums", `The examiner's report is dated ${say(ierDate)}, before the trustees approved the accounts on ${say(approved)}.`, R.cc32("Direction 13, para 13.16"), ier.lines[0]);
  else put("dates-order", G, "Order of signing", ierDate && approved ? "seen" : "unsure", ierDate && approved ? "Trustees first, then you." : "Couldn't find both dates. You must sign after the trustees approve.", R.cc32("Direction 13, para 13.16"));
  const wrong: { iso: string; page: number; quote: string }[] = [];
  const before = new Date(Date.parse(a.start) - 864e5).toISOString().slice(0, 10), prior = `${endYear - 1}${a.end.slice(4)}`, next = `${endYear + 1}${a.end.slice(4)}`;
  for (const m of all.text.matchAll(/\b(?:(year|period) (ended|ending|to)|months (ended|ending))(?: on)? ([^.]{0,30})/gi)) {
    const d = datesIn(m[4])[0]?.iso;
    if (d && d > next) continue;
    if (d && d !== a.end && d !== prior && d !== next && d !== before && d.slice(0, 7) !== a.end.slice(0, 7)) wrong.push({ iso: d, page: all.page(m.index), quote: m[0] });
    else if (d && (d === prior || d === next) && ier.text.includes(m[0]) && !/(last|previous|prior|comparative)/i.test(all.text.slice(Math.max(0, m.index - 60), m.index)))
      wrong.push({ iso: d, page: all.page(m.index), quote: m[0] });
  }
  // The heading of each statement.
  for (const s of [act, pos]) if (s) {
    const top = s.lines.slice(0, 4).filter((l) => l.page === s.lines[0].page && !/compan(y|ies)|charity n/i.test(l.text)), ds = datesIn(top.map((l) => l.text).join(" ")).map((d) => d.iso).filter((d) => d !== a.start);
    if (ds.length && !ds.includes(a.end)) wrong.push({ iso: ds[0], page: top[0].page, quote: top.map((l) => l.text).join(" ").slice(0, 140) });
  }
  if (wrong.length) put("year", G, "Year end throughout", "sums", `Page ${wrong[0].page} says ${say(wrong[0].iso)}, not ${say(a.end)}. Often a leftover from another year.`, R.tar("the report must give its financial year"), wrong[0]);
  else put("year", G, "Year end throughout", datesIn(all.text).some((d) => d.iso === a.end) ? "seen" : "missing", datesIn(all.text).some((d) => d.iso === a.end) ? `${say(a.end)} throughout, as far as could be read.` : `The year end ${say(a.end)} doesn't appear anywhere.`, R.tar("the report must give its financial year"));
  const ph = all.find(/<<[^<>]{1,60}>>|\[(insert|name|date|charity|address|amount|delete|your|enter)[^\]]{0,80}\]|\bx{3,}\b|\bDD ?\/ ?MM|\bTBC\b|lorem ipsum|delete as (applicable|appropriate)|please delete|\[(DN|TBA|draft|client|note(?!s? ?\d))\b[^\]]{0,80}\]|\[[^\]]{0,60}(to (provide|confirm|follow|be )|check with)[^\]]{0,60}\]/i);
  if (ph) put("placeholder", G, "Leftover template wording", "sums", "This looks like wording nobody filled in.", R.bench("report worded correctly"), ph);

  // ---- Examiner's report
  const E: Group = "Your report";
  if (ier.lines.length) {
    const w = (id: string, title: string, strong: RegExp[], weak: RegExp[], miss: string, ref: string) => look(id, E, title, ier, strong, weak, miss, R.cc32(ref));
    w("ier-145", "Section 145", [/section 145\b(?!\(5\))|s\.? ?145\b/i], [/145/], "It doesn't say the examination was under section 145 of the Charities Act 2011.", "app. 3, reg 31(g)");
    w("ier-directions", "Commission's Directions", [/directions?\b[^.]{0,80}(commission|145 ?\(5\))|(commission)[^.]{0,40}directions?/i], [/directions|145\(5\)/i], "It doesn't say the Commission's Directions were followed.", "app. 3, reg 31(g)");
    if (a.kind === "company") {
      w("ier-records", "Accounting records (section 386)", [/section 386\b|s\.? ?386\b/i], [], "It doesn't refer to records under section 386 of the Companies Act 2006.", "app. 3, reg 31(h)");
      w("ier-company", "Company audit not required", [/not (required|subject)[^.]{0,80}audit|Part 16/i, /audit[^.]{0,60}not required/i], [], "It doesn't confirm that a Companies Act audit isn't required.", "app. 3, reg 31(c)");
      w("ier-form", "Section 396 and the SORP", [/section 396\b[\s\S]{0,400}(statement of recommended practice|sorp)/i], [], "It doesn't cover section 396 of the Companies Act and the SORP.", "para 13.7");
    } else {
      w("ier-records", "Accounting records (section 130)", [/section 130\b|s\.? ?130\b/i], [], "It doesn't refer to records under section 130 of the Charities Act 2011.", "app. 3, reg 31(h)");
      if (accr) w("ier-form", "Form and content of accounts", [/form and content|Accounts and Reports\)? Regulations/i], [], "Accruals accounts need a third statement, on the 2008 Regulations' form and content. This reads like a receipts and payments report.", "para 13.7");
    }
    w("ier-accord", "Accounts agree with the records", [/accord with (those|the|its|their|such)[^.]{0,30}records|(agree|consistent|accordance) with (those|the)[^.]{0,20}records/i], [], "It doesn't cover whether the accounts accord with the records.", "app. 3, reg 31(h)");
    w("ier-understanding", "Proper understanding", [/proper(ly)? underst|underst(and|ood)[^.]{0,30}properly/i], [], "It doesn't say whether anything needs drawing to attention for a proper understanding.", "app. 3, reg 31(i)");
    // Some examiners put their address above the heading.
    const p0 = pages.find((x) => x.n === ier.lines[0].page)!, head = p0.lines.slice(0, Math.max(0, p0.lines.indexOf(ier.lines[0])));
    const pc = head.length < 9 && /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/.test(new Text(head).text) || /\b[A-Z]{1,2}\d[A-Z\d]? ?\d[A-Z]{2}\b/.test(ier.text), nm = names(ier.text.slice(-420)).size > 0;
    const lacks = [!pc && "address", !ierDate && "date", !nm && "name"].filter(Boolean);
    put("ier-identity", E, "Your name, address and date", lacks.length === 0 ? "seen" : "missing", lacks.length ? `Couldn't find your ${lacks.join(" or ")}.` : "Found.", R.cc32("app. 3, reg 31(a) to (c)"), { page: ier.lines.at(-1)!.page });
    if (p.qualified) w("ier-qualified", "Your listed body", [/\b(ICAEW|ACCA|AAT|ACIE|CIPFA|CIMA|ICAS|FCIE|FCA|ACA|FCCA|MAAT|IFA|CAI|AIA)\b|association of (charity independent|chartered certified|accounting tech|international acc)|institute of (chartered acc|financial acc|public finance)|institute of management acc|chartered governance institute|public finance and accountancy/i], [/\bqualified\b|member of/i], `Income is over ${money(p.qualifiedAbove)}, so the report must name the listed body you belong to.`, "app. 3, reg 31(d)");
    const op = ier.find(/in (my|our) opinion[^.]{0,120}true and fair|(give|gives|giving|show|shows|present|presents) a true and fair view(?! ?'?"? ?,? ?which is not)/i, /\b(i|we) have audited|independent auditor|my audit\b|audit opinion|present(s|ed)? fairly|(conducted|performed|carried out|completed) (an|my|our|the) audit/i);
    const safe = op && /(other than|apart from|leaving aside|except for) any requirement|not (a matter )?consider|not something|no part of|any view on|(does|do|is) not (cover|concern|consider)|no opinion|not an audit|do(es)? not (give|express)/i.test(ier.text.slice(Math.max(0, op.at - 140), op.at + 220));
    if (op && !safe) put("ier-opinion", E, "Sounds like an audit", "sums", "An independent examination doesn't give an audit opinion.", R.bench("report worded correctly"), op);
    const old = ier.find(/1993 Act|Charities Act 1993|section 43\b|section 41\b/i);
    if (old) put("ier-oldact", E, "Out-of-date law", "sums", "This wording comes from before the Charities Act 2011.", R.bench("correct legislation"), old);
  }

  // ---- Notes
  const N: Group = "Notes";
  if (accr) {
    const only = new Text(of("notes"));
    const n = (id: string, title: string, strong: RegExp[], weak: RegExp[], miss: string, p26: string, p19: string) => look(id, N, title, id === "n-funds" ? only : notes, strong, weak, miss, sorpRef(p26, p19));
    const right = p.sorp === 2026 ? /(sorp|recommended practice)[\s\S]{0,260}(2026|1 January 2026)/i : /(sorp|recommended practice)[\s\S]{0,260}(2019|1 January 2019|second edition|october 2019)/i;
    const other = p.sorp === 2026 ? /(sorp|recommended practice)[\s\S]{0,260}(2019|2015|2005|second edition)/i : /(sorp|recommended practice)[\s\S]{0,260}(2026|2015|2005)/i;
    const sorpAt = all.find(/statement of recommended practice|charities sorp|\bsorp\b/i), ok = all.find(right), bad = all.find(other);
    if (ok && !(bad && bad.at < ok.at && p.sorp === 2026)) put("n-sorp", N, "The right SORP", "seen", "Found.", R.bench("correct SORP"), ok);
    else put("n-sorp", N, "The right SORP", bad ? "sums" : sorpAt ? "unsure" : "missing", bad ? `The accounts name a different edition. A year starting ${say(a.start)} uses SORP ${p.sorp}.` : sorpAt ? `The SORP is mentioned, but not which edition. It should be ${p.sorp}.` : `The notes don't say the accounts follow SORP ${p.sorp}.`, R.bench("correct SORP"), bad ?? sorpAt);
    n("n-pbe", "Public benefit entity", [/public benefit entity/i], [], "The notes don't say the charity is a public benefit entity.", "3.41", "3.40");
    n("n-going", "Going concern", [/going concern/i], [/foreseeable future/i], "The notes say nothing on going concern.", "3.18", "3.39");
    n("n-trusteepay", "Trustees' pay", [/trustees?[^.]{0,120}(remunerat|\bpaid\b(?! (back|for|their|travel))|\bbenefits?\b|emolument)|(remunerat|emolument|no benefits?)\w*[^.]{0,80}trustees?/i], [/remuneration/i], "The notes don't say whether any trustee was paid.", "9.6", "9.6");
    n("n-trusteeexp", "Trustees' expenses", [/trustees?[^.]{0,140}(expenses|reimburs|repaid|refunded|travel|mileage|claimed)|(expenses|reimburs|refunded)\w*[^.]{0,80}trustees?/i], [/out-of-pocket/i], "The notes don't say whether any trustee claimed expenses.", "9.11", "9.11");
    n("n-fee", "Your fee", [/(independent )?examin(er|ation)[^.]{0,80}(fee|£|\d{2,})|fees?[^.]{0,60}examin/i], [/independent examin|accountancy/i], "The notes don't show the examiner's fee.", "9.25", "9.23");
    n("n-staff", "Number of staff", [/(average|mean)[^.]{0,60}(number|headcount|head count|employees|staff|people|persons)|(employ|staff|people|persons?)\w*[^.]{0,40}on average|\bno (employees|(paid )?staff)\b(?! (received|earned|was|were|had|got|member))|head ?count/i], [/staff costs|employees/i], "The notes don't give the average number of staff.", "9.33", "9.29");
    n("n-60k", "Pay over £60,000", [/£?60,?000|£60k/i, /\bno (employees|(paid )?staff)\b(?! (received|earned|was|were|had|got|member))/i, /(nobody|no one|none)[^.]{0,40}£?60,000/i], [/higher.paid/i], "The notes don't say whether anyone earned over £60,000.", "9.34", "9.30");
    if (p.sorp === 2019) n("n-related", "Related parties", [/related part(y|ies) transactions?|transactions? with[^.]{0,30}related|related parties[^.]{0,60}\b(no|none|were|was|paid)\b/i], [/connected person|related part/i], "The notes don't mention related party transactions. SORP 2019 wants a statement even if there were none.", "", "9.19");
    else { const rel = notes.find(/related part(y|ies)/i); put("n-related", N, "Related parties", rel ? "seen" : "unsure", rel ? "Found." : "Nothing on related parties. SORP 2026 only asks if there were any, so ask the trustees.", sorpRef("9.23", ""), rel); }
    n("n-funds", "Movement in funds", [/\bFunds\b[^.]{0,60}\b(start|opening|balance|b\/f|brought|at 1)\b[^.]{0,90}\b(end|closing|c\/f|carried|at 3\d)\b/i, /(movement|analysis|reconciliation|statement|summary)s? (in|of|on)( the)?( charity'?s?)? (restricted |unrestricted |individual )?funds/i], [/restricted funds?[^.]{0,40}\d,\d{3}/i], "No note showing how each fund moved in the year was found.", "2.35", "2.29");
    if (a.kind === "company") {
      const b = new Text(of("bs"));
      look("n-company-bs", N, "Audit exemption statement", b, [/section 477\b|s\.? ?477\b/i], [/exempt|audit/i], "The balance sheet doesn't carry the Companies Act audit exemption statement.", { ref: "Commission rules for charitable companies, 3.1 and 3.2", url: SRC.companies });
      look("n-ie", N, "Income and expenditure account", new Text([...of("sofa"), ...of("notes")]), [/(including|incorporating|and|includes)[^.]{0,30}(summary )?income (and|&) expenditure/i, /income (and|&) expenditure account/i], [/income (and|&) expenditure/i], "Nothing shows that the statement includes the company's income and expenditure account.", sorpRef("15.4", "15.3"));
    }
  } else if (a.kind === "cio" && basis === "rp") {
    const g = body.find(/guarantee|secured|charge (on|over)/i);
    put("n-cio", N, "Guarantees and secured debts", g ? "seen" : "unsure", g ? "Found." : "A CIO must note any guarantee or secured debt. Nothing mentions one, so ask the trustees.", { ref: "CC16b, notes for CIOs", url: SRC.cc16 }, g);
  }

  return { findings, marks, basis, unreadable, profile: p, cast: new Set(marks.filter((m) => m.ok).map((m) => `${m.page}|${m.x1}|${m.y}`)).size };
}

/** One mistake usually shows in both the fund column and the total. Report each line once, from its last column. */
const byRow = (bad: Sum[]) => [...new Map(bad.map((s) => [`${s.page}|${s.marks.at(-1)?.y}|${s.prior}`, s])).values()];
const textLen = (l: Line[]) => l.reduce((s, x) => s + x.text.length, 0);
