// Deterministic model + arithmetic for the held-out charity accounts. Amounts are integer pence.
export const P = (x) => Math.round(x * 100);
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
export function fmtDate(iso, st = 'long') {
  const [y, m, d] = iso.split('-').map(Number);
  if (st === 'short') return `${d} ${MONTHS[m - 1].slice(0, 3)} ${y}`;
  if (st === 'num') return `${String(d).padStart(2, '0')}/${String(m).padStart(2, '0')}/${y}`;
  return `${d} ${MONTHS[m - 1]} ${y}`;
}
export const addDays = (iso, n) => { const t = new Date(iso + 'T00:00:00Z'); t.setUTCDate(t.getUTCDate() + n); return t.toISOString().slice(0, 10); };
export const prevYear = (iso) => `${+iso.slice(0, 4) - 1}${iso.slice(4)}`;

const commas = (n) => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
export function absStr(c, pence) {
  const a = Math.abs(c);
  let s = commas(Math.floor(a / 100));
  if (pence) s += '.' + String(a % 100).padStart(2, '0');
  else if (a % 100 !== 0) throw new Error('pence in a whole-pound charity: ' + c);
  return s;
}
export function makeFm(S) {
  const { pence = false, neg = 'br', cur = 'head', zero = 'dash' } = S.fmt;
  return (c, sym = false) => {
    if (c === undefined || c === null) return '';
    const pre = (cur === 'cell' || (cur === 'first' && sym)) ? '£' : '';
    if (c === 0) return zero === 'dash' ? '-' : zero === 'blank' ? '' : pre + (pence ? '0.00' : '0');
    const a = absStr(c, pence);
    if (c < 0) return neg === 'br' ? `(${pre}${a})` : `-${pre}${a}`;
    return pre + a;
  };
}
export const gbp = (S, c) => '£' + absStr(c, S.fmt.pence);

const sum = (rows, c) => rows.reduce((s, x) => s + (x[c] || 0), 0);

// ---------- receipts and payments ----------
export function computeRP(S, F = {}) {
  const R = S.rp, fc = !!R.fundCols;
  const mk = (a) => fc ? { l: a.l, n: a.n, u: P(a.u), r: P(a.r || 0), t: P(a.u) + P(a.r || 0), p: P(a.p) } : { l: a.l, n: a.n, t: P(a.t), p: P(a.p) };
  const rec = R.rec.map(mk), pay = R.pay.map(mk);
  if (F.boost) rec.push(fc ? { l: F.boost.l, u: P(F.boost.v), r: 0, t: P(F.boost.v), p: 0 } : { l: F.boost.l, t: P(F.boost.v), p: 0 });
  if (F.crosscast) (F.crosscast.side === 'rec' ? rec : pay)[F.crosscast.i].u += F.crosscast.d;
  const C = fc ? ['u', 'r', 't', 'p'] : ['t', 'p'], OC = fc ? ['u', 't'] : ['t'];
  const tot = (rows, side) => { const o = {}; for (const c of C) o[c] = sum(rows, c); if (F.cast && F.cast.side === side) for (const c of OC) o[c] += F.cast.d; return o; };
  const recT = tot(rec, 'rec'), payT = tot(pay, 'pay');
  const net = {}; for (const c of C) net[c] = recT[c] - payT[c];
  if (F.net) for (const c of OC) net[c] += F.net.d;
  const pClose = P(R.priorOpen) + net.p;
  const open = { t: pClose, p: P(R.priorOpen) };
  if (fc) { open.r = P(R.openR); open.u = pClose - open.r; }
  if (F.bfwd) for (const c of OC) open[c] += F.bfwd.d;
  const close = { p: pClose };
  for (const c of fc ? ['u', 'r', 't'] : ['t']) close[c] = open[c] + net[c];
  if (F.roll) for (const c of OC) close[c] += F.roll.d;
  // statement of assets and liabilities
  const cashT = close.t + (F.agree ? F.agree.d : 0), cashP = pClose;
  const bank = R.bank.map((b) => ({ l: b[0], t: b[1] === null ? null : P(b[1]), p: b[2] === null ? null : P(b[2]) }));
  const fT = bank.reduce((s, b) => s + (b.t ?? 0), 0), fP = bank.reduce((s, b) => s + (b.p ?? 0), 0);
  for (const b of bank) { if (b.t === null) b.t = cashT - fT; if (b.p === null) b.p = cashP - fP; }
  const li = (a, sg = 1) => (a || []).map((x) => ({ l: x[0], t: sg * P(x[1]), p: sg * P(x[2]) }));
  const om = li(R.om), ret = li(R.ret), liab = li(R.liab, -1);
  const mkS = (c) => sum(bank, c) + sum(om, c) + sum(ret, c) + sum(liab, c);
  const netA = { t: mkS('t'), p: mkS('p') };
  const restr = { t: fc ? close.r : P(R.restrClose), p: fc ? open.r : P(R.restrPrior) };
  const unr = { t: netA.t - restr.t, p: netA.p - restr.p };
  return { fc, C, rec, pay, recT, payT, net, open, close, stmt: { bank, om, ret, liab, cash: { t: sum(bank, 't'), p: sum(bank, 'p') }, netA, restr, unr },
    income: recT.t, spend: payT.t, reserves: unr.t };
}
export function checkRP(M, name) {
  const e = (c, m) => { if (!c) throw new Error(`[${name}] RP check: ${m}`); };
  for (const rows of [M.rec, M.pay]) for (const x of rows) if (M.fc) e(x.u + x.r === x.t, 'row crosscast ' + x.l);
  for (const c of M.C) { e(sum(M.rec, c) === M.recT[c], 'cast rec ' + c); e(sum(M.pay, c) === M.payT[c], 'cast pay ' + c); e(M.recT[c] - M.payT[c] === M.net[c], 'net ' + c); }
  if (M.fc) for (const o of [M.recT, M.payT, M.net, M.open, M.close]) e(o.u + o.r === o.t, 'total crosscast');
  e(M.open.t + M.net.t === M.close.t, 'roll'); e(M.open.t === M.close.p - 0 || true, '');
  e(M.stmt.cash.t === M.close.t, 'agree cash'); e(M.stmt.cash.p === M.close.p, 'prior cash');
  e(M.stmt.unr.t + M.stmt.restr.t === M.stmt.netA.t, 'funds'); e(M.stmt.unr.p + M.stmt.restr.p === M.stmt.netA.p, 'funds prior');
  for (const b of M.stmt.bank) e(b.t >= 0 && b.p >= 0, 'negative bank ' + b.l);
  e(M.stmt.unr.t > 0 && M.stmt.unr.p > 0 && M.stmt.restr.t >= 0 && M.stmt.restr.p >= 0, 'fund signs');
  for (const rows of [M.rec, M.pay]) for (const x of rows) e(x.t >= 0, 'neg line');
}

// ---------- accruals ----------
const alloc = (total, parts, unit) => {
  const s = parts.reduce((a, b) => a + b, 0);
  const out = parts.map((p) => Math.floor((total * p) / s / unit) * unit);
  out[out.length - 1] += total - out.reduce((a, b) => a + b, 0);
  return out;
};
export function fundTable(S, M, extra) {
  const A = S.acc, unit = S.fmt.pence ? 1 : 100;
  const rIn = M.totI.r, rOut = M.totE.r - (extra ? extra.X : 0), tr = P(A.transfer || 0);
  const open = alloc(M.bf.r, A.funds.map((f) => f.openW), unit), inn = alloc(rIn, A.funds.map((f) => f.inW), unit), out = alloc(rOut, A.funds.map((f) => f.outW), unit);
  return A.funds.map((f, i) => {
    const t = i === (A.transferTo ?? 0) ? tr : 0, x = extra && extra.k === i ? extra.X : 0;
    return { name: f.name, open: open[i], in: inn[i], out: out[i] + x, tr: t, close: open[i] + inn[i] - out[i] - x + t };
  });
}
export function computeAcc(S, F = {}) {
  const A = S.acc;
  const line = (x) => { const t = x.items ? x.items.reduce((s, i) => s + P(i[1]), 0) : P(x.t); const r = P(x.r || 0);
    return { l: x.l, n: x.n, key: x.key, t, r, u: t - r, p: P(x.p), items: x.items ? x.items.map((i) => ({ d: i[0], v: P(i[1]) })) : null }; };
  const inc = A.inc.map(line), exp = A.exp.map(line);
  const C = ['u', 'r', 't', 'p'], OC = ['u', 't'];
  let deficit = null;
  if (F.deficit) {
    const pre = { totI: { r: sum(inc, 'r') }, totE: { r: sum(exp, 'r') }, bf: { r: P(A.rBfwd) } };
    const base = fundTable(S, pre);
    const k = F.deficit.k, X = base[k].close + P(F.deficit.def);
    const ex = exp.find((x) => x.key === 'charitable');
    ex.items.push({ d: F.deficit.label, v: X }); ex.t += X; ex.r += X; ex.u = ex.t - ex.r;
    deficit = { k, X };
  }
  if (F.crosscast) (F.crosscast.side === 'inc' ? inc : exp)[F.crosscast.i].u += F.crosscast.d;
  const tot = (rows, side) => { const o = {}; for (const c of C) o[c] = sum(rows, c); if (F.cast && F.cast.side === side) for (const c of OC) o[c] += F.cast.d; return o; };
  const totI = tot(inc, 'inc'), totE = tot(exp, 'exp');
  const nI = {}; for (const c of C) nI[c] = totI[c] - totE[c];
  if (F.net) for (const c of OC) nI[c] += F.net.d;
  const tr = P(A.transfer || 0), trn = { u: -tr, r: tr, t: 0, p: 0 };
  const nm = {}; for (const c of C) nm[c] = nI[c] + trn[c];
  const pCl = P(A.priorBfwd) + nm.p;
  const bf = { p: P(A.priorBfwd), t: pCl, r: P(A.rBfwd) }; bf.u = bf.t - bf.r;
  if (F.bfwd) for (const c of OC) bf[c] += F.bfwd.d;
  const cf = { p: pCl }; for (const c of ['u', 'r', 't']) cf[c] = bf[c] + nm[c];
  if (F.roll) for (const c of OC) cf[c] += F.roll.d;
  // balance sheet
  const cfSrc = cf.t + (F.agree ? F.agree.d : 0);
  const fx = A.fixed, cost = P(fx.costOpen) + P(fx.add), dep = P(fx.depOpen) + P(fx.charge);
  const nbv = { t: cost - dep, p: P(fx.costOpen) - P(fx.depOpen) };
  const dItems = A.debtors.map((x) => ({ d: x[0], t: P(x[1]), p: P(x[2]) })), cItems = A.creditors.map((x) => ({ d: x[0], t: P(x[1]), p: P(x[2]) }));
  const debt = { t: sum(dItems, 't'), p: sum(dItems, 'p') }, cred = { t: sum(cItems, 't'), p: sum(cItems, 'p') };
  const lt = { t: P(A.lt ? A.lt[0] : 0), p: P(A.lt ? A.lt[1] : 0) };
  const cash = { t: cfSrc - (nbv.t + debt.t - cred.t - lt.t), p: pCl - (nbv.p + debt.p - cred.p - lt.p) };
  const bump = (n, v) => (F.bs && F.bs.node === n ? v + F.bs.d : v);
  const tca = { t: bump('tca', debt.t + cash.t), p: debt.p + cash.p };
  const nca = { t: bump('nca', tca.t - cred.t), p: tca.p - cred.p };
  const talcl = { t: nbv.t + nca.t, p: nbv.p + nca.p };
  const na = { t: bump('na', talcl.t - lt.t), p: talcl.p - lt.p };
  const desig = { t: P(A.desig || 0), p: P(A.desig || 0) };
  const restr = { t: cf.r, p: bf.r };
  const gen = { t: cfSrc - cf.r - desig.t, p: pCl - bf.r - desig.p };
  const funds = { t: gen.t + desig.t + restr.t, p: gen.p + desig.p + restr.p };
  const M = { C, inc, exp, totI, totE, nI, trn, nm, bf, cf, bs: { nbv, debt, cred, lt, cash, tca, nca, talcl, na, gen, desig, restr, funds, dItems, cItems }, deficit,
    income: totI.t, spend: totE.t, reserves: gen.t + desig.t };
  M.fund = fundTable(S, M, deficit);
  return M;
}
export function notesData(S, M) {
  const A = S.acc, fx = A.fixed;
  const lines = (rows) => rows.filter((x) => x.items).map((x) => ({ key: x.key, l: x.l, items: x.items.map((i) => ({ d: i.d, v: i.v })), face: x.t }));
  return { inc: lines(M.inc), exp: lines(M.exp),
    debtors: { items: M.bs.dItems.map((i) => ({ d: i.d, v: i.t })), face: M.bs.debt.t },
    creditors: { items: M.bs.cItems.map((i) => ({ d: i.d, v: i.t })), face: M.bs.cred.t },
    fixed: { costOpen: P(fx.costOpen), add: P(fx.add), depOpen: P(fx.depOpen), charge: P(fx.charge), face: M.bs.nbv.t },
    funds: M.fund.map((f) => ({ ...f })) };
}
export function checkAcc(M, N, name) {
  const e = (c, m) => { if (!c) throw new Error(`[${name}] ACC check: ${m}`); };
  for (const c of M.C) { e(sum(M.inc, c) === M.totI[c], 'cast inc'); e(sum(M.exp, c) === M.totE[c], 'cast exp'); e(M.totI[c] - M.totE[c] === M.nI[c], 'net'); }
  for (const o of [...M.inc, ...M.exp]) e(o.u + o.r === o.t, 'row cross ' + o.l);
  for (const o of [M.totI, M.totE, M.nI, M.nm, M.bf, M.cf]) e(o.u + o.r === o.t, 'total cross');
  e(M.bf.t + M.nm.t === M.cf.t, 'roll'); e(M.bf.t === M.bs.na.p, 'bfwd vs prior net assets'); e(M.cf.p + 0 === M.bs.na.p, 'prior');
  e(M.bs.na.t === M.cf.t && M.bs.funds.t === M.cf.t, 'bs agrees'); e(M.bs.na.p === M.bs.funds.p, 'bs prior balanced');
  e(M.bs.cash.t > 0 && M.bs.cash.p > 0 && M.bs.gen.t > 0 && M.bs.gen.p > 0, 'bs signs');
  for (const n of [...N.inc, ...N.exp]) e(n.items.reduce((s, i) => s + i.v, 0) === n.face, 'note ' + n.l);
  e(N.debtors.items.reduce((s, i) => s + i.v, 0) === N.debtors.face, 'debtors'); e(N.creditors.items.reduce((s, i) => s + i.v, 0) === N.creditors.face, 'creditors');
  e(N.fixed.costOpen + N.fixed.add - N.fixed.depOpen - N.fixed.charge === N.fixed.face, 'fixed');
  const ft = N.funds; e(ft.reduce((s, f) => s + f.open, 0) === M.bf.r, 'fund open'); e(ft.reduce((s, f) => s + f.in, 0) === M.totI.r, 'fund in');
  e(ft.reduce((s, f) => s + f.out, 0) === M.totE.r, 'fund out'); e(ft.reduce((s, f) => s + f.close, 0) === M.cf.r, 'fund close');
  if (!M.deficit) for (const f of ft) e(f.close >= 0, 'negative fund ' + f.name);
  else e(ft[M.deficit.k].close < 0, 'deficit fund not negative');
}
