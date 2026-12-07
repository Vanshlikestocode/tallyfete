// Builds the held-out set: one clean PDF per invented charity and one PDF per planted fault.
// From the project root: /usr/bin/lockf -k /tmp/factory-heavy.lock node evals/heldout/make.mjs
import { chromium } from '@playwright/test'
import { mkdirSync, rmSync, writeFileSync } from 'node:fs'
import assert from 'node:assert/strict'
import { faulter, sum } from './lib.mjs'

const charities = (await Promise.all(['rp1', 'rp2', 'ac1', 'ac2'].map((m) => import(`./${m}.mjs`)))).flatMap((m) => m.default)
const here = new URL('.', import.meta.url).pathname
const dry = process.argv.includes('--dry')
if (!dry) { rmSync(here + 'pdf', { recursive: true, force: true }); mkdirSync(here + 'pdf', { recursive: true }) }
const browser = dry ? null : await chromium.launch()
const page = await browser?.newPage()
const manifest = []
for (const c of charities) {
  const probe = faulter(null)
  const clean = c.doc(probe)
  const bodyOf = (x) => x.html + JSON.stringify(x.answers ?? {})
  for (const id of [null, ...Object.keys(probe.seen)]) {
    const F = faulter(id)
    const out = c.doc(F)
    assert.ok(!/undefined|NaN|@@|\[object/.test(out.html), `${c.id} ${id}: ${out.html.match(/.{60}(undefined|NaN|@@|\[object).{20}/)?.[0]}`)
    if (id) { assert.notEqual(bodyOf(out), bodyOf(clean), `${c.id} ${id} changes nothing`); assert.ok(probe.seen[id], `${c.id} ${id} has no description`) }
    const file = `${c.id}--${id ? id.replace(':', '-') : 'clean'}.pdf`
    const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>${c.name}</title><style>*{box-sizing:border-box}tr{break-inside:avoid}h2,h3{break-after:avoid}${c.css}</style><body>${out.html}</body></html>`
    if (!dry) { await page.setContent(html); await page.pdf({ path: `${here}pdf/${file}`, format: 'A4', printBackground: true, ...c.pdf }) }
    manifest.push({ file, charity: c.name, layout: c.layout, basis: c.basis, answers: { ...c.answers, income: out.income, ...out.answers }, fault: id?.split(':')[0] ?? null, where: id ? probe.seen[id] : 'clean: nothing changed' })
  }
}
await browser?.close()
writeFileSync(here + 'manifest.json', JSON.stringify(manifest, null, 1))
const n = {}
for (const m of manifest) n[m.fault ?? 'clean'] = (n[m.fault ?? 'clean'] ?? 0) + 1
console.log(manifest.length, n)
for (const c of charities) console.log(c.id, manifest.filter((m) => m.charity === c.name).length, manifest.find((m) => m.charity === c.name).answers.income)
