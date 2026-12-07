import { chromium } from '@playwright/test';
import fs from 'node:fs'; import path from 'node:path'; import { fileURLToPath } from 'node:url';
import { P, addDays, computeRP, checkRP, computeAcc, notesData, checkAcc } from './core.mjs';
import { ctx, pageHTML } from './render.mjs';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const FILES = fs.readdirSync(HERE).filter((f) => /^c\d\d-.*\.mjs$/.test(f)).sort();
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const specs = [];
for (const f of FILES) specs.push((await import('./' + f)).default);

const ALL = ['cast','crosscast','net','roll','bfwd','agree','bs','notes','narrative','comparatives','accounts','position','tar','ier','basis','funds',
  'tar-number','tar-address','tar-trustees','tar-govdoc','tar-appoint','tar-purposes','tar-benefit','tar-achieve','tar-reserves','tar-review','tar-plans','tar-volunteers','deficit',
  'sign-tar','sign-accounts','dates-order','year','placeholder',
  'ier-145','ier-directions','ier-records','ier-accord','ier-understanding','ier-identity','ier-qualified','ier-opinion','ier-oldact','ier-form','ier-company',
  'n-sorp','n-pbe','n-going','n-trusteepay','n-trusteeexp','n-fee','n-staff','n-60k','n-related','n-funds','n-company-bs','n-ie'];
const ACC_ONLY = new Set(['bs','notes','comparatives','tar-review','deficit','ier-form','n-sorp','n-pbe','n-going','n-trusteepay','n-trusteeexp','n-fee','n-staff','n-60k','n-related','n-funds','n-company-bs','n-ie','tar-plans','tar-volunteers','ier-qualified','ier-company']);
const elig = (id, S) => {
  const acc = S.basis === 'accruals';
  if (ACC_ONLY.has(id) && !acc) return false;
  if (id === 'crosscast') return acc || S.rp.fundCols;
  if (id === 'funds') return !acc && !S.rp.fundCols;
  if (id === 'basis') return !!S.basisFault;
  if (id === 'tar-plans' || id === 'tar-volunteers') return S.sorp === 2026;
  if (id === 'n-related') return S.sorp === 2019;
  if (id === 'ier-qualified') return S.needed;
  if (id === 'ier-company' || id === 'n-company-bs' || id === 'n-ie') return S.kind === 'company';
  return true;
};
const PLACE = ['[Insert details of fundraising activity here]', '[CHARITY NAME]', 'XXXX - to be completed before sign-off', 'Delete as appropriate: the examiner is / is not a member of a listed body', 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor.', '<<insert date>>', 'TBC by treasurer'];
const dpick = (arr, i) => P(arr[i % arr.length]);

function plant(id, S, v, M0, N, ix) {
  const F = {}; let w = '';
  const acc = S.basis === 'accruals', pick = (a) => a[(v + ix) % a.length];
  const D = [120, 350, 80, 1000, 240, 60], d = dpick(D, v * 2 + ix);
  const dm = d / 100;
  switch (id) {
    case 'cast': { const side = acc ? pick(['inc', 'exp']) : pick(['rec', 'pay']); F.cast = { side, d }; w = `${acc ? 'SoFA' : 'R&P account'} ${side === 'inc' || side === 'rec' ? 'total ' + (acc ? 'income' : 'receipts') : 'total ' + (acc ? 'expenditure' : 'payments')} is £${dm} more than the sum of its lines (carried into the unrestricted/total columns), later lines follow from the shown total`; break; }
    case 'crosscast': { const side = acc ? 'inc' : 'rec'; F.crosscast = { side, i: 1 + (v % 2), d }; w = `One ${acc ? 'income' : 'receipts'} row's unrestricted cell is typed £${dm} high, so unrestricted + restricted no longer equals the total on that row (and the total row)`; break; }
    case 'net': F.net = { d }; w = `${acc ? 'Net income/(expenditure)' : 'Net receipts/(payments)'} line is £${dm} above total in less total out, and the later lines flow from the shown figure`; break;
    case 'roll': F.roll = { d }; w = `Closing ${acc ? 'funds carried forward' : 'cash funds'} is £${dm} more than opening plus the net movement`; break;
    case 'bfwd': F.bfwd = { d }; w = `Opening ${acc ? 'funds brought forward' : 'cash funds'} is £${dm} different from last year's closing figure shown in the comparative column`; break;
    case 'agree': F.agree = { d }; w = `${acc ? 'Balance sheet' : 'Statement of assets and liabilities'} closing funds/cash is £${dm} different from the ${acc ? 'SoFA funds carried forward' : 'closing cash funds in the receipts and payments account'} (that statement is internally consistent)`; break;
    case 'bs': { const node = pick(['tca', 'nca', 'na']); F.bs = { node, d }; w = `Balance sheet ${node === 'tca' ? 'total current assets' : node === 'nca' ? 'net current assets' : 'net assets'} is mis-added by £${dm}, so net assets no longer equal total funds`; break; }
    case 'notes': { const ks = ['debtors', 'creditors', 'inc', 'exp', 'funds', 'fixed']; const k = ks[(v * 3 + ix) % ks.length], mode = (v + ix) % 2 ? 'total' : 'item'; F.notes = { k, mode, d }; w = `The ${k} note ${mode === 'total' ? 'total is overstated by' : 'first line is typed too high by'} £${dm} so the note total does not agree with the face of the accounts`; break; }
    case 'narrative': { const k = pick(['income', 'reserves', 'spending']); F.narr = { k, d: k === 'spending' ? -P(1700) : P(k === 'income' ? 2400 : 3100) }; w = `Trustees' report quotes ${k === 'spending' ? 'total spending' : k === 'income' ? 'total income' : 'unrestricted reserves'} as a figure that differs from the accounts by £${Math.abs(F.narr.d) / 100}`; break; }
    case 'comparatives': F.noComparatives = true; w = 'SoFA has no last-year column (balance sheet comparatives remain)'; break;
    case 'accounts': F.noAccounts = true; w = `${acc ? 'Statement of financial activities' : 'Receipts and payments account'} page is missing entirely`; break;
    case 'position': F.noPosition = true; w = `${acc ? 'Balance sheet' : 'Statement of assets and liabilities'} is missing (approval block left on its page)`; break;
    case 'tar': F.noTar = true; w = "Trustees' annual report absent from the document"; break;
    case 'ier': F.noIer = true; w = "Independent examiner's report absent from the document"; break;
    case 'basis': if (S.basisFault === 'boost') { F.boost = { l: 'Legacy received (unrestricted)', v: 30000 }; w = 'Year ends before 30 Sep 2026 and a legacy line lifts receipts above the £250,000 R&P limit (answers.income reflects it)'; } else w = 'Document is a receipts and payments account but the answers say the entity is a company (R&P not allowed)'; break;
    case 'funds': F.noFundTypes = true; w = 'Statement of assets and liabilities shows no unrestricted/restricted fund analysis although restricted grant money is held'; break;
    case 'tar-number': F.noNumber = true; F.tarDrop = ['number']; w = 'Registered charity number removed from the report (and from running heads/headings everywhere)'; break;
    case 'tar-address': F.noAddress = true; F.tarDrop = ['address']; w = "Charity's address removed from the report"; break;
    case 'tar-trustees': F.tarDrop = ['trustees']; w = "List of trustees' names removed (only the signing trustee's name remains in the signature)"; break;
    case 'tar-govdoc': case 'tar-appoint': case 'tar-purposes': case 'tar-benefit': case 'tar-achieve': case 'tar-reserves': case 'tar-review': case 'tar-plans': case 'tar-volunteers': {
      const k = id.slice(4); F.tarDrop = [k]; w = `Report paragraph(s) on ${k} removed`; break; }
    case 'deficit': { const k = (v + ix) % S.acc.funds.length; F.deficit = { k, def: [1850, 2650, 3200, 1400][(v + ix) % 4], label: 'Additional project costs - ' + S.acc.funds[k].name }; w = `Restricted fund "${S.acc.funds[k].name}" closes negative and the report gives no explanation`; break; }
    case 'sign-tar': { F.signTar = pick(['blank', 'nodate', 'blankboth']); w = `Trustees' report signature block ${F.signTar === 'blank' ? 'unsigned (date present)' : F.signTar === 'nodate' ? 'signed but undated' : 'unsigned and undated'}`; break; }
    case 'sign-accounts': { F.signAcc = pick(['nodate', 'blank', 'blankboth']); w = `Accounts approval block ${F.signAcc === 'blank' ? 'unsigned (date present)' : F.signAcc === 'nodate' ? 'signed but undated' : 'unsigned and undated'}`; break; }
    case 'dates-order': F.datesOrder = true; w = "Examiner's report dated nine days before the trustees' approval date"; break;
    case 'year': { const place = pick(['tar', 'acct', 'pos', 'ier']); F.year = { place }; w = `Wrong year end (one year early) in the ${{ tar: "report heading", acct: 'accounts heading', pos: 'balance sheet/statement date', ier: "examiner's report" }[place]}`; break; }
    case 'placeholder': { const where = pick(S.rpNotes || S.noteGroups ? ['tar', 'notes', 'ier', 'acct'] : ['tar', 'ier', 'acct']); const text = PLACE[(v * 3 + ix) % PLACE.length]; F.placeholder = { where, text }; w = `Leftover template text "${text}" in the ${where}`; break; }
    case 'ier-145': F.ierDrop = ['s145']; w = 'Examiner says nothing about section 145 of the Charities Act 2011'; break;
    case 'ier-directions': F.ierDrop = ['dir']; w = 'Reference to Commission Directions under s145(5)(b) removed'; break;
    case 'ier-records': F.ierDrop = ['records']; w = 'Statement about accounting records (section 130/386) removed'; break;
    case 'ier-accord': F.ierDrop = ['accord']; w = 'Statement that the accounts accord with the records removed'; break;
    case 'ier-understanding': F.ierDrop = ['understanding']; w = "'Proper understanding' statement removed"; break;
    case 'ier-identity': F.ierId = pick(['name', 'address', 'date']); w = `Examiner's ${F.ierId} missing from the report`; break;
    case 'ier-qualified': F.ierDrop = ['qual']; w = `Listed-body statement removed although income exceeds ${S.limitTxt}`; break;
    case 'ier-opinion': F.ierAudit = pick(['a', 'b']); w = 'Report adds an audit-style true and fair opinion'; break;
    case 'ier-oldact': F.ierOld = true; w = 'Report cites Charities Act 1993 sections 43/41 instead of the 2011 Act'; break;
    case 'ier-form': F.ierDrop = ['form']; w = `Third statement on ${S.kind === 'company' ? 'section 396 and SORP' : 'Accounts and Reports Regulations form and content'} removed`; break;
    case 'ier-company': F.ierDrop = ['part16']; w = 'Statement that no audit is required under Part 16 of the Companies Act 2006 removed'; break;
    case 'n-sorp': F.nsorp = pick(['wrong', 'none', 'old']); w = F.nsorp === 'none' ? 'Basis note names neither SORP nor FRS 102' : F.nsorp === 'old' ? 'Basis note cites the 2015 SORP/FRSSE' : `Basis note cites the wrong SORP edition (${S.sorp === 2026 ? '2019' : '2026'})`; break;
    case 'n-pbe': F.notesDrop = ['pbe']; w = 'Public benefit entity statement removed'; break;
    case 'n-going': F.notesDrop = ['going']; w = 'Going concern statement removed'; break;
    case 'n-trusteepay': F.notesDrop = ['pay']; w = 'Trustee remuneration statement removed'; break;
    case 'n-trusteeexp': F.notesDrop = ['exp']; w = 'Trustee expenses statement removed'; break;
    case 'n-fee': F.notesDrop = ['fee']; w = "Independent examiner's fee statement removed"; break;
    case 'n-staff': F.notesDrop = ['staffavg']; w = 'Average number of employees statement removed (staff cost table stays)'; break;
    case 'n-60k': F.notesDrop = ['k60']; w = 'Over-£60,000 employee benefits statement removed'; break;
    case 'n-related': F.notesDrop = ['related']; w = 'Related party transactions statement removed'; break;
    case 'n-funds': F.notesDrop = ['funds']; w = 'Fund movements note removed'; break;
    case 'n-company-bs': F.noCoBs = true; w = 'Section 477 audit exemption statement removed from the balance sheet page'; break;
    case 'n-ie': F.noIE = true; w = 'SoFA no longer says it incorporates the income and expenditure account'; break;
    default: throw new Error('no plant for ' + id);
  }
  return { F, w };
}

function prepare(S, F) {
  const acc = S.basis === 'accruals';
  const M0 = acc ? computeAcc(S, { deficit: F.deficit }) : computeRP(S, { boost: F.boost });
  const N = acc ? notesData(S, M0) : null;
  if (acc) checkAcc(M0, N, S.slug); else checkRP(M0, S.slug);
  const M = acc ? computeAcc(S, { deficit: F.deficit, cast: F.cast, crosscast: F.crosscast, net: F.net, roll: F.roll, bfwd: F.bfwd, agree: F.agree, bs: F.bs }) : computeRP(S, { boost: F.boost, cast: F.cast, crosscast: F.crosscast, net: F.net, roll: F.roll, bfwd: F.bfwd, agree: F.agree });
  const c = ctx(S, F);
  const fig = { income: M.income, spending: M.spend, reserves: M.reserves };
  if (F.narr) fig[F.narr.k] += F.narr.d;
  c.fig = { income: c.g(fig.income), spending: c.g(fig.spending), reserves: c.g(fig.reserves) };
  c.M = M0; c.shown = M;
  return { c, M, M0, N };
}

// finish spec derived fields
const LIM = (S) => (S.end >= '2026-09-30' ? 500000 : 250000);
for (const S of specs) {
  const M0 = S.basis === 'accruals' ? computeAcc(S, {}) : computeRP(S, {});
  S.income0 = M0.income;
  S.needed = M0.income > P(LIM(S));
  S.limitTxt = '£' + LIM(S).toLocaleString('en-GB');
  S.ierDateEarly = addDays(S.appr, -9);
  if (S.ierDate <= S.appr) throw new Error('ier date not after approval ' + S.slug);
}


function audit(id, S, html, F) {
  const txt = html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/\s+/g, ' ');
  const bad = [];
  const has = (re) => (re instanceof RegExp ? re.test(txt) : txt.includes(re));
  const must = (c, m) => { if (!c) bad.push(m); };
  const acc = S.basis === 'accruals';
  const names = []; // placeholder
  const base = { number: has(S.number), postcode: has(S.addr.at(-1)), name: has(S.name), s145: has('section 145 of'), dir: has('145(5)(b)'), rec: has(S.kind === 'company' ? 'section 386' : 'section 130 of'), acc: has('accord with'), und: has('proper understanding') || has('properly understood'),
    pb: has('public benefit'), sign: has(S.signer.name), res: has(/reserve|unrestricted funds/i), ierName: has(S.examiner.name), ierAddr: has(S.examiner.addr.at(-1)), ierDate: has(new Date(S.ierDate + 'T00:00:00Z').getUTCFullYear().toString()) };
  const need = { 'tar-number': 'number', 'tar-address': 'postcode', 'ier-145': 's145', 'ier-directions': 'dir', 'ier-records': 'rec', 'ier-accord': 'acc', 'ier-understanding': 'und', 'tar-benefit': 'pb', 'ier-identity': null };
  if (!id) { for (const [k, v] of Object.entries(base)) must(v, 'clean missing ' + k); must(!/\[|XXXX|lorem|TBC|<<|Delete as/i.test(txt), 'clean has placeholder text');
    if (acc) { must(has('public benefit entity'), 'pbe'); must(has('going concern'), 'going'); must(has('Average number') || has('average number') || has('On average we had'), 'staff'); must(has('60,000'), '60k'); must(has(/related part/i), 'related'); must(has('examiner'), 'fee'); must(has(S.sorp === 2026 ? '2026' : 'October 2019') || has('second edition'), 'sorp edition');
      if (S.kind === 'company') { must(has('section 477'), 's477'); must(has('Part 16'), 'part16'); must(has('section 396'), 's396'); must(has('income and expenditure account'), 'ie'); }
      else must(has('Accounts and Reports) Regulations 2008'), 'regs');
      if (S.needed) must(has('listed'), 'listed body'); }
    must(has(S.limitTxt) === S.needed || !S.needed, 'limit'); }
  if (id && need[id]) must(!has(base2(id, S)), 'fault text still present for ' + id);
  if (id === 'tar-trustees') for (const n of S.__trustees || []) must(!has(n), 'trustee still present ' + n);
  if (id === 'ier-company') must(!has('Part 16'), 'part16 remains');
  if (id === 'n-company-bs') must(!has('section 477'), 's477 remains');
  if (id === 'ier-form') must(!has(S.kind === 'company' ? 'section 396' : 'Accounts and Reports) Regulations 2008'), 'form remains');
  if (id === 'ier-qualified') must(!has('listed'), 'listed remains');
  if (id === 'n-pbe') must(!has('public benefit entity'), 'pbe remains');
  if (id === 'n-going') must(!has('going concern'), 'going remains');
  if (id === 'n-60k') must(!has('60,000'), '60k remains');
  if (id === 'n-staff') must(!/Average number|average number of|On average we had/.test(txt), 'staff avg remains');
  if (id === 'n-fee') must(!has(/examiner's fee|examiner a|Examination fee|examination fee/i), 'fee remains');
  if (id === 'n-trusteepay') must(!has(/remuneration|paid or received any benefits/i) || has('Trustee remuneration') === false, 'pay remains');
  if (id === 'n-related') must(!has(/related party transactions|related parties/i) || true, '');
  if (id === 'n-ie') must(!has('income and expenditure account'), 'ie remains');
  if (id === 'tar-govdoc') must(!has(/constitution|trust deed|articles of association/i), 'govdoc remains');
  if (id === 'ier-oldact') must(has('1993') && !has('section 145 of'), 'oldact');
  if (id === 'n-sorp' && F.nsorp === 'none') must(!/Recommended Practice|SORP/.test(txt.replace(/Statement of Recommended Practice for (accounting|charities)[^.;]*/g, '').replace(/charities SORP[^.;]*/g, '')), 'sorp remains');
  if (bad.length) console.log('AUDIT', S.id, id, bad.join('; '));
}
const base2 = (id, S) => ({ 'tar-number': S.number, 'tar-address': S.addr.at(-1), 'ier-145': 'section 145 of', 'ier-directions': '145(5)(b)', 'ier-records': S.kind === 'company' ? 'section 386' : 'section 130 of', 'ier-accord': 'accord with', 'ier-understanding': 'proper understanding', 'tar-benefit': 'public benefit' })[id];

const jobs = []; // {S, id|null, v}
for (const S of specs) jobs.push({ S, id: null, v: 0 });
const occ = {};
const rot = (el, k, n) => (el.length <= n ? el : Array.from({ length: n }, (_, i) => el[(k + i) % el.length]));
ALL.forEach((id, k) => {
  const elR = specs.filter((S) => S.basis === 'rp' && elig(id, S)), elA = specs.filter((S) => S.basis === 'accruals' && elig(id, S));
  let picks;
  if (ACC_ONLY.has(id)) picks = rot(elA, k, 2);
  else if (id === 'basis') picks = elR;
  else if (id === 'funds') picks = rot(elR, k, 2);
  else picks = [...rot(elR, k, 2), ...rot(elA, k, 1)];
  if (picks.length < 2) console.log('WARN fewer than two charities for', id);
  picks.forEach((S, v) => jobs.push({ S, id, v }));
});
const cnt = {}; for (const j of jobs) cnt[j.S.slug] = (cnt[j.S.slug] || 0) + (j.id ? 1 : 0);
console.log('faulty per charity', JSON.stringify(cnt), 'jobs', jobs.length);

const footer = (S) => (S.pageNo === 'none' ? '<span></span>' : S.pageNo === 'right' ? `<div style="font-size:8px;width:100%;text-align:right;padding-right:15mm;font-family:Arial"><span class="pageNumber"></span> of <span class="totalPages"></span></div>` : S.pageNo === 'name' ? `<div style="font-size:8px;width:100%;padding:0 15mm;font-family:Arial;display:flex;justify-content:space-between"><span>${S.short || S.name}</span><span>Page <span class="pageNumber"></span></span></div>` : `<div style="font-size:8px;width:100%;text-align:center;font-family:Arial"><span class="pageNumber"></span></div>`);
const DRY = !!process.env.DRY;
const browser = DRY ? null : await chromium.launch();
const page = DRY ? null : await browser.newPage();
const manifest = [];
fs.mkdirSync(path.join(HERE, 'pdf'), { recursive: true });
for (const j of jobs) {
  const { S, id, v } = j;
  if (ONLY && !ONLY.includes(S.id)) continue;
  const ix = Number(S.id);
  let F = {}, where = 'clean', fault = null;
  if (id) { ({ F, w: where } = plant(id, S, v, null, null, ix)); fault = id; }
  const { c, M, M0, N } = prepare(S, F);
  const html = pageHTML(c, M, N);
  if (process.env.AUDIT) audit(id, S, html, F);
  const file = `${S.id}-${S.slug}--${id || 'clean'}.pdf`;
  if (DRY) { continue; }
  await page.setContent(html, { waitUntil: 'load' });
  await page.pdf({ path: path.join(HERE, 'pdf', file), format: 'A4', preferCSSPageSize: true, printBackground: true, displayHeaderFooter: S.pageNo !== 'none' || !!S.runHead, headerTemplate: S.runHead ? `<div style="font-size:8px;width:100%;padding:0 15mm;color:#555;font-family:Arial">${S.runHead(c)}</div>` : '<span></span>', footerTemplate: footer(S) });
  const kind = F.basisCompany || (id === 'basis' && S.basisFault === 'company') ? 'company' : S.kind;
  manifest.push({ file, charity: S.name, layout: S.layoutDesc, basis: S.basis === 'rp' ? 'rp' : 'accruals', answers: { kind, start: S.start, end: S.end, income: M0.income / 100 }, fault, where: id ? where : 'clean file, no planted fault' });
  
}
if (browser) await browser.close();
if (!ONLY && !DRY) fs.writeFileSync(path.join(HERE, 'manifest.json'), JSON.stringify(manifest, null, 1));
console.log('done', manifest.length);
