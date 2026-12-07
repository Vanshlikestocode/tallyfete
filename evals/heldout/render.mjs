import { P, fmtDate, prevYear, makeFm, gbp } from './core.mjs';

const BASE_CSS = `@page{size:A4;margin:16mm 15mm 18mm}*{box-sizing:border-box}body{margin:0;font-size:10pt;line-height:1.4}
.pg{page-break-after:always}.pg:last-child{page-break-after:auto}table{border-collapse:collapse;width:100%}td,th{padding:2px 5px;vertical-align:top}
td.n,th.n{text-align:right;white-space:nowrap}th{font-weight:bold;text-align:left}th.n{text-align:right}td.nt,th.nt{text-align:center;width:36px}
tr.tot td{font-weight:bold;border-top:1px solid #000}tr.sub td{border-top:1px solid #000}tr.grand td{font-weight:bold;border-top:1px solid #000;border-bottom:3px double #000}
tr.sec td{font-weight:bold;padding-top:9px}.cur{font-weight:normal;font-size:8pt}h1,h2,h3{margin:0.6em 0 0.3em}p{margin:0.45em 0}ul,ol{margin:0.3em 0 0.5em 1.3em;padding:0}
.sigline{margin-top:14px}.small{font-size:8.5pt}.ph{}table.ref td:first-child{width:34%;font-weight:bold}.rh{position:fixed;top:-11mm;left:0;right:0;font-size:8pt;color:#555}`;

export function ctx(S, F) {
  const wrongYear = F.year ? F.year.place : null;
  const c = { S, F, fm: makeFm(S), name: S.name, co: S.kind === 'company', acc: S.basis === 'accruals' };
  c.number = F.noNumber ? '' : S.number;
  c.addr = F.noAddress ? [] : S.addr;
  c.date = (iso) => fmtDate(iso, S.dateStyle || 'long');
  c.endLong = fmtDate(S.end, 'long');
  c.ye = (place) => (wrongYear === place ? fmtDate(prevYear(S.end), S.dateStyle || 'long') : c.date(S.end));
  c.yeP = c.date(prevYear(S.end));
  c.noun = S.noun || (S.legal === 'company' ? 'charitable company' : S.legal === 'trust' ? 'trust' : S.legal === 'cio' ? 'charity' : 'association');
  c.signer = S.signer;
  c.g = (x) => gbp(S, x);
  return c;
}
export const heads = (c, extra = {}) => {
  const W = c.S.W || {}, e = (a) => `${a}${c.S.fmt.cur === 'head' ? '<div class="cur">£</div>' : ''}`;
  const t = W.hT || 'This year', p = W.hP || 'Last year';
  return { u: e(W.hU || 'Unrestricted funds'), r: e(W.hR || 'Restricted funds'), t: e(`${t}<br><span class="cur">${c.ye('hd')}</span>`), p: e(`${p}<br><span class="cur">${c.yeP}</span>`), ...extra };
};
function mtable(c, { cols, rows, noteCol = 'none', hd, lead = '' }) {
  const h = hd || heads(c);
  const n = cols.length + 1 + (noteCol === 'none' ? 0 : 1);
  const nh = `<th class="nt">${c.S.W?.noteH || 'Note'}</th>`;
  let s = `<table class="m"><tr><th>${lead}</th>${noteCol === 'left' ? nh : ''}${cols.map((k) => `<th class="n">${h[k]}</th>`).join('')}${noteCol === 'right' ? nh : ''}</tr>`;
  for (const r of rows) {
    if (r.sec !== undefined) { s += `<tr class="sec"><td colspan="${n}">${r.sec}</td></tr>`; continue; }
    const ntd = `<td class="nt">${r.n ?? ''}</td>`;
    s += `<tr class="${r.cls || ''}"><td class="l">${r.l}</td>${noteCol === 'left' ? ntd : ''}${cols.map((k) => `<td class="n">${r.v && r.v[k] !== undefined ? c.fm(r.v[k], r.sym) : ''}</td>`).join('')}${noteCol === 'right' ? ntd : ''}</tr>`;
  }
  return s + '</table>';
}
const DW = {
  rpTitle: (c) => `Receipts and payments account for the year ended ${c.ye('acct')}`, rec: 'Receipts', pay: 'Payments', totRec: 'Total receipts', totPay: 'Total payments',
  net: 'Net receipts/(payments)', open: 'Cash funds at start of year', close: 'Cash funds at end of year',
  posTitle: (c) => `Statement of assets and liabilities at ${c.ye('pos')}`, sCash: 'Cash funds', sCashTot: 'Total cash funds', sOm: 'Other monetary assets', sRet: "Assets retained for the charity's own use", sLiab: 'Liabilities',
  sNet: 'Net assets', sFunds: 'Funds of the charity', sUnr: 'Unrestricted funds', sRes: 'Restricted funds', sTot: 'Total funds',
  sofaTitle: (c) => `Statement of financial activities for the year ended ${c.ye('acct')}`, inc: 'Income from:', exp: 'Expenditure on:', totInc: 'Total income', totExp: 'Total expenditure', ni: 'Net income/(expenditure)',
  trn: 'Transfers between funds', nm: 'Net movement in funds', recon: 'Reconciliation of funds', bf: 'Total funds brought forward', cf: 'Total funds carried forward',
  bsTitle: (c) => `Balance sheet as at ${c.ye('pos')}`, fa: 'Fixed assets', ta: 'Tangible assets', ca: 'Current assets', debt: 'Debtors', cash: 'Cash at bank and in hand', tca: 'Total current assets',
  cred: 'Creditors: amounts falling due within one year', nca: 'Net current assets', talcl: 'Total assets less current liabilities', lt: 'Creditors: amounts falling due after more than one year', na: 'Net assets',
  fundsH: 'The funds of the charity:', gen: 'Unrestricted income funds - general', des: 'Unrestricted income funds - designated', res: 'Restricted income funds', ftot: 'Total charity funds',
};
const W = (c, k) => (c.S.W && c.S.W[k]) || DW[k];
const wv = (c, k) => { const x = W(c, k); return typeof x === 'function' ? x(c) : x; };
const sym = (cls) => ({ sym: true, cls });

// ---------- signing ----------
export function sign(c, kind, mode) {
  const S = c.S, st = S.signStyle ?? 0, nm = mode === 'blank' || mode === 'blankboth' ? '' : S.signer.name, dt = mode === 'nodate' || mode === 'blankboth' ? '' : c.date(S.appr);
  const line = '<span style="display:inline-block;min-width:150px;border-bottom:1px solid #000">&nbsp;</span>';
  const nmh = nm ? `<i style="font-family:'Snell Roundhand','Brush Script MT',cursive;font-size:14pt">${nm}</i>` : line;
  const what = kind === 'tar' ? S.W?.signTarTxt || "Approved by the trustees and signed on their behalf by" : S.W?.signAccTxt || 'Approved by the trustees and signed on their behalf by';
  if (st === 0) return `<div class="sigline"><p>${what}:</p><p>${nmh}</p><p>${S.signer.role}</p>${dt ? `<p>Date: ${dt}</p>` : ''}</div>`;
  if (st === 1) return `<table class="sigline" style="width:70%"><tr><td>Signed:</td><td>${nmh}</td></tr><tr><td>Position:</td><td>${S.signer.role}</td></tr>${dt || mode === 'nodate' || mode === 'blankboth' ? `<tr><td>Date:</td><td>${dt || line}</td></tr>` : ''}</table>`;
  return `<p class="sigline">${what}: ${nmh} (${S.signer.role})${dt ? ` &nbsp; Date: ${dt}` : ''}</p>`;
}

// ---------- trustees' report ----------
export function renderTar(c) {
  const S = c.S, F = c.F, drop = new Set(F.tarDrop || []);
  let h = `<h1>${S.tarTitle ? S.tarTitle(c) : `Trustees' annual report for the year ended ${c.ye('tar')}`}</h1>`;
  for (const sec of S.tar) {
    const parts = [];
    for (const k of sec.k) { if (drop.has(k)) continue; const f = S.T[k]; if (!f) continue; const out = f(c); if (out) parts.push(out); }
    if (!parts.length) continue;
    h += `${sec.h ? `<h2>${sec.h}</h2>` : ''}${sec.tbl ? `<table class="ref">${parts.join('')}</table>` : parts.join('')}`;
  }
  if (F.placeholder && F.placeholder.where === 'tar') h += `<p class="ph">${F.placeholder.text}</p>`;
  h += sign(c, 'tar', F.signTar);
  return `<section class="pg">${h}</section>`;
}

// ---------- receipts and payments ----------
export function renderRPAccount(c, M) {
  const S = c.S, cols = S.cols, noteCol = S.noteCol || 'none';
  const rows = [{ sec: wv(c, 'rec') }];
  M.rec.forEach((x, i) => rows.push({ l: x.l, n: x.n, v: x, ...(i === 0 ? { sym: true } : {}) }));
  rows.push({ l: wv(c, 'totRec'), v: M.recT, ...sym('tot') }, { sec: wv(c, 'pay') });
  M.pay.forEach((x, i) => rows.push({ l: x.l, n: x.n, v: x, ...(i === 0 ? { sym: true } : {}) }));
  rows.push({ l: wv(c, 'totPay'), v: M.payT, ...sym('tot') }, { l: wv(c, 'net'), v: M.net, ...sym('tot') });
  rows.push({ l: wv(c, 'open'), v: { ...M.open }, sym: true }, { l: wv(c, 'close'), v: { ...M.close }, ...sym('grand') });
  const ph = c.F.placeholder && c.F.placeholder.where === 'acct' ? `<p class="ph small">${c.F.placeholder.text}</p>` : '';
  return `<section class="pg"><h1>${wv(c, 'rpTitle')}</h1>${S.W?.rpSub ? `<p>${S.W.rpSub(c)}</p>` : ''}${mtable(c, { cols, rows, noteCol })}${ph}${S.W?.rpFoot ? `<p class="small">${S.W.rpFoot(c)}</p>` : ''}</section>`;
}
export function renderRPPos(c, M) {
  const S = c.S, st = M.stmt, cols = S.bcols, F = c.F, noteCol = S.noteCol === 'right' ? 'right' : S.noteCol === 'left' ? 'left' : 'none';
  const rows = [{ sec: wv(c, 'sCash') }];
  st.bank.forEach((b, i) => rows.push({ l: b.l, v: b, ...(i === 0 ? { sym: true } : {}) }));
  rows.push({ l: wv(c, 'sCashTot'), v: st.cash, ...sym('sub') });
  if (st.om.length) { rows.push({ sec: wv(c, 'sOm') }); st.om.forEach((b) => rows.push({ l: b.l, v: b })); }
  if (st.ret.length) { rows.push({ sec: wv(c, 'sRet') }); st.ret.forEach((b) => rows.push({ l: b.l, v: b })); }
  if (st.liab.length) { rows.push({ sec: wv(c, 'sLiab') }); st.liab.forEach((b) => rows.push({ l: b.l, v: b })); }
  rows.push({ l: wv(c, 'sNet'), v: st.netA, ...sym('grand') });
  if (!F.noFundTypes) {
    rows.push({ sec: wv(c, 'sFunds') }, { l: wv(c, 'sUnr'), v: st.unr, sym: true }, { l: wv(c, 'sRes'), v: st.restr }, { l: wv(c, 'sTot'), v: { t: st.unr.t + st.restr.t, p: st.unr.p + st.restr.p }, ...sym('grand') });
  }
  const tbl = F.noPosition ? '' : `<h1>${wv(c, 'posTitle')}</h1>${S.W?.posSub ? `<p>${S.W.posSub(c)}</p>` : ''}${mtable(c, { cols, rows, noteCol })}${!F.noFundTypes && S.W?.posRestr ? S.W.posRestr(c) : ''}`;
  return `<section class="pg">${tbl}${sign(c, 'acc', F.signAcc)}</section>`;
}

// ---------- accruals ----------
export function renderSofa(c, M) {
  const S = c.S, F = c.F, cols = S.cols.filter((k) => !(F.noComparatives && k === 'p')), noteCol = S.noteCol || 'none';
  const rows = [{ sec: wv(c, 'inc') }];
  M.inc.forEach((x, i) => rows.push({ l: x.l, n: x.n, v: x, ...(i === 0 ? { sym: true } : {}) }));
  rows.push({ l: wv(c, 'totInc'), v: M.totI, ...sym('tot') }, { sec: wv(c, 'exp') });
  M.exp.forEach((x, i) => rows.push({ l: x.l, n: x.n, v: x, ...(i === 0 ? { sym: true } : {}) }));
  rows.push({ l: wv(c, 'totExp'), v: M.totE, ...sym('tot') }, { l: wv(c, 'ni'), v: M.nI, ...sym('tot') });
  if (S.acc.transfer) rows.push({ l: wv(c, 'trn'), v: M.trn });
  rows.push({ l: wv(c, 'nm'), v: M.nm, ...sym('tot') }, { sec: wv(c, 'recon') }, { l: wv(c, 'bf'), v: M.bf, sym: true }, { l: wv(c, 'cf'), v: M.cf, ...sym('grand') });
  const ie = c.co && !F.noIE ? `<p class="small"><i>${S.W?.ieTxt || 'The statement of financial activities incorporates the income and expenditure account required by the Companies Act 2006.'}</i></p>` : '';
  const ph = F.placeholder && F.placeholder.where === 'acct' ? `<p class="ph small">${F.placeholder.text}</p>` : '';
  return `<section class="pg"><h1>${wv(c, 'sofaTitle')}</h1>${ie}${mtable(c, { cols, rows, noteCol, hd: heads(c, { u: heads(c).u, r: heads(c).r }) })}${ph}</section>`;
}
export function renderBS(c, M) {
  const S = c.S, F = c.F, b = M.bs, cols = S.bcols, noteCol = S.noteCol || 'none';
  const rows = [{ sec: wv(c, 'fa') }, { l: wv(c, 'ta'), n: S.nBS?.fixed, v: b.nbv, sym: true }, { sec: wv(c, 'ca') }, { l: wv(c, 'debt'), n: S.nBS?.debtors, v: b.debt }, { l: wv(c, 'cash'), v: b.cash },
    { l: wv(c, 'tca'), v: b.tca, ...sym('sub') }, { l: wv(c, 'cred'), n: S.nBS?.creditors, v: { t: -b.cred.t, p: -b.cred.p } }, { l: wv(c, 'nca'), v: b.nca, ...sym('sub') }, { l: wv(c, 'talcl'), v: b.talcl, ...sym('sub') }];
  if (b.lt.t || b.lt.p) rows.push({ l: wv(c, 'lt'), n: S.nBS?.lt, v: { t: -b.lt.t, p: -b.lt.p } });
  rows.push({ l: wv(c, 'na'), v: b.na, ...sym('grand') }, { sec: wv(c, 'fundsH') }, { l: wv(c, 'gen'), v: b.gen, sym: true });
  if (b.desig.t) rows.push({ l: wv(c, 'des'), v: b.desig });
  rows.push({ l: wv(c, 'res'), v: b.restr }, { l: wv(c, 'ftot'), v: b.funds, ...sym('grand') });
  const co = c.co && !F.noCoBs ? `<p class="small">${S.W?.coBsTxt ? S.W.coBsTxt(c) : `For the year ended ${c.ye('pos')} the company was entitled to exemption from audit under section 477 of the Companies Act 2006 relating to small companies. The members have not required the company to obtain an audit in accordance with section 476 of the Act. The directors acknowledge their responsibilities for complying with the requirements of the Act with respect to accounting records and the preparation of accounts. These accounts have been prepared in accordance with the provisions applicable to companies subject to the small companies regime.`}</p>` : '';
  const cn = c.co ? `<p class="small">Company registration number: ${S.companyNo}</p>` : '';
  const tbl = F.noPosition ? '' : `<h1>${wv(c, 'bsTitle')}</h1>${mtable(c, { cols, rows, noteCol })}`;
  return `<section class="pg">${tbl}${co}${sign(c, 'acc', F.signAcc)}${F.noPosition ? '' : cn}</section>`;
}

// ---------- notes ----------
const money = (c, v, s) => c.fm(v, s);
function ntable(c, items, totalLabel, totalV, o = {}) {
  let s = `<table class="m" style="width:${o.w || '70%'}">`;
  items.forEach((i, k) => { s += `<tr><td>${i.d}</td><td class="n">${money(c, i.v, k === 0)}</td></tr>`; });
  return s + `<tr class="tot"><td>${totalLabel}</td><td class="n">${money(c, totalV, true)}</td></tr></table>`;
}
const T3 = (c, a, b, d) => [a, b, d][(c.S.ntStyle ?? 0)];
export const NT = {
  sorp: (c, mode) => {
    const regs = c.co ? 'the Companies Act 2006' : 'the Charities (Accounts and Reports) Regulations 2008';
    const s26 = c.S.sorp === 2026;
    const edNew = 'Accounting and Reporting by Charities: Statement of Recommended Practice applicable to charities preparing their accounts in accordance with FRS 102 (2026 edition, tier 1)';
    const edOld = 'Accounting and Reporting by Charities: Statement of Recommended Practice applicable to charities preparing their accounts in accordance with the Financial Reporting Standard applicable in the UK and Republic of Ireland (FRS 102) (second edition, October 2019)';
    const ed2015 = 'Accounting and Reporting by Charities: Statement of Recommended Practice (SORP 2015) and the Financial Reporting Standard for Smaller Entities (FRSSE)';
    if (mode === 'none') return `<p>${T3(c, 'The accounts have been prepared under the historic cost convention and in accordance with the Charities Act 2011 and ' + regs + '.', 'We prepare the accounts at historic cost, following the Charities Act 2011 and ' + regs + '.', 'Basis of preparation: historic cost convention; Charities Act 2011 and ' + regs + '.')}</p>`;
    const ed = mode === 'old' ? ed2015 : mode === 'new' ? edNew : mode === 'wrong' ? (s26 ? edOld : edNew) : s26 ? edNew : edOld;
    const short = mode === 'old' ? 'Charities SORP 2015 (FRSSE)' : (mode === 'wrong' ? !s26 : s26) ? 'Charities SORP (FRS 102) 2026 (tier 1)' : 'Charities SORP (FRS 102) second edition (October 2019)';
    return `<p>${T3(c, `The accounts have been prepared in accordance with ${ed}, the Charities Act 2011 and ${regs}. The accounts have been prepared under the historic cost convention.`,
      `These accounts follow the ${short} and ${regs}, using the historic cost convention.`, `Basis of preparation: ${short}; ${regs}; historic cost convention.`)}</p>`;
  },
  pbe: (c) => `<p>${T3(c, 'The charity meets the definition of a public benefit entity.', 'We are a public benefit entity.', 'Status: the charity is a public benefit entity.')}</p>`,
  going: (c) => `<p>${T3(c, 'The trustees have considered the charity\'s budget and cash flow forecasts for at least twelve months from the date of approval of these accounts and consider that there are no material uncertainties about its ability to continue. The accounts have therefore been prepared on a going concern basis.',
    'The trustees looked at the budget and cash forecast for the next twelve months and are happy the charity can carry on, so the accounts are prepared on a going concern basis.', 'Going concern: the trustees have no material uncertainties and the accounts are prepared on a going concern basis.')}</p>`,
  polInc: (c) => `<p>${T3(c, 'Income is recognised when the charity is entitled to it, receipt is probable and the amount can be measured reliably. Grants for a specific purpose are treated as restricted income.', 'Income is counted when we are entitled to it and it is likely to arrive. Money given for a particular purpose goes into a restricted fund.', 'Income recognition: entitlement, probability, measurable. Restricted income per donor terms.')}</p>`,
  polExp: (c) => `<p>${T3(c, 'Expenditure is recognised on an accruals basis once there is a legal or constructive obligation to pay. Support and governance costs are allocated to activities on the basis of staff time.', 'Costs are recorded when we owe the money. Overheads are shared between activities by staff time.', 'Expenditure: accruals basis. Support and governance costs allocated on staff time.')}</p>`,
  polFa: (c) => `<p>${T3(c, 'Tangible fixed assets costing more than £500 are capitalised and depreciated on a straight line basis over their useful economic lives, between three and ten years.', 'Equipment over £500 is capitalised and written off in equal parts over 3 to 10 years.', 'Fixed assets: capitalisation threshold £500; straight line depreciation 3-10 years.')}</p>`,
  pay: (c) => `<p>${T3(c, 'No trustee received any remuneration or other benefit from the charity during the year or the previous year.', 'None of the trustees were paid or received any benefits this year or last.', 'Trustee remuneration: none (prior year: none).')}</p>`,
  exp: (c) => { const e = c.S.facts.trusteeExp; return `<p>${e ? T3(c, `Travel expenses of ${c.g(P(e.amt))} were reimbursed to ${e.n} trustees during the year (last year: ${c.g(P(e.prior))}).`, `${e.n} trustees claimed travel costs back, ${c.g(P(e.amt))} in total (last year ${c.g(P(e.prior))}).`, `Trustee expenses reimbursed: ${c.g(P(e.amt))} (${e.n} trustees); prior year ${c.g(P(e.prior))}.`) : T3(c, 'No trustee expenses were reimbursed in the year or the previous year.', 'No trustee claimed any expenses, this year or last.', 'Trustee expenses reimbursed: nil (prior year: nil).')}</p>`; },
  fee: (c) => { const f = c.S.facts.exFee; return `<p>${T3(c, `The independent examiner's fee for the year, including VAT, was ${c.g(P(f))} and is included in governance costs.`, `We paid the independent examiner ${c.g(P(f))} (including VAT), included in governance costs.`, `Independent examination fee (incl. VAT): ${c.g(P(f))}.`)}</p>`; },
  staffavg: (c) => `<p>${T3(c, `The average number of employees during the year was ${c.S.facts.avgStaff} (last year: ${c.S.facts.avgStaffP}).`, `On average we had ${c.S.facts.avgStaff} staff in the year (${c.S.facts.avgStaffP} last year).`, `Average number of employees: ${c.S.facts.avgStaff} (prior year ${c.S.facts.avgStaffP}).`)}</p>`,
  k60: (c) => `<p>${T3(c, 'No employee received employee benefits of more than £60,000 in the year or the previous year.', 'Nobody on the staff was paid more than £60,000 this year or last.', 'Employees with benefits over £60,000: none (prior year: none).')}</p>`,
  related: (c) => { const r = c.S.facts.related; return `<p>${r ? r : T3(c, 'There were no related party transactions in the year, and no trustee or person connected with a trustee had an interest in any transaction with the charity (last year: none).', 'Nothing to report on related parties this year or last: no trustee or connected person did business with us.', 'Related party transactions: none (prior year: none).')}</p>`; },
  guarantee: (c) => `<p>${c.S.facts.guarantee || 'The charity is a company limited by guarantee and has no share capital. Each member undertakes to contribute up to £1 to its assets if it is wound up while a member or within one year afterwards.'}</p>`,
};
export function renderNotes(c, M, N, F) {
  const S = c.S;
  if (!c.acc) {
    let h = `<h1>${S.W?.notesTitle || 'Notes to the accounts'}</h1>`;
    S.rpNotes.forEach(([hd, f], i) => { h += `<h3>${i + 1}. ${hd}</h3>${typeof f === 'function' ? f(c, M) : f}`; });
    if (F.placeholder && F.placeholder.where === 'notes') h += `<p class="ph">${F.placeholder.text}</p>`;
    return `<section class="pg">${h}</section>`;
  }
  const drop = new Set(F.notesDrop || []), nf = F.notes;
  // working copies for a notes fault
  const W2 = JSON.parse(JSON.stringify(N));
  const tfault = nf && nf.mode === 'total' ? nf : null;
  if (nf && nf.mode === 'item') {
    const k = nf.k;
    if (k === 'debtors' || k === 'creditors') W2[k].items[0].v += nf.d;
    else if (k === 'inc') W2.inc[0].items[0].v += nf.d;
    else if (k === 'exp') W2.exp[0].items[0].v += nf.d;
    else if (k === 'funds') { W2.funds[0].in += nf.d; W2.funds[0].close += nf.d; }
    else if (k === 'fixed') W2.fixed.add += nf.d;
  }
  const tot = (arr) => arr.reduce((s, i) => s + i.v, 0);
  const tbls = {
    inc: () => W2.inc.map((n) => `<h4 style="margin:6px 0 2px">${n.l}</h4>` + ntable(c, n.items, 'Total', tot(n.items) + (tfault && tfault.k === 'inc' && n === W2.inc[0] ? tfault.d : 0))).join(''),
    expn: () => W2.exp.map((n) => `<h4 style="margin:6px 0 2px">${n.l}</h4>` + ntable(c, n.items, 'Total', tot(n.items) + (tfault && tfault.k === 'exp' && n === W2.exp[0] ? tfault.d : 0))).join(''),
    staff: () => { const sc = S.facts.staffCosts; const items = sc.map((x) => ({ d: x[0], v: P(x[1]) })); return ntable(c, items, 'Total staff costs', tot(items)); },
    fixed: () => { const f = W2.fixed; const cost = f.costOpen + f.add, dep = f.depOpen + f.charge; return `<table class="m" style="width:70%"><tr><td>Cost at start of year</td><td class="n">${money(c, f.costOpen, 1)}</td></tr><tr><td>Additions</td><td class="n">${money(c, f.add)}</td></tr><tr class="sub"><td>Cost at end of year</td><td class="n">${money(c, cost)}</td></tr><tr><td>Depreciation at start of year</td><td class="n">${money(c, f.depOpen)}</td></tr><tr><td>Charge for the year</td><td class="n">${money(c, f.charge)}</td></tr><tr class="sub"><td>Depreciation at end of year</td><td class="n">${money(c, dep)}</td></tr><tr class="tot"><td>Net book value at end of year</td><td class="n">${money(c, cost - dep + (tfault && tfault.k === 'fixed' ? tfault.d : 0), 1)}</td></tr></table>`; },
    debtors: () => ntable(c, W2.debtors.items, 'Total', tot(W2.debtors.items) + (tfault && tfault.k === 'debtors' ? tfault.d : 0)),
    creditors: () => ntable(c, W2.creditors.items, 'Total', tot(W2.creditors.items) + (tfault && tfault.k === 'creditors' ? tfault.d : 0)),
    funds: () => {
      const f = W2.funds, gen = { name: 'General fund', open: M.bf.u - M.bs.desig.t, in: M.totI.u, out: M.totE.u, tr: -P(S.acc.transfer || 0), close: M.cf.u - M.bs.desig.t };
      const rows = [gen]; if (M.bs.desig.t) rows.push({ name: S.acc.desigName || 'Designated fund', open: M.bs.desig.t, in: 0, out: 0, tr: 0, close: M.bs.desig.t });
      const all = [...rows, ...f], T = { open: 0, in: 0, out: 0, tr: 0, close: 0 };
      for (const r of all) for (const k in T) T[k] += r[k];
      if (tfault && tfault.k === 'funds') T.close += tfault.d;
      const line = (r, cls) => `<tr class="${cls || ''}"><td>${r.name}</td>${['open', 'in', 'out', 'tr', 'close'].map((k) => `<td class="n">${c.fm(k === 'out' ? -r[k] : r[k])}</td>`).join('')}</tr>`;
      return `<table class="m small"><tr><th>Fund</th><th class="n">At start of year</th><th class="n">Income</th><th class="n">Expenditure</th><th class="n">Transfers</th><th class="n">At end of year</th></tr>${rows.map((r) => line(r)).join('')}<tr class="sec"><td colspan="6">Restricted funds</td></tr>${f.map((r) => line(r)).join('')}${line({ name: 'Total funds', ...T, out: T.out }, 'tot')}</table>`;
    },
  };
  let h = `<h1>${S.W?.notesTitle || 'Notes to the accounts'}</h1>`, num = 0;
  for (const [hd, keys] of S.noteGroups) {
    num++;
    let body = '';
    for (const k of keys) {
      if (drop.has(k)) continue;
      if (k === 'sorp') body += NT.sorp(c, F.nsorp);
      else if (NT[k]) body += NT[k](c);
      else if (tbls[k]) body += tbls[k]();
      else if (S.T2 && S.T2[k]) body += S.T2[k](c);
    }
    if (!body && !drop.size) continue;
    if (!body) continue;
    h += `<h3>${S.noteNum === false ? '' : num + '. '}${hd}</h3>${body}`;
    if (F.placeholder && F.placeholder.where === 'notes' && num === 1) h += `<p class="ph">${F.placeholder.text}</p>`;
  }
  return `<section class="pg">${h}</section>`;
}

// ---------- independent examiner's report ----------
const needed = (c) => c.S.needed;
export function renderIER(c, F) {
  const S = c.S, st = S.ierStyle ?? 0, ex = S.examiner, co = c.co, drop = new Set(F.ierDrop || []);
  const act = F.ierOld ? 'Charities Act 1993' : 'Charities Act 2011', actS = F.ierOld ? '1993 Act' : 'Act';
  const the = co ? 'the company' : c.noun === 'association' || c.noun === 'trust' ? `the ${c.noun}` : 'the charity';
  const sec145 = F.ierOld ? 'section 43 of the Charities Act 1993 (the 1993 Act)' : 'section 145 of the Charities Act 2011 (the Act)';
  const dirs = F.ierOld ? `the General Directions given by the Charity Commission under section 43(7)(b) of the 1993 Act` : `the Directions given by the Charity Commission under section 145(5)(b) of the Act`;
  const rec130 = F.ierOld ? 'section 41 of the 1993 Act' : 'section 130 of the Act';
  const I = {};
  I.head = [`<h2>Independent examiner's report to the trustees of ${c.name}</h2>`, `<h2>INDEPENDENT EXAMINER'S REPORT</h2><p>to the trustees of ${c.name}</p>`, `<h2>Report of the independent examiner</h2><p><b>${c.name}</b>${c.number ? ' - registered charity no. ' + c.number : ''}</p>`, `<h2>Independent examination</h2><p>Report to the trustees of ${c.name} on the accounts for the year ended ${c.ye('ier')}</p>`][st];
  I.intro = [`<p>I report on the accounts of ${the} for the year ended ${c.ye('ier')}, which are set out in this document.</p>`, `<p>I have examined the accounts of ${the} for the year ended ${c.ye('ier')} which are shown in this document.</p>`, `<p>This report covers the accounts for the year ended ${c.ye('ier')} that follow or precede it in this pack.</p>`, ''][st];
  I.resp = [`<h3>Responsibilities and basis of report</h3><p>As the trustees${co ? ' (who are also the directors of the company for the purposes of company law)' : ''}, you are responsible for the preparation of the accounts in accordance with the terms of the ${act}. You consider that an audit is not required for this year under ${F.ierOld ? 'section 43(2)' : 'section 144(2)'} of the ${actS === 'Act' ? 'Act' : '1993 Act'} and that an independent examination is needed.</p>`,
    `<p>The trustees${co ? ' (also the company\'s directors)' : ''} prepare the accounts. They have decided that an audit is not needed and that an independent examination is right instead.</p>`,
    `<p>Responsibilities: the trustees${co ? ' and directors' : ''} are responsible for the accounts. They have confirmed an audit is not required and have asked for an independent examination.</p>`, `<p>The trustees${co ? ' (who are also directors)' : ''} are responsible for preparing the accounts. They believe an independent examination, not an audit, is appropriate this year.</p>`][st];
  I.s145 = [`<p>It is my responsibility to examine the accounts under ${sec145} and to state whether particular matters have come to my attention.</p>`, `<p>I carried out my examination under ${sec145}.</p>`, `<p>The examination is made under ${sec145}.</p>`, `<p>My report is given in accordance with ${sec145}.</p>`][st];
  I.dir = [`<p>In carrying out my examination I have followed ${dirs}.</p>`, `<p>I followed ${dirs}.</p>`, `<p>Procedures followed: ${dirs}.</p>`, `<p>I have followed the procedures set out in ${dirs}.</p>`][st];
  const body = S.examiner.body;
  const lim = S.limitTxt;
  I.qual = needed(c) ? [`<p>The charity's gross income exceeded ${lim}, and I confirm that I am a member of ${body}, a body listed in the ${act === 'Charities Act 2011' ? 'Act' : '1993 Act'}.</p>`, `<p>Because income was over ${lim}, I am a ${body} member, which is a listed body.</p>`, `<p>Qualification: member of ${body} (listed body). Gross income exceeded ${lim}.</p>`, `<p>As income exceeded ${lim} I am required to be, and am, a member of ${body}, a listed body.</p>`][st]
    : [`<p>I am independent of the charity and have the requisite ability and practical experience to carry out a proper examination.</p>`, `<p>I am independent of the charity and have the experience to examine its accounts.</p>`, '', `<p>I am a person independent of the charity with the requisite practical experience for this examination.</p>`][st];
  I.part16 = co ? [`<p>The company's trustees have told me that the company is entitled to the exemption from audit under Part 16 of the Companies Act 2006 and its members have not required an audit. I have no reason to believe an audit is required for the year under Part 16.</p>`, `<p>The directors say the company does not need an audit under Part 16 of the Companies Act 2006 and nothing I have seen suggests otherwise.</p>`, `<p>Audit exemption: under Part 16 of the Companies Act 2006 no audit is required; I have no reason to believe otherwise.</p>`, `<p>I have no reason to believe that an audit of the company's accounts is required under Part 16 of the Companies Act 2006.</p>`][st] : '';
  I.basis = [`<h3>Basis of independent examiner's report</h3><p>My examination was carried out in accordance with the Directions given by the Charity Commission. An examination includes a review of the accounting records kept by the ${co ? 'company' : 'charity'} and a comparison of the accounts presented with those records. It also includes consideration of any unusual items or disclosures in the accounts, and seeking explanations from you as trustees concerning any such matters. The procedures undertaken do not provide all the evidence that would be required in an audit, and consequently no opinion is given as to whether the accounts present a 'true and fair view'.</p>`,
    `<p>I looked at the accounting records, compared them with the accounts, and asked the trustees about anything unusual. This is less work than an audit, so I give no view on whether the accounts are 'true and fair'.</p>`, `<p>Scope: review of records, comparison with accounts, enquiries of trustees. This is not an audit and no opinion is given on a 'true and fair view'.</p>`, `<p>My examination consisted of reviewing the accounting records, comparing the accounts with them, and asking the trustees about unusual items. It is more limited than an audit and gives no assurance that the accounts are 'true and fair'.</p>`][st];
  const stmt = [];
  const kw = co ? 'section 386 of the Companies Act 2006' : rec130;
  stmt.push(['records', [`which gives me reasonable cause to believe that, in any material respect, the trustees have not met the requirements to ensure that proper accounting records are kept in accordance with ${kw}`, `to suggest that the trustees have failed to keep proper accounting records as required by ${kw}`, `that proper accounting records have not been kept in accordance with ${kw}`, `that gives me reasonable cause to believe the trustees have not kept accounting records in line with ${kw}`][st]]);
  stmt.push(['accord', ['that the accounts do not accord with those records', 'that the accounts do not accord with the records', 'that the accounts do not accord with the accounting records', 'indicating that the accounts do not accord with those records'][st]]);
  if (c.acc) stmt.push(['form', co ? ['that the accounts do not comply with the requirements of section 396 of the Companies Act 2006 and with the methods and principles of the Statement of Recommended Practice for accounting and reporting by charities, other than any requirement that the accounts give a true and fair view, which is not a matter considered as part of an independent examination', 'that the accounts do not meet section 396 of the Companies Act 2006 or the charities SORP (apart from the true and fair view, which is not part of this examination)', 'that the accounts do not comply with section 396 of the Companies Act 2006 and the methods and principles of the charities Statement of Recommended Practice (true and fair view excepted)', 'that the accounts fail to comply with section 396 of the Companies Act 2006 and with the methods and principles of the Statement of Recommended Practice for charities (other than the true and fair view requirement, which is outside this examination)'][st]
    : ['that the accounts do not comply with the accounting requirements of the Charities (Accounts and Reports) Regulations 2008 (the form and content requirements), other than any requirement that the accounts give a true and fair view, which is not a matter considered as part of an independent examination', 'that the accounts do not follow the form and content rules in the Charities (Accounts and Reports) Regulations 2008 (apart from the true and fair view, which is not part of this examination)', 'that the accounts do not comply with the form and content requirements of the Charities (Accounts and Reports) Regulations 2008', 'that the accounts do not comply with the applicable form and content requirements in the Charities (Accounts and Reports) Regulations 2008, other than the true and fair view requirement, which is not a matter considered in an independent examination'][st]]);
  stmt.push(['understanding', ['to which, in my opinion, attention should be drawn in order to enable a proper understanding of the accounts to be reached', 'that needs to be drawn to your attention so that the accounts can be properly understood', 'to which attention should be drawn to enable a proper understanding of the accounts to be reached', 'which in my opinion should be drawn to attention to enable a proper understanding of the accounts to be reached'][st]]);
  const items = stmt.filter(([k]) => !drop.has(k)).map(([, t]) => t);
  const intro = [`<p>In connection with my examination, no matter has come to my attention:</p>`, `<p>Nothing came to my attention during the examination:</p>`, `<p>Statement - in connection with my examination no matter has come to my attention:</p>`, `<p>I report that, in connection with my examination, no matter has come to my attention:</p>`][st];
  const li = items.map((t, i) => `<li>${t}${i < items.length - 1 ? (st === 0 ? ';' : st === 3 ? ';' : '') : '.'}${st === 0 && i === items.length - 2 ? ' or' : ''}</li>`).join('');
  const list = (st === 2 ? '<ol type="i">' : '<ul>') + li + (st === 2 ? '</ol>' : '</ul>');
  const op = F.ierAudit ? (F.ierAudit === 'a' ? `<h3>Opinion</h3><p>In my opinion the accounts give a true and fair view of the state of affairs of the ${co ? 'company' : 'charity'} as at ${c.ye('ier')} and of its incoming resources and application of resources for the year then ended.</p>`
    : `<h3>Opinion on the accounts</h3><p>I have conducted my work in accordance with International Standards on Auditing (UK) and, in my opinion, the accounts give a true and fair view of the financial position of the ${co ? 'company' : 'charity'} and have been properly prepared.</p>`) : '';
  const ph = F.placeholder && F.placeholder.where === 'ier' ? `<p class="ph">${F.placeholder.text}</p>` : '';
  const idParts = [];
  const nameB = F.ierId === 'name' ? '' : `<b>${ex.name}</b>`;
  idParts.push(`<p class="sigline">Signed: ${nameB || '<span style="display:inline-block;min-width:150px;border-bottom:1px solid #000">&nbsp;</span>'}</p>`);
  if (F.ierId !== 'address') idParts.push(`<p>${ex.firm}<br>${ex.addr.join('<br>')}</p>`);
  if (F.ierId !== 'date') idParts.push(`<p>Date: ${c.date(F.datesOrder ? S.ierDateEarly : S.ierDate)}</p>`);
  const parts = [I.head, I.intro];
  const secs = [['resp', I.resp], ['s145', I.s145], ['dir', I.dir], ['qual', I.qual], ['part16', I.part16]];
  for (const [k, v] of secs) if (!drop.has(k) && v) parts.push(v);
  parts.push(I.basis, intro, list, op, ph, idParts.join(''));
  return `<section class="pg">${parts.join('')}</section>`;
}

export function pageHTML(c, M, N) {
  const S = c.S, F = c.F, pages = [];
  const make = { cover: () => (S.cover ? `<section class="pg">${S.cover(c)}</section>` : ''), tar: () => (F.noTar ? '' : renderTar(c)), ier: () => (F.noIer ? '' : renderIER(c, F)),
    acct: () => (F.noAccounts ? '' : c.acc ? renderSofa(c, M) : renderRPAccount(c, M)), pos: () => (c.acc ? renderBS(c, M) : renderRPPos(c, M)), notes: () => (S.noteGroups || S.rpNotes ? renderNotes(c, M, N, F) : '') };
  for (const k of S.order) pages.push(make[k]());
  const rh = '';
  return `<!doctype html><html><head><meta charset="utf-8"><title>${c.name}</title><style>${BASE_CSS}${S.css || ''}</style></head><body>${rh}${pages.join('')}</body></html>`;
}
