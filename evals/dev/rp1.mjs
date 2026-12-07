import { build, table, money, T, L, sig, sum, tot, neg } from './lib.mjs'

// ---------------------------------------------------------------- 1
const thistlewick = {
  id: '01-thistlewick', name: 'Thistlewick Vale Good Neighbours', basis: 'rp',
  layout: 'Word-style Times, one fund, pounds and pence, last year in the left-hand column, accounts before examiner letter',
  answers: { kind: 'unincorporated', start: '2025-04-01', end: '2026-03-31' },
  css: `body{font:11.5pt/1.4 "Times New Roman",serif}h1{font-size:17pt;text-align:center;margin:0 0 2pt}h2{font-size:13pt;text-decoration:underline;margin:14pt 0 4pt}h3{font-size:11.5pt;margin:10pt 0 2pt}p{margin:0 0 7pt}.c{text-align:center}section{break-after:page}
  table{width:100%;border-collapse:collapse;margin:6pt 0}td,th{padding:2pt 4pt;text-align:right;font-weight:normal}th{font-weight:bold}.l{text-align:left}.kt,.kp{width:95pt}tr.tot td:not(.l){border-top:1px solid #000}tr.dbl td:not(.l){border-top:1px solid #000;border-bottom:3px double #000}tr.h td{text-align:left;font-weight:bold;padding-top:8pt}tr.tot .l,tr.dbl .l{font-weight:bold}.sig{font-family:"Snell Roundhand","Brush Script MT",cursive;font-size:17pt}`,
  pdf: { margin: { top: '22mm', bottom: '20mm', left: '24mm', right: '24mm' } },
  doc(F) {
    const f = money({ dp: 2, nil: '-' })
    const adj = {
      roll: F.on('roll', 'brought-forward balances raised by 250.00 in both years (and 2024 opening), closing balance left, so this year no longer rolls') && 250,
      bfwd: F.on('bfwd', "last year's opening and closing balance both 80.10 higher, so 2026 opening is not 2025 closing") && 80.1,
      net: F.on('net', "last year's surplus shown 100.00 too high (opening balance adjusted so it still rolls)") && 100,
    }
    const inc = [
      L('Donations and collections', 11482.5, 9870.25), L('Gift Aid reclaimed from HMRC', 1906.13, 1644.8), L('Lunch club takings', 9318, 8902.4),
      L('Minibus fares', 5247.75, 4981), L('Summer fete and raffle', 4188.62, 3907.35), L('Legacy – the late Miss E. Purslow', 2000, 0), L('Bank interest', 213.47, 187.92),
    ]
    const exp = [
      L('Lunch club – food and kitchen sundries', 7864.19, 7421.06),
      L('Hall hire', 3120, 2940), L('Minibus – fuel', 4016.38, 3875.52, F.on('cast', 'minibus fuel printed 4,061.38 instead of 4,016.38 (digits transposed); totals unchanged') ? { show: { t: 4061.38 } } : {}),
      L('Minibus – insurance, tax and repairs', 5903.71, 3214.66), L('Co-ordinator (sessional fees)', 6000, 5700), L('Fete expenses', 702.44, 655.1),
      L('Telephone, postage and stationery', 818.95, 796.33), L('Insurance', 644.2, 611.8), L('Volunteer drivers’ mileage', 1487.3, 1392.15), L('Examination of accounts', 150, 150),
    ]
    const B = build({ inc, exp, popen: [14216.08], openr: [] }, adj)
    const noNum = F.on('tar-number', 'registered charity number removed from the heading and the report')
    const order = ['p', 't'], head = { p: '2024/25<br>£', t: '2025/26<br>£' }
    const cash = (c, dep, petty) => [r(c - dep - petty), dep, petty]
    const r = (x) => Math.round(x * 100) / 100
    const cv = cash(sum(B.C.v), 12000, 64.9), cp = cash(sum(B.C.p), 9000, 41.35)
    const bank = [L('Midshire & Dales Bank, community account', cv[0], cp[0]), L('Fenmark Building Society, 30 day notice', cv[1], cp[1]), L('Cash tin', cv[2], cp[2])]
    const top = `<h1>THISTLEWICK VALE GOOD NEIGHBOURS</h1><p class="c">${noNum ? 'A registered charity' : 'Registered Charity No. 0000001'}</p>`
    const tar = `<section>${top}
<h2>ANNUAL REPORT OF THE COMMITTEE (CHARITY TRUSTEES) FOR THE YEAR TO 31ST MARCH 2026</h2>
<h3>Who we are</h3><p>Thistlewick Vale Good Neighbours looks after older and housebound people in the five parishes of the Vale. ${noNum ? '' : 'We are registered with the Charity Commission, number 0000001. '}Letters reach us c/o The Old Forge, Church Street, Thistlewick, QZ4 7TV.</p>
<p>The committee members who served during the year, all of whom are trustees, were Mrs Hilary Dunstable (Chair), Mr Owen Tarrant (Treasurer), Mrs Priya Wold (Secretary), Rev. Simon Applegarth, Mr Derek Millsom and, until she stood down last October, Miss Joan Petty.</p>
<h3>How we are run</h3><p>${F('tar-govdoc', 'We are an unincorporated association run under a Constitution agreed at a public meeting on 4th May 1988 and last changed in 2014. ', 'We have been going since a public meeting on 4th May 1988. ', 'sentence naming the constitution cut from the report')}The committee is elected every year at the AGM in June and may co-opt up to two more people in between.</p>
<h3>What we are for</h3><p>Our object is “the relief of the elderly, sick and infirm in the Vale of Thistlewick and the relief of isolation among them”.</p>
<p>${F('tar-benefit', 'In deciding what to do each year the committee bears in mind the guidance on public benefit issued by the Charity Commission, as trustees are supposed to. ', 'In deciding what to do each year the committee bears in mind what will be of most benefit to the public in the five parishes. ', 'reference to the Commission’s public benefit guidance reworded away')}Everything we do is open to anyone in the Vale who needs it, whether or not they can pay the suggested donation.</p>
<h3>What we did in 2025/26</h3><p>The lunch club met on 47 Tuesdays with an average of 34 round the tables, our best since before the pandemic. The minibus did 212 runs to the surgery, the chiropodist and the Thursday market. Volunteers made something like 1,150 visits and phone calls. We restarted the Christmas hampers (61 delivered) and Priya set up a telephone tree for the bad weather in January which was used twice in earnest.</p>
<h3>Money</h3><p>We took in £${F('narrative', f(sum(B.I.v)), '33,456.47', 'total receipts in the report given as 33,456.47 (accounts 34,356.47)')} and spent £${f(sum(B.E.v))}, so we ended the year better off. The gearbox on the minibus cost us dear in November. All our money is general money; nobody gave us anything for a special purpose this year.</p>
<p>${F('tar-reserves', `The committee’s policy on reserves is to keep back roughly six months’ running costs, about £15,000, plus something towards the next minibus. At 31st March we held £${f(sum(B.C.v))}, which is a little over that, and the extra is meant for the bus.`, 'The minibus is now eleven years old and the committee knows that it will have to be replaced before long.', 'reserves policy paragraph replaced by a remark about the minibus')}</p>
<p>The committee would like to thank everyone who drove, cooked, washed up or just rang somebody. ${F('placeholder', '', 'XXX volunteers gave time this year [Owen to check number].', 'leftover “XXX volunteers … [Owen to check number]” in the thanks paragraph')}</p>
<p>Agreed by the committee and signed for them${F('sign-tar', ` on 9th June 2026<br>${sig('Hilary Dunstable')}<br>Mrs H. Dunstable, Chair`, '<br><br>.................................................<br>Mrs H. Dunstable, Chair &nbsp;&nbsp; Date ................', 'report signature line left blank and undated')}</p></section>`
    const acc = `<section>${top}<h2>RECEIPTS AND PAYMENTS ACCOUNT FOR THE YEAR ENDED 31ST MARCH 2026</h2>
${table({ order, head, f, rows: [{ h: 'RECEIPTS' }, ...inc, T('Total receipts', B.I), { h: 'PAYMENTS' }, ...exp, T('Total payments', B.E), { h: '' }, T('Surplus of receipts over payments', B.N, ''), T('Balance at start of year', B.O, ''), T('Balance at end of year', B.C, 'dbl')] })}</section>`
    const pos = F.on('position', 'statement of assets and liabilities page dropped; accounts signature moved to foot of the receipts and payments page')
    const signAcc = `<p>These accounts were approved by the committee on 9th June 2026.</p><p>${sig('O R Tarrant')}<br>Mr O. Tarrant, Treasurer &nbsp;&nbsp;&nbsp; Date: 9th June 2026</p>`
    const soal = `<section>${top}<h2>STATEMENT OF ASSETS AND LIABILITIES AT 31ST MARCH 2026</h2>
${table({ order, head: { p: '31.3.25<br>£', t: '31.3.26<br>£' }, f, rows: [{ h: 'Money at the bank and in hand' }, ...bank, T('', tot(bank), 'dbl')] })}
<h3>Other assets</h3><p>Ford Transit minibus (2015), adapted, insured for £14,000. Hot cupboard, boiler and crockery kept at the hall. Two laptop computers.</p><h3>Owed to us</h3><p>Gift Aid for January to March, about £410.</p><h3>Liabilities</h3><p>Hall hire for March, £260, invoiced in April and since paid.</p><p>All of the above belong to the unrestricted (general) fund. None of the committee was paid anything.</p>${signAcc}</section>`
    const exDate = F('dates-order', '24th June 2026', '2nd June 2026', 'examiner’s report dated 2nd June 2026, a week before the committee approved the accounts')
    const ier = `<section style="break-after:auto">${F('ier-identity', '<p style="text-align:right">14 Tanners Row<br>Thistlewick<br>QZ4 7TD</p>', '', 'examiner’s address cut from the head of the report')}
<h2>Independent Examiner’s Report to the Trustees of Thistlewick Vale Good Neighbours</h2><p>I have examined the accounts of the charity for the year ended 31st March 2026 and I report to you as its trustees.</p>
<p><b>Your responsibilities and mine.</b> The preparation of the accounts is your job as trustees, under the Charities Act 2011 (“the Act”). ${F('ier-145', 'Mine is to examine them under section 145 of the Act', 'Mine is to examine them independently', 'reference to section 145 removed from the basis paragraph')}, and in doing so I followed all the Directions that the Charity Commission has laid down for examiners${F('ier-145', ' in section 145(5)(b)', '')}.</p>
<p><b>My statement.</b> My examination is finished. Nothing of any significance has come to my notice that gives me cause to believe that, in any material respect:</p><p style="margin-left:20pt">(a) proper accounting records were not kept as section 130 of the Act requires${F('ier-accord', '; or</p><p style="margin-left:20pt">(b) the accounts do not agree with those records.</p>', '.</p>', 'second statement (accounts accord with records) cut')}
<p>I have no concerns, and I have not come across any other matter that I ought to draw attention to here so that the accounts can be properly understood.</p>
<p>${sig('Margaret Ellwood')}</p><p>Margaret Ellwood (retired bank manager; no professional accountancy qualification)<br>${exDate}</p></section>`
    return { html: [F('tar', tar, '', 'annual report of the committee left out of the pack'), acc, pos ? signAcc : soal, ier].join('').replace(pos ? '</section><p>These' : '\0', '<p>These').replace(pos ? 'Date: 9th June 2026</p>' : '\0', 'Date: 9th June 2026</p></section>'), income: sum(B.I.v) }
  },
}

// ---------------------------------------------------------------- 2
const pennyhithe = {
  id: '02-pennyhithe', name: 'Pennyhithe and Sallow Green Village Hall', basis: 'rp',
  layout: 'CC16a-like boxed form in Arial, whole pounds, unrestricted/restricted/endowment (all nil)/total/last year columns',
  answers: { kind: 'unincorporated', start: '2025-07-01', end: '2026-06-30' },
  css: `body{font:9.5pt/1.35 Arial,sans-serif}section{break-after:page}h1{background:#222;color:#fff;font-size:12pt;padding:4pt 6pt;margin:0 0 6pt}h2{background:#d9d9d9;font-size:10.5pt;padding:3pt 6pt;margin:8pt 0 4pt}
  table{width:100%;border-collapse:collapse;margin-bottom:6pt}td,th{border:1px solid #777;padding:3pt 5pt;vertical-align:top;text-align:right;font-size:9pt}td.l,th.l{text-align:left}.form td,.form th{text-align:left}.form td:first-child{width:32%;background:#efefef;font-weight:bold}tr.h td{background:#efefef;text-align:left;font-weight:bold}tr.tot td{font-weight:bold;background:#f7f7f7}.ks{text-align:left}.sig{font-family:"Bradley Hand","Comic Sans MS",cursive;font-size:13pt}ul{margin:2pt 0}`,
  pdf: { margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' }, displayHeaderFooter: true, headerTemplate: '<span></span>', footerTemplate: '<div style="font:7pt Arial;width:100%;padding:0 14mm;display:flex;justify-content:space-between"><span>R&amp;P accounts</span><span class="pageNumber"></span></div>' },
  doc(F) {
    const f = money({ nil: '-' })
    const one = F.on('funds', 'fund columns removed from the account and fund column from the assets statement, leaving one Total column although restricted kitchen money is received')
    const adj = { net: F.on('net', "last year's net receipts shown 90 too low (funds b/f adjusted to still roll)") && -90 }
    const x = F.on('crosscast', 'restricted column: kitchen appeal and grant differ from the total column by +/- 300 (two rows no longer add across, columns still add)') ? 300 : 0
    const inc = [
      L('Hire of hall', [27640, 0, 0], 25915), L('100 Club and social events', [8214, 0, 0], 7606), L('Donations', [3455, 0, 0], 2980),
      L('Film nights', [2118, 0, 0], 1987), L('Solar panel feed-in', [1121, 0, 0], 1304), L('Bank interest', [402, 0, 0], 365),
      L('Grant: Harrowfen District Council (kitchen)', [0, 18500, 0], 0, x ? { show: { t: 18500, 1: 18200 } } : {}), L('Kitchen appeal', [0, 1275, 0], 640, x ? { show: { t: 1275, 1: 1575 } } : {}),
    ]
    const e1 = [
      L('Caretaker and cleaner wages', [9880, 0, 0], 9500), L('Heat, light and water', [8436, 0, 0], 9012), L('Insurance', [2364, 0, 0], 2198), L('Repairs and maintenance', [5917, 0, 0], 6340),
      L('Event costs', [3026, 0, 0], 2877), L('Film licences', [911, 0, 0], 884), L('Printing, post, website, examiner', [1148, 0, 0], 1067), L('Kitchen: builder and electrician', [0, 14790, 0], 0),
    ]
    const e2 = [L('Kitchen: cooker and dishwasher', [0, 4215, 0], 0), L('Stacking chairs', [1560, 0, 0], 0)]
    const tr = { v: [-500, 500, 0], p: [0] }
    const B = build({ inc, exp: [...e1, ...e2], tr, popen: [21874], openr: [1310, 0] }, adj)
    const order = one ? ['t', 'p'] : ['0', '1', '2', 't', 'p'], head = { 0: 'Unrestricted funds<br>£', 1: 'Restricted funds<br>£', 2: 'Endowment funds<br>£', t: 'Total funds<br>£', p: 'Last year<br>£' }
    const d = F.on('agree', 'current account balance on the assets statement 198 lower, so cash does not equal closing cash funds') ? 198 : 0
    const c = B.C.v, dep = 15000
    const yr = F('year', '30 June 2026', '30 June 2025', 'the assets and liabilities statement is headed 30 June 2025')
    const ref = (rows) => `<table class="form">${rows.map(([a, b]) => `<tr><td>${a}</td><td>${b}</td></tr>`).join('')}</table>`
    const noDoc = F.on('tar-govdoc', 'type of governing document row deleted from section B')
    const noAddr = F.on('tar-address', 'principal address row deleted from section A')
    const noAch = F.on('tar-achieve', 'section D main achievements box left with a heading remark only')
    const noRes = F.on('tar-reserves', 'reserves policy row left blank in section E')
    const tar = `<section><h1>Trustees’ Annual Report for the period 1 July 2025 to 30 June 2026</h1><h2>Section A &nbsp; Reference and administration details</h2>
${ref([['Charity name', this.name], ['Registered charity number', '0000002'], ...(noAddr ? [] : [['Charity’s principal address', 'The Village Hall, Drove Lane, Pennyhithe, QX9 2PH']]), ['Names of the charity trustees who manage the charity', 'Alan Feverfew (Chairman); Christine Boldry (Treasurer); Tom Sedgeway; Nasreen Aldous; Peter Quaile (appointed 11 March 2026); Wendy Orme (Parish Council nominee)']])}
<h2>Section B &nbsp; Structure, governance and management</h2>${ref([...(noDoc ? [] : [['Type of governing document', 'Trust deed dated 19 September 1951']]), ['How the charity is constituted', noDoc ? 'Unincorporated' : 'Trust'], ['Trustee selection methods', 'Four elected at the annual meeting each September, one nominated by Pennyhithe Parish Council, one co-opted']])}
<h2>Section C &nbsp; Objectives and activities</h2>${ref([['Summary of the objects of the charity', 'The provision and upkeep of a village hall for the inhabitants of Pennyhithe and Sallow Green, for meetings, lectures, classes and other recreation, with the object of improving their conditions of life.'], ['Main activities undertaken for the public benefit', 'Letting the hall to playgroup, WI, keep fit and the surgery outreach; running film nights; community events. The trustees confirm that they have paid due regard to the guidance on public benefit published by the Charity Commission when planning these.']])}
<h2>Section D &nbsp; Achievements and performance</h2>${ref([['Main achievements during the year', noAch ? 'See also the hall newsletter, which goes to every house in both villages each quarter.' : 'The new kitchen was finished in April, eight weeks late but on budget, and gained a five-star hygiene rating. Bookings rose from 1,031 hours to 1,142. The monthly film night sold out seven times. The hall was used as a rest centre during the February flood.']])}
<h2>Section E &nbsp; Financial review</h2>${ref([['Policy on reserves', noRes ? '' : `The trustees aim to hold between £25,000 and £32,000 of unrestricted money: about nine months’ bills plus a float for a failed boiler. Unrestricted funds at the year end are £${f(c[0])}. This is above the range because the roof survey, estimated at £9,000, slipped into the autumn.`], ['Funds in deficit', 'None'], ['Further financial details', 'Hire charges went up by 4% in January. £500 of general funds was moved to the kitchen fund as the trustees had promised the council to find it.']])}
<h2>Section G &nbsp; Declaration</h2><table class="form"><tr><td colspan="4" style="background:none;font-weight:normal">The trustees declare that they have approved the trustees’ report above. Signed on behalf of the charity’s trustees</td></tr><tr><td>Signature</td><td>${sig('A J Feverfew')}</td><td>${sig('C Boldry')}</td></tr><tr><td>Full name</td><td>Alan James Feverfew</td><td>Christine Boldry</td></tr><tr><td>Position</td><td>Chair</td><td>Treasurer</td></tr><tr><td>Date</td><td colspan="2">8 September 2026</td></tr></table></section>`
    const acc = `<section><h1>${this.name} &nbsp; Charity no 0000002</h1><h2>Receipts and payments accounts &nbsp;&nbsp; For the period from 01/07/2025 to 30/06/2026</h2>
${table({ order, head, f, label: 'Section A Receipts and payments', rows: [{ h: 'A1 Receipts' }, ...inc, T('Sub total (gross income for annual return)', B.I), { h: 'A2 Asset and investment sales' }, L('Sub total', [0, 0, 0], 0, { c: 'tot' }), T('Total receipts', B.I), { h: 'A3 Payments' }, ...e1, T('Sub total', tot(e1)), { h: 'A4 Asset and investment purchases' }, ...e2, T('Sub total', tot(e2)), T('Total payments', B.E), T('Net of receipts/(payments)', B.N), T('A5 Transfers between funds', B.T, ''), T('A6 Cash funds last year end', B.O, ''), T('Cash funds this year end', B.C)] })}</section>`
    const ck = [c[0] + c[1] - dep - 62 - d]
    const cr = (l, u, r) => `<tr><td class="l">${l}</td>${one ? `<td>${f(u + r)}</td>` : `<td>${f(u)}</td><td>${f(r)}</td><td>-</td>`}</tr>`
    const pos = `<section><h1>${this.name}</h1><h2>Section B &nbsp; Statement of assets and liabilities at the end of the period – ${yr}</h2>
<table><tr><th class="l">B1 Cash funds</th>${one ? '<th>£</th>' : '<th>Unrestricted £</th><th>Restricted £</th><th>Endowment £</th>'}</tr>${cr('Current account', ck[0] - c[1], c[1])}${cr('Deposit account', dep, 0)}${cr('Bar and tea till', 62, 0)}<tr class="tot">${cr('Total cash funds', c[0] - d, c[1]).slice(4)}</table>
<table><tr><th class="l">B2 Other monetary assets</th>${one ? '' : '<th class="l">Fund</th>'}<th>£</th></tr><tr><td class="l">Hire charges outstanding</td>${one ? '' : '<td class="l">Unrestricted</td>'}<td>735</td></tr></table>
<table><tr><th class="l">B3/B4 Assets retained for the charity’s own use</th>${one ? '' : '<th class="l">Fund</th>'}<th>Insured value £</th></tr><tr><td class="l">Village hall and car park</td>${one ? '' : '<td class="l">Unrestricted</td>'}<td>940,000</td></tr><tr><td class="l">Furniture, kitchen, film and sound equipment</td>${one ? '' : '<td class="l">Unrestricted / Restricted</td>'}<td>46,000</td></tr></table>
<table><tr><th class="l">B5 Liabilities</th>${one ? '' : '<th class="l">Fund</th>'}<th>Amount due £</th><th>When due</th></tr><tr><td class="l">Electricity, June quarter</td>${one ? '' : '<td class="l">Unrestricted</td>'}<td>688</td><td>July 2026</td></tr></table>
<table class="form"><tr><td>Signed by one or two trustees on behalf of all the trustees</td><td>Print name</td><td>Date of approval</td></tr>${F('sign-accounts', `<tr><td style="background:none">${sig('A J Feverfew')}</td><td>Alan Feverfew</td><td>8/9/2026</td></tr><tr><td style="background:none">${sig('C Boldry')}</td><td>Christine Boldry</td><td>8/9/2026</td></tr>`, '<tr><td style="background:none">&nbsp;</td><td>Alan Feverfew</td><td>&nbsp;</td></tr><tr><td style="background:none">&nbsp;</td><td>Christine Boldry</td><td>&nbsp;</td></tr>', 'signature and date boxes under the assets statement left empty')}</table></section>`
    const act = F('ier-oldact', 'the Charities Act 2011 (“the Act”)', 'the Charities Act 1993 (“the Act”)', 'examiner’s report cites the Charities Act 1993 instead of 2011')
    const ier = `<section style="break-after:auto"><h1>Independent examiner’s report on the accounts</h1><table class="form"><tr><td>Report to the trustees of</td><td>${this.name}</td></tr><tr><td>On accounts for the year ended</td><td>30 June 2026 &nbsp;&nbsp; Charity no 0000002</td></tr>
<tr><td>Responsibilities and basis of report</td><td><p>I report to the trustees on my examination of the accounts of the above charity (“the Trust”) for the year ended 30/06/2026.</p><p>As the charity trustees of the Trust, you are responsible for the preparation of the accounts in accordance with the requirements of ${act}.</p><p>I report in respect of my examination of the Trust’s accounts carried out under section 145 of the Act${F('ier-directions', ' and in carrying out my examination, I have followed the applicable Directions given by the Charity Commission under section 145(5)(b) of the Act', '', 'clause about the Commission’s Directions cut')}.</p></td></tr>
<tr><td>Independent examiner’s statement</td><td><p>I have completed my examination. I confirm that no material matters have come to my attention in connection with the examination which gives me cause to believe that in, any material respect:</p><ul><li>accounting records were not kept in accordance with section 130 of the Act or</li><li>the accounts do not accord with the accounting records</li></ul><p>${F('ier-understanding', 'I have no concerns and have come across no other matters in connection with the examination to which attention should be drawn in order to enable a proper understanding of the accounts to be reached.', 'I have no concerns.', 'proper-understanding statement cut to “I have no concerns.”')}</p></td></tr>
<tr><td>Signed</td><td>${sig('R. Haddow')} &nbsp;&nbsp;&nbsp; Date: 21/09/2026</td></tr><tr><td>Name</td><td>Ruth Haddow</td></tr><tr><td>Relevant professional qualification(s) or body (if any)</td><td>AAT licensed bookkeeper</td></tr><tr><td>Address</td><td>3 Mill Cottages, Sallow Green, QX9 2SG</td></tr></table></section>`
    const b = F.on('basis', 'answers say the charity is a company, yet it files receipts and payments accounts (document unchanged)')
    return { html: [tar, acc, F('position', pos, '<section><p>Approved by the trustees and signed on their behalf: ' + sig('A J Feverfew') + ' Alan Feverfew, 8/9/2026</p></section>', 'section B statement of assets and liabilities left out'), F('ier', ier, '', 'examiner’s report left out')].join(''), income: sum(B.I.v), answers: b ? { kind: 'company' } : {} }
  },
}
export default [thistlewick, pennyhithe]
