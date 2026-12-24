// Does it find what it says it finds? One screen is broken on purpose, one fault
// of each kind at a time, and the test has to tell that one and in that place.
// Nothing of the app is changed: it is broken in the page, and the page is closed.
//   node scripts/round-texts/prove.mjs

import { launch, openScreen, openWorld, settle } from './stage.mjs'
import { missed, probe, reached, rest } from './probe.mjs'
import { SCREENS } from './screens.mjs'

const css = (t) => (p) => p.addStyleTag({ content: t })
const text = (sel, t) => (p) => p.evaluate(([sel, t]) => { const e = document.querySelector(sel); e.textContent = t; e.style.overflowWrap = 'normal' }, [sel, t])
/** The kind, what is done to the screen, and what the place or the detail has to say. */
const FAULTS = [
  ['wide', 'a name of 120 letters that does not break', text('[data-testid="today-checked"] p', 'Zentralkrankenhaus'.repeat(7).slice(0, 120)), 'today-checked'],
  ['wide', 'a word cut by the edge of its box, without "…"', css('[data-testid="today-list"] h2{width:40px;overflow:hidden;white-space:nowrap}'), 'today-list'],
  ['sideways', 'the page moves to the sides', css('main{min-width:900px!important}'), ''],
  ['letters', 'Thai with the line too tight', css('main h1{line-height:.7!important;overflow:hidden}'), 'today-page', 'th'],
  ['letters', 'two lines over each other', css('main p{line-height:.6!important}'), ''],
  ['cut', 'a name cut with "…"', css('[data-testid="today-list"] h2{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;width:60px;display:block}'), 'today-list'],
  ['thin', 'a column of one word', css('[data-testid="today-checked"]{width:34px;overflow-wrap:anywhere}'), 'today-checked'],
  ['overlap', 'a button over a text', css('[data-testid="today-checked"]{position:relative;top:-90px}'), ''],
  ['covered', 'the end of the page under the bar', css('main,main *{padding-bottom:0!important;margin-bottom:0!important}'), ''],
  ['small', 'a button of 30 px on a phone', css('main button{height:30px!important;min-height:0!important}'), ''],
  ['contrast', 'grey on grey', css('[data-testid="today-checked"] *{color:#bbb!important}'), 'today-checked'],
  ['raw', 'a text without its number', text('main h1', 'Hoy {{n}}'), 'today-page'],
  ['unseen', 'an error at the end of a long page', (p) => p.evaluate(() => { const e = document.createElement('p'); e.setAttribute('role', 'alert'); e.textContent = 'No se pudo guardar'; document.querySelector('[data-testid="today-checked"]').append(e) }), 'today-checked'],
  ['focus', 'a button without its ring', css('main button:focus-visible{outline:none!important}'), 'nothing changes'],
  ['focus', 'a button the keyboard does not reach', (p) => p.evaluate(() => { document.querySelector('main').addEventListener('keydown', (e) => { if (e.key === 'Tab') { e.preventDefault() } }, true) }), 'does not get there'],
]

export async function tab(page) {
  await page.evaluate(rest); await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus() })
  const out = [], got = new Set()
  for (let i = 0; i < 150; i++) { await page.keyboard.press('Tab'); const r = await page.evaluate(reached); if (!r || got.has(r.id)) break; got.add(r.id); if (r.fault) out.push({ kind: 'focus', where: r.where, detail: r.fault }) }
  return [...out, ...(await page.evaluate(missed)).map((text) => ({ kind: 'focus', where: 'not reached', detail: 'the keyboard does not get there', text }))]
}

const browser = await launch(), world = await openWorld(browser, 'usual'), screen = SCREENS.find((s) => s.id === 'today'), key = (f) => `${f.kind}|${f.where}|${f.detail}|${f.text}`
let failed = 0
for (const [kind, what, breakIt, where, lang = 'es'] of FAULTS) {
  const { page } = await openScreen(world, screen, { lang, width: 390 }), look = () => (kind === 'focus' ? tab(page) : page.evaluate(probe, { phone: true }))
  const before = new Set((await look()).map(key))
  await breakIt(page); await settle(page)
  const found = (await look()).filter((f) => f.kind === kind && !before.has(key(f)) && `${f.where} ${f.detail}`.includes(where))
  if (!found.length) failed++
  console.log(`${found.length ? 'found' : 'MISSED'}  ${kind.padEnd(8)} ${what}${found[0] ? `: ${found[0].where} — ${found[0].detail}` : ''}`)
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/${kind}-${FAULTS.findIndex((f) => f[1] === what)}.png` })
  await page.close()
}
await browser.close()
console.log(failed ? `${failed} faults it does not see` : `All ${FAULTS.length} found`)
process.exitCode = failed ? 1 : 0
