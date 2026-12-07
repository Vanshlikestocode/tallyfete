// Invented accounts used while building the checks, and for the public demo. Every name and number is made up.
import { chromium } from "@playwright/test";
import { mkdirSync, writeFileSync } from "node:fs";
const OUT = "evals/tuning/pdf"; mkdirSync(OUT, { recursive: true }); mkdirSync("public/demo", { recursive: true });
const CSS = [
  "body{font:11pt/1.45 Georgia,serif}h1{font-size:19pt}h2{font-size:14pt}td,th{padding:2.5px 6px}",
  "body{font:10pt/1.4 Arial,sans-serif}h2{font-size:12pt;text-transform:none}td,th{padding:3px 5px;border:1px solid #777}",
  "body{font:10.5pt/1.5 'Times New Roman',serif}h2{text-align:center;font-size:13pt}td,th{padding:2px 10px}tr.t td.n{border-top:1px solid #000}",
];
const base = "@page{size:A4;margin:20mm 18mm}section{break-after:page}table{width:100%;border-collapse:collapse;margin:8px 0}.n{text-align:right;white-space:nowrap}th{text-align:right;font-weight:bold}th:first-child{text-align:left}.t{font-weight:bold}";
const num = (v, st) => v === "" ? "" : v === 0 ? "-" : (st === 2 && v >= 0 ? "£" : "") + (v < 0 ? "(" : "") + Math.abs(v).toLocaleString("en-GB") + (v < 0 ? ")" : "");
const row = (st) => (label, vals, t, note) => `<tr class="${t ? "t" : ""}"><td>${label}</td>${note === undefined ? "" : `<td class="n">${note}</td>`}${vals.map((v) => `<td class="n">${num(v, st)}</td>`).join("")}</tr>`;
const sum = (rows) => rows[0].map((_, i) => rows.reduce((s, r) => s + r[i], 0));
const W = (st, ...o) => o[st % o.length];

export function rpDoc({ st, name, no, kind, f = new Set() }) {
  const F = (id) => f.has(id), r = row(st), END = "31 March 2026", S = { s: "2025-04-01", e: "2026-03-31" };
  // unrestricted, restricted, total, last year
  const mk = (u, x, ly) => [u, x, u + x, ly];
  const inR = [["Donations and collections", mk(18420 + st * 310, 0, 17105)], ["Grants received", mk(6000, 21500, 24800)], ["Hall hire and lettings", mk(14385, 0, 13240)], ["Gift Aid reclaimed", mk(3912, 0, 3650)], ["Bank interest", mk(211, 0, 168)]];
  const out = [["Wages and sessional staff", mk(17240, 14860, 30110)], ["Heat, light and water", mk(5318, 0, 5902)], ["Insurance", mk(1644, 0, 1580)], ["Activities and materials", mk(6211, 4125, 9344)], ["Repairs", mk(3870, 0, 1215)], ["Independent examination", mk(350, 0, 320)]];
  const I = sum(inR.map((x) => x[1])), O = sum(out.map((x) => x[1])), N = I.map((v, i) => v - O[i]);
  const prevClose = 21480, uOpen = 17180, rOpen = 4300, lyOpen = prevClose - N[3];
  const open = [uOpen, rOpen, prevClose, lyOpen], close = open.map((v, i) => v + N[i]);
  if (F("deficit")) { /* covered in accruals */ }
  const Is = [...I], Os = [...O], Ns = [...N], Op = [...open], Cl = [...close];
  if (F("cast")) { Os[0] += 270; Os[2] += 270; }
  if (F("crosscast")) inR[1][1][2] -= 900;
  if (F("net")) { Ns[2] += 100; }
  if (F("roll")) { Cl[2] += 45; }
  if (F("bfwd")) { Op[2] += 90; Op[0] += 90; Cl[0] += 90; Cl[2] += 90; }
  const cash = F("agree") ? Cl[2] - 620 : Cl[2];
  const ap = F("dates-order") ? "14 October 2026" : "9 September 2026";
  const h = { tar: W(st, "Trustees' Annual Report", "Report of the Trustees", "TRUSTEES' REPORT"), rp: W(st, "Receipts and Payments Account", "Receipts & Payments Account", "STATEMENT OF RECEIPTS AND PAYMENTS"), sal: W(st, "Statement of Assets and Liabilities", "Statement of Assets & Liabilities", "STATEMENT OF ASSETS AND LIABILITIES") };
  const yr = F("year") ? "31 March 2025" : END;
  const heads = F("funds") ? ["", "", "", ""] : ["Unrestricted funds", "Restricted funds", "Total 2026", "Total 2025"];
  const p = (id, s) => F(id) ? "" : `<p>${s}</p>`;
  const tar = F("tar") ? `<section><h1>${name}</h1><p>Accounts for the year ended ${END}</p></section>` : `<section><h1>${name}</h1><h2>${h.tar}</h2><p>For the year ended ${END}</p>
   ${p("tar-number", `Registered charity number ${no}`)}${p("tar-address", W(st, "Address: The Old Forge, Mill Lane, Harrowmere HM4 2QX", "Principal office: 12 Quay Street, Thornwick TK1 8PL"))}
   ${p("tar-trustees", "The trustees who served during the year were: Margaret Oakden (Chair), Peter Sallow (Treasurer), Nadia Rehman and Huw Tarrant.")}
   <h3>${W(st, "Structure and governance", "How we are run")}</h3>${p("tar-govdoc", kind === "cio" ? "The charity is a CIO governed by its constitution dated 4 May 2015." : "The charity is governed by a trust deed dated 4 May 1998.")}${p("tar-appoint", "Trustees are elected by the members at the annual general meeting. No outside body has a right to appoint.")}
   <h3>${W(st, "Objectives and activities", "What we do")}</h3>${p("tar-purposes", "The objects of the charity are to provide a meeting place for the people of the town and to relieve loneliness.")}${F("tar-benefit") ? "<p>Everything we run is open to anyone in the town.</p>" : `<p>${W(st, "The trustees have had regard to the Charity Commission's guidance on public benefit.", "In planning the year the trustees considered the Commission's guidance on public benefit.")}</p>`}
   ${F("tar-achieve") ? "" : "<h3>Achievements</h3><p>We achieved 212 lunch club sessions, up from 180, and a new warm room that stayed open all winter.</p>"}
   <h3>${W(st, "Financial review", "Money")}</h3><p>Total receipts for the year were £${(F("narrative") ? I[2] + 7300 : I[2]).toLocaleString("en-GB")} and total payments were £${O[2].toLocaleString("en-GB")}.</p>
   ${p("tar-reserves", `It is our policy to hold about three months' running costs in reserve. Free reserves at the year end were £${close[0].toLocaleString("en-GB")}.`)}
   ${F("sign-tar") ? "<p>Margaret Oakden, Chair</p>" : `<p>Approved by the trustees on ${ap} and signed on their behalf by</p><p><i>M Oakden</i><br>Margaret Oakden, Chair</p>`}${F("placeholder") ? "<p>[insert date of meeting]</p>" : ""}</section>`;
  const note = "";
  const acc = F("accounts") ? "" : `<h2>${h.rp}</h2><p>for the year ended ${yr}</p><table><tr>${["", ...heads].map((x) => `<th>${x}</th>`).join("")}</tr><tr><th></th><th>£</th><th>£</th><th>£</th><th>£</th></tr>
   <tr><td><b>Receipts</b></td></tr>${inR.map(([l, v]) => r(l, v)).join("")}${r("Total receipts", Is, 1)}<tr><td><b>Payments</b></td></tr>${out.map(([l, v]) => r(l, v)).join("")}${r("Total payments", Os, 1)}
   ${r(W(st, "Net receipts/(payments)", "Surplus/(deficit) for the year", "NET OF RECEIPTS AND PAYMENTS"), Ns, 1)}${r(W(st, "Cash funds brought forward", "Balance at start of year: cash at bank, opening balance", "CASH FUNDS LAST YEAR END"), Op)}${r(W(st, "Cash funds carried forward", "Closing balance", "CASH FUNDS THIS YEAR END"), Cl, 1)}</table>`;
  const sal = F("position") ? "" : `<h2>${h.sal}</h2><p>at ${END}</p><table><tr><th></th><th>2026</th><th>2025</th></tr><tr><td><b>Cash funds</b></td></tr>${r("Current account", [cash - 9000, prevClose - 8000])}${r("Deposit account", [9000, 8000])}${r("Total cash funds", [cash, prevClose], 1)}</table><p>Other assets: tables, chairs and a piano, kept for the charity's own use. Liabilities: electricity bill, paid in April.</p>${F("funds") ? "<p>The grant was a restricted grant for the lunch club.</p>" : ""}`;
  const sg = F("sign-accounts") ? "" : `<p>Approved by the trustees on ${ap} and signed on their behalf: <i>P Sallow</i>, Peter Sallow, Treasurer</p>`;
  const ier = F("ier") ? "" : `<section><h2>Independent examiner's report to the trustees of ${name}</h2><p>I report to the trustees on my examination of the accounts of the charity for the year ended ${END}.</p><p>As the charity trustees you are responsible for the preparation of the accounts in accordance with the requirements of the ${F("ier-oldact") ? "Charities Act 1993" : "Charities Act 2011"} ('the Act').</p>
   <p>${F("ier-145") ? "I report in respect of my examination of the charity's accounts" : "I report in respect of my examination of the charity's accounts carried out under section 145 of the Act"}${F("ier-directions") ? "." : `. In carrying out my examination I have followed all the applicable Directions given by the Charity Commission${F("ier-145") ? "" : " under section 145(5)(b) of the Act"}.`}</p>
   <p>I have completed my examination. I confirm that no material matters have come to my attention giving me cause to believe that in any material respect:</p><p>${F("ier-records") ? "1. proper books were not kept; or" : "1. accounting records were not kept as required by section 130 of the Act; or"}</p>${F("ier-accord") ? "" : "<p>2. the accounts do not accord with those records.</p>"}
   ${F("ier-understanding") ? "" : "<p>I have no concerns and have come across no other matters to which attention should be drawn in this report in order to enable a proper understanding of the accounts to be reached.</p>"}${F("ier-opinion") ? "<p>In my opinion the accounts give a true and fair view of the charity's affairs.</p>" : ""}
   <p>Signed: <i>J Fennimore</i><br>Name: Judith Fennimore${F("ier-identity") ? "" : "<br>Address: 3 Copper Row, Harrowmere HM2 6BD"}<br>Date: 2 October 2026</p></section>`;
  return { html: `<style>${base}${CSS[st]}</style>${tar}${st === 1 ? ier : ""}<section>${acc}${st === 0 ? "</section><section>" : ""}${sal}${sg}${note}</section>${st === 1 ? "" : ier}`, basis: "rp", answers: { kind, start: S.s, end: S.e, income: I[2] } };
}

export function acDoc({ st, name, no, kind, sorp, f = new Set() }) {
  const F = (id) => f.has(id), r = row(st), co = kind === "company", END = sorp === 2026 ? "31 December 2026" : "31 March 2026", S = sorp === 2026 ? { s: "2026-01-01", e: "2026-12-31" } : { s: "2025-04-01", e: "2026-03-31" };
  const apD = sorp === 2026 ? "20 May 2027" : "3 September 2026", ieD = sorp === 2026 ? "2 June 2027" : "20 September 2026", early = sorp === 2026 ? "2 May 2027" : "20 August 2026";
  const mk = (u, x, ly) => [u, x, u + x, ly];
  const inR = [["Donations and legacies", mk(41250, 12000, 47980), 2], ["Charitable activities", mk(68310, 84500, 139400), 3], ["Investments", mk(1840, 0, 1455), ""]];
  const ex = [["Raising funds", mk(9420, 0, 8875), 4], ["Charitable activities", mk(96130, 88240, 176020), 5]];
  const I = sum(inR.map((x) => x[1])), E = sum(ex.map((x) => x[1])), N = I.map((v, i) => v - E[i]), T = [-2500, 2500, 0, 0], M = N.map((v, i) => v + T[i]);
  const pc = 88640, open = [71140, 17500, pc, pc - M[3]]; if (F("deficit")) { open[1] = -13500; open[0] = pc + 13500; }
  const close = open.map((v, i) => v + M[i]);
  const Is = [...I], Es = [...E], Ns = [...N], Cl = [...close], Op = [...open];
  if (F("cast")) { Es[0] -= 1800; Es[2] -= 1800; } if (F("crosscast")) ex[1][1][1] += 90; if (F("net")) Ns[2] -= 500; if (F("roll")) { Cl[0] -= 63; Cl[2] -= 63; } if (F("bfwd")) { Op[2] -= 360; Op[0] -= 360; Cl[0] -= 360; Cl[2] -= 360; }
  const fa = [18400, 21050], deb = [9120, 7430], cred = [-11260, -9875], tf = [F("agree") ? Cl[2] + 1080 : Cl[2], pc];
  const bank = [0, 1].map((i) => tf[i] - fa[i] - deb[i] - cred[i]), ca = [0, 1].map((i) => deb[i] + bank[i]), nca = [0, 1].map((i) => ca[i] + cred[i]), na = [0, 1].map((i) => fa[i] + nca[i]);
  if (F("bs")) nca[0] += 750;
  const head = `<tr><th></th><th>Note</th><th>Unrestricted funds</th><th>Restricted funds</th><th>Total 2026</th>${F("comparatives") ? "" : "<th>Total 2025</th>"}</tr><tr><th></th><th></th><th>£</th><th>£</th><th>£</th>${F("comparatives") ? "" : "<th>£</th>"}</tr>`;
  const R = (l, v, t, n = "") => r(l, F("comparatives") ? v.slice(0, 3) : v, t, n);
  const p = (id, s) => F(id) ? "" : `<p>${s}</p>`;
  const tar = F("tar") ? `<section><h1>${name}</h1><p>Financial statements for the year ended ${END}</p></section>` : `<section><h1>${name}</h1><h2>${co ? "Report of the Trustees and Directors" : "Trustees' Annual Report"}</h2><p>for the year ended ${END}</p>${p("tar-number", `Charity number: ${no}`)}${co ? "<p>Company number: 00000000</p>" : ""}${p("tar-address", "Registered office: Unit 4, Saddlers Yard, Wexcombe WX3 1DA")}${p("tar-trustees", "Trustees: Alan Brisco, Dr Femi Adewale, Carys Pengelly, Ruth Ostler")}
   <h3>Structure, governance and management</h3>${p("tar-govdoc", co ? "The charity is a company limited by guarantee, governed by its articles of association." : "The charity is governed by its constitution, adopted in 2014.")}${p("tar-appoint", "New trustees are recruited through open advertisement and elected by members.")}
   <h3>Objectives and activities</h3>${p("tar-purposes", "The charity's objects are to advance education for young people leaving care.")}${p("tar-benefit", "The trustees confirm that they have had regard to the Commission's guidance on public benefit.")}${sorp === 2026 ? p("tar-volunteers", "Thirty volunteers mentor young people, each for around three hours a week.") : ""}
   ${F("tar-achieve") ? "" : "<h3>Achievements and performance</h3><p>Sixty-one young people finished the programme and forty found work or a college place.</p>"}
   ${F("tar-review") ? "" : `<h3>Financial review</h3><p>Total income for the year was £${(F("narrative") ? I[2] + 10000 : I[2]).toLocaleString("en-GB")}. The result is in line with the budget.</p>`}${p("tar-reserves", `The trustees aim to hold four months of expenditure as reserves. Free reserves are £${(Cl[0] - fa[0]).toLocaleString("en-GB")}, being unrestricted funds less fixed assets.`)}
   ${F("deficit") ? "" : ""}${sorp === 2026 ? p("tar-plans", "Our plans for the coming year are to open a second base and to pilot evening mentoring.") : ""}${F("sign-tar") ? "<p>Alan Brisco, Trustee</p>" : `<p>Approved by order of the board of trustees on ${apD} and signed on its behalf by: <i>A Brisco</i>, Alan Brisco, Trustee</p>`}</section>`;
  const act145 = co ? "the Charities Act 2011 ('the 2011 Act')" : "the Charities Act 2011 ('the Act')";
  const ier = F("ier") ? "" : `<section><h2>Independent Examiner's Report to the Trustees of ${name}</h2><p>I report to the charity trustees on my examination of the accounts for the year ended ${F("year") ? END.replace("2026", "2025") : END}.</p><p>${co ? `${F("ier-company") ? "I" : "Having satisfied myself that the accounts are not required to be audited under Part 16 of the Companies Act 2006 and are eligible for independent examination, I"} report in respect of my examination carried out ${F("ier-145") ? "for the trustees" : `under section 145 of ${act145}`}.` : `I report in respect of my examination carried out ${F("ier-145") ? "for the trustees" : `under section 145 of ${act145}`}.`} ${F("ier-directions") ? "" : "I have followed the Directions given by the Charity Commission."}</p>
   <p>I have completed my examination. I confirm that no matters have come to my attention giving me cause to believe:</p>${F("ier-records") ? "" : `<p>1. accounting records were not kept as required by ${co ? "section 386 of the Companies Act 2006" : "section 130 of the Act"}; or</p>`}${F("ier-accord") ? "" : "<p>2. the accounts do not accord with those records; or</p>"}
   ${F("ier-form") ? "" : co ? "<p>3. the accounts do not comply with the accounting requirements of section 396 of the 2006 Act other than any requirement that the accounts give a 'true and fair' view which is not a matter considered as part of an independent examination; or</p><p>4. the accounts have not been prepared in accordance with the methods and principles of the Statement of Recommended Practice for accounting and reporting by charities.</p>" : "<p>3. the accounts do not comply with the applicable requirements concerning the form and content of accounts set out in the Charities (Accounts and Reports) Regulations 2008 other than any requirement that the accounts give a 'true and fair view' which is not a matter considered as part of an independent examination.</p>"}
   ${F("ier-understanding") ? "" : "<p>I have no concerns and have come across no other matters in connection with the examination to which attention should be drawn in order to enable a proper understanding of the accounts to be reached.</p>"}<p><i>Bethan Corry</i><br>Bethan Corry${F("ier-identity") ? "" : "<br>Corry &amp; Lane, 8 Bridge Street, Wexcombe WX1 4RR"}<br>${F("dates-order") ? early : ieD}</p></section>`;
  const sofa = F("accounts") ? "" : `<section><h2>Statement of Financial Activities${co && !F("n-ie") ? " (including income and expenditure account)" : ""}</h2><p>for the year ended ${END}</p><table>${head}<tr><td><b>Income from:</b></td></tr>${inR.map(([l, v, n]) => R(l, v, 0, n)).join("")}${R("Total income", Is, 1)}<tr><td><b>Expenditure on:</b></td></tr>${ex.map(([l, v, n]) => R(l, v, 0, n)).join("")}${R("Total expenditure", Es, 1)}${R("Net income/(expenditure)", Ns, 1)}${R("Transfers between funds", T)}${R("Net movement in funds", M, 1)}<tr><td><b>Reconciliation of funds</b></td></tr>${R("Total funds brought forward", Op)}${R("Total funds carried forward", Cl, 1)}</table></section>`;
  const b = (l, v, t, n = "") => r(l, v, t, n);
  const bs = F("position") ? "" : `<section><h2>Balance Sheet</h2><p>as at ${END}</p><table><tr><th></th><th>Note</th><th>2026</th><th>2025</th></tr><tr><th></th><th></th><th>£</th><th>£</th></tr>${b("Tangible fixed assets", fa, 0, 8)}<tr><td><b>Current assets</b></td></tr>${b("Debtors", deb)}${b("Cash at bank and in hand", bank)}${b("Total current assets", ca, 1)}${b("Creditors: amounts falling due within one year", cred)}${b("Net current assets", nca, 1)}${b("Net assets", na, 1)}<tr><td><b>The funds of the charity</b></td></tr>${b("Unrestricted funds", [tf[0] - Cl[1], pc - open[1]])}${b("Restricted funds", [Cl[1], open[1]])}${b("Total charity funds", tf, 1)}</table>${co && !F("n-company-bs") ? "<p>The directors are satisfied that the company is entitled to exemption from audit under section 477 of the Companies Act 2006.</p>" : ""}${F("sign-accounts") ? "<p>Alan Brisco, Trustee</p>" : `<p>Approved by the trustees on ${apD} and signed on their behalf by <i>A Brisco</i>, Alan Brisco, Trustee</p>`}</section>`;
  const sx = F("n-sorp") ? (sorp === 2026 ? "second edition, effective 1 January 2019" : "") : sorp === 2026 ? "SORP 2026, effective 1 January 2026" : "second edition, effective 1 January 2019";
  const pr = (label, total) => `<table><tr><th></th><th>2026</th></tr>${r(label + " A", [total - 4210])}${r(label + " B", [4210])}${r("Total", [total], 1)}</table>`;
  const notes = `<section><h2>Notes to the Accounts</h2><p><b>1. Accounting policies</b></p><p>The accounts have been prepared in accordance with the Statement of Recommended Practice: Accounting and Reporting by Charities ${sx} and FRS 102.</p>${p("n-pbe", "The charity meets the definition of a public benefit entity.")}${p("n-going", "The trustees consider that there are no material uncertainties about the charity's ability to continue as a going concern.")}
   <p><b>2. Donations and legacies</b></p>${pr("Donors", inR[0][1][2] + (F("notes") ? 1500 : 0))}<p><b>3. Income from charitable activities</b></p>${pr("Contract", inR[1][1][2])}<p><b>4. Raising funds</b></p>${pr("Event", ex[0][1][2])}<p><b>5. Charitable activities</b></p>${pr("Programme", ex[1][1][2])}
   <p><b>6. Staff</b></p>${p("n-staff", "The average number of employees during the year was 5 (2025: 5).")}${p("n-60k", "No employee received benefits of more than £60,000.")}${p("n-trusteepay", "No trustee received any remuneration.")}${p("n-trusteeexp", "Two trustees were reimbursed travel expenses of £184.")}${p("n-fee", "The independent examiner's fee was £950.")}${p("n-related", "There were no related party transactions.")}
   <p><b>8. Tangible fixed assets</b></p><table><tr><th></th><th>£</th></tr>${r("Cost", [31000])}${r("Depreciation", [-12600])}${r("Net book value", [18400], 1)}</table>${F("n-funds") ? "" : `<p><b>9. Movement in funds</b></p><table><tr><th></th><th>Opening</th><th>In</th><th>Out</th><th>Closing</th></tr>${r("General", [open[0], I[0], -E[0], close[0]])}${r("Leaving care", [open[1], I[1], -E[1], close[1]])}</table>`}</section>`;
  return { html: `<style>${base}${CSS[st]}</style>${tar}${ier}${sofa}${bs}${notes}`, basis: "accruals", answers: { kind, start: S.s, end: S.e, income: I[2] } };
}

const COMMON = ["tar", "ier", "accounts", "position", "cast", "crosscast", "net", "roll", "agree", "bfwd", "narrative", "tar-number", "tar-address", "tar-trustees", "tar-govdoc", "tar-appoint", "tar-purposes", "tar-benefit", "tar-achieve", "tar-reserves", "sign-tar", "sign-accounts", "dates-order", "year", "ier-145", "ier-directions", "ier-records", "ier-accord", "ier-understanding", "ier-identity"];
const RP = [...COMMON, "funds", "placeholder", "ier-opinion", "ier-oldact"], AC = [...COMMON, "bs", "notes", "comparatives", "tar-review", "deficit", "ier-form", "n-sorp", "n-pbe", "n-going", "n-trusteepay", "n-trusteeexp", "n-fee", "n-staff", "n-60k", "n-funds"];
const SET = [
  ["rp0", (f) => rpDoc({ st: 0, name: "Harrowmere Open Door", no: "0000101", kind: "unincorporated", f }), RP],
  ["rp1", (f) => rpDoc({ st: 1, name: "Thornwick Warm Rooms CIO", no: "0000102", kind: "cio", f }), RP],
  ["rp2", (f) => rpDoc({ st: 2, name: "The Alder Bell Fund", no: "0000103", kind: "unincorporated", f }), RP],
  ["ac0", (f) => acDoc({ st: 0, name: "Wexcombe Next Step", no: "0000104", kind: "cio", sorp: 2019, f }), [...AC, "n-related"]],
  ["ac2", (f) => acDoc({ st: 2, name: "Saddlers Yard Mentoring Ltd", no: "0000105", kind: "company", sorp: 2026, f }), [...AC, "ier-company", "n-company-bs", "n-ie", "tar-plans", "tar-volunteers"]],
];
const b = await chromium.launch(), pg = await b.newPage(), man = [];
const print = async (doc, path) => { await pg.setContent(`<!doctype html><html lang="en"><body>${doc.html}`); await pg.pdf({ path, preferCSSPageSize: true }); };
for (const [id, make, faults] of SET) for (const f of [null, ...faults]) {
  const d = make(new Set(f ? [f] : [])), file = `${id}-${f ?? "clean"}.pdf`;
  if (!process.argv.includes("--demo")) { await print(d, `${OUT}/${file}`); man.push({ file, charity: id, basis: d.basis, answers: d.answers, fault: f }); }
}
// The public demo: one of each kind, several faults at once.
const demo = { rp: rpDoc({ st: 0, name: "Harrowmere Open Door", no: "0000101", kind: "unincorporated", f: new Set(["cast", "agree", "narrative", "tar-benefit", "dates-order", "ier-directions"]) }), accruals: acDoc({ st: 2, name: "Saddlers Yard Mentoring Ltd", no: "0000105", kind: "company", sorp: 2026, f: new Set(["bs", "notes", "n-sorp", "n-trusteeexp", "tar-volunteers", "ier-company"]) }) };
for (const [k, d] of Object.entries(demo)) await print(d, `public/demo/${k}.pdf`);
writeFileSync("src/demo.json", JSON.stringify(Object.fromEntries(Object.entries(demo).map(([k, d]) => [k, d.answers]))));
if (man.length) writeFileSync("evals/tuning/manifest.json", JSON.stringify(man, null, 1));
await b.close(); console.log(man.length, "files");
