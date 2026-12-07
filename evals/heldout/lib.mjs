// Shared arithmetic and table printing for the held-out set. Every total is computed here from line items.
import assert from 'node:assert/strict'

const r2 = (x) => Math.round(x * 100) / 100
export const sum = (a) => r2(a.reduce((x, y) => x + (y || 0), 0))
export const tot = (rows) => ({
  v: rows[0].v.map((_, i) => sum(rows.map((r) => r.v[i]))),
  p: rows[0].p.map((_, i) => sum(rows.map((r) => r.p[i]))),
})
const zip = (a, b, f) => a.map((x, i) => r2(f(x, b[i])))
export const add = (a, b) => ({ v: zip(a.v, b.v, (x, y) => x + y), p: zip(a.p, b.p, (x, y) => x + y) })
export const sub = (a, b) => ({ v: zip(a.v, b.v, (x, y) => x - y), p: zip(a.p, b.p, (x, y) => x - y) })

// inc/exp: [{l, v:[per fund], p:[per fund] or [total]}]; tr = transfers, gain = gains or asset sales; popen = last year's opening.
// openr = this year's opening for columns 1.. when last year is one column.
// adj plants one sums fault: bfwd / roll / rollp / net, each a difference in column 0.
export function build({ inc, exp, tr, gain, popen, openr }, adj = {}) {
  const nv = inc[0].v.length, np = inc[0].p.length
  const zero = { v: Array(nv).fill(0), p: Array(np).fill(0) }
  const I = tot(inc), E = tot(exp), N = sub(I, E), T = tr ?? zero, G = gain ?? zero
  const M = add(add(N, T), G)
  assert.equal(sum(T.v), 0); assert.equal(sum(T.p), 0)
  const op = [...popen], cp = zip(op, M.p, (x, y) => x + y)
  const ov = np === nv ? [...cp] : [r2(cp[0] - sum(openr)), ...openr]
  const cv = zip(ov, M.v, (x, y) => x + y)
  assert.equal(sum(ov), sum(cp))
  const O = { v: ov, p: op }, C = { v: cv, p: cp }
  const bump = (o, k, d) => { o[k][0] = r2(o[k][0] + d) }
  if (adj.bfwd) { bump(O, 'p', adj.bfwd); bump(C, 'p', adj.bfwd) }
  if (adj.roll) { bump(O, 'p', adj.roll); bump(C, 'p', adj.roll); bump(O, 'v', adj.roll) }
  if (adj.rollp) bump(O, 'p', adj.rollp)
  if (adj.net) { bump(N, 'p', adj.net); bump(M, 'p', adj.net); bump(O, 'p', -adj.net) }
  return { I, E, N, T, G, M, O, C }
}

// Movement of each fund in column c. `named` = {l, v:[inc,exp,tr,gain], p:[open,inc,exp,tr,gain]}; the first row is whatever is left over.
export function fundRows(B, c, label, named = [], yr = 'v') {
  const all = [B.O, B.I, B.E, B.T, B.G].map((x, i) => (i === 2 ? -x[yr][c] : x[yr][c]))
  const rows = named.map((f) => {
    const s = (a) => [a[0], a[1], -a[2], a[3] || 0, a[4] || 0]
    return { l: f.l, v: yr === 'p' ? s(f.p) : s([sum(s(f.p)), ...f.v]) }
  })
  return [{ l: label, v: all.map((x, i) => r2(x - sum(rows.map((r) => r.v[i])))) }, ...rows]
}

export const money = ({ dp = 0, neg = 'b', nil = '-', pre = '' } = {}) => (n) => {
  if (n === null || n === undefined || n === '') return ''
  if (typeof n === 'string') return n
  if (n === 0) return nil
  const s = pre + Math.abs(n).toLocaleString('en-GB', { minimumFractionDigits: dp, maximumFractionDigits: dp })
  return n > 0 ? s : neg === 'b' ? `(${s})` : `-${s}`
}

// order: '0','1'.. fund columns, 't' their total, 'p' last year total, 'p0'.. last year by fund, 'n' note number.
const val = (r, k) => {
  if (r.show && k in r.show) return r.show[k]
  if (k === 'n') return r.note ?? ''
  if (k === 't') return r.v && sum(r.v)
  if (k === 'p') return r.p && sum(r.p)
  return k[0] === 'p' ? r.p?.[+k[1]] : r.v?.[+k]
}
export function table({ order, head, rows, f, label = '', cls = '', thead }) {
  const h = thead ?? `<tr><th class="l">${label}</th>${order.map((k) => `<th class="k${k}">${head[k] ?? ''}</th>`).join('')}</tr>`
  const body = rows.filter(Boolean).map((r) => {
    if (r.h !== undefined) return `<tr class="h ${r.c ?? ''}"><td colspan="${order.length + 1}">${r.h}</td></tr>`
    return `<tr class="${r.c ?? ''}"><td class="l">${r.lh ?? `<span>${r.l}</span>`}</td>${order.map((k) => `<td class="k${k}">${k === 'n' ? val(r, k) : f(val(r, k))}</td>`).join('')}</tr>`
  })
  return `<table class="${cls}"><thead>${h}</thead><tbody>${body.join('')}</tbody></table>`
}
export const T = (l, x, c = 'tot', more = {}) => ({ l, v: x.v, p: x.p, c, ...more })
export const L = (l, v, p, more = {}) => ({ l, v: [v].flat(), p: [p].flat(), ...more })
export const neg = (x) => ({ v: x.v.map((n) => -n), p: x.p.map((n) => -n) })
export const sig = (s) => `<span class="sig">${s}</span>`

// F(id, clean, bad, where): the clean text unless this fault is being planted. F.on(id, where): is it being planted?
export function faulter(active) {
  const seen = {}
  const on = (id, where) => { seen[id] ||= where; return active === id }
  const F = (id, clean, bad = '', where = '') => (on(id, where) ? bad : clean)
  F.on = on; F.seen = seen
  return F
}
