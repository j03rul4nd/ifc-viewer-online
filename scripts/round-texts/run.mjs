// Every screen of La Ronda (./screens), in every language and width, looked at by
// ./probe. The app must be served by `vite` (ROUND_ORIGIN, or http://127.0.0.1:3473).
//
//   node scripts/round-texts/run.mjs                       all of it, two browsers
//   … --part 3/20                                          one part of about a minute
//   … --only round,send --langs de,th --widths 320         some of it (a name, or its beginning with *)
//   … --mode zoom | spacing | dark | keys                  the samples
//   … --shots                                              and the pictures, for ./sheets
//
// Ends with 1 when it finds a fault that is not in ./known.json.

import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { goScreen, HEIGHT, isPlain, launch, openScreen, openWorld, settle } from './stage.mjs'
import { report } from './report.mjs'
import { missed, probe, reached, rest } from './probe.mjs'
import { SCREENS } from './screens.mjs'

const arg = (k, d) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]?.startsWith('--') || process.argv[i + 1] === undefined ? true : process.argv[i + 1] }
const mode = arg('mode', 'plain'), sample = mode !== 'plain'
const LANGS = ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']
const langs = String(arg('langs', mode === 'dark' || mode === 'keys' ? 'en' : sample ? 'en,de,th' : LANGS.join())).split(',')
// 200 % of zoom on 1280 × 800 is a window of 640 × 400 with everything twice as big.
const widths = String(arg('widths', mode === 'zoom' ? '640' : mode === 'spacing' || mode === 'keys' ? '320,1280' : mode === 'dark' ? '390,1280' : '320,390,768,1280,1440')).split(',').map(Number)
const only = arg('only'), match = (id) => !only || String(only).split(',').some((x) => (x.endsWith('*') ? id.startsWith(x.slice(0, -1)) : id === x))
const out = String(arg('out', join(tmpdir(), 'round-texts'))), shots = !!arg('shots', false), [part, parts] = String(arg('part', '1/1')).split('/').map(Number)
/** WCAG 1.4.12, what a person can ask of the text. */
const SPACING = '*{line-height:1.5!important;letter-spacing:.12em!important;word-spacing:.16em!important}p{margin-bottom:2em!important}'

const units = langs.flatMap((lang) => [...SCREENS].filter((s) => match(s.id)).sort((a, b) => Number(isPlain(b)) - Number(isPlain(a)) || a.world.localeCompare(b.world)).map((s) => ({ s, lang }))).filter((_, i, l) => Math.floor((i * parts) / l.length) === part - 1)
mkdirSync(join(out, 'shots'), { recursive: true })
const faults = [], t0 = Date.now()
let looked = 0, next = 0

async function keys(page, base, faults) {
  await page.evaluate(rest)
  const first = await page.locator('[role="dialog"]').count()
  if (!first) await page.evaluate(() => { document.body.tabIndex = -1; document.body.focus() })
  const got = new Set()
  let last
  for (let i = 0; i < 150; i++) {
    await page.keyboard.press('Tab')
    const r = await page.evaluate(reached)
    if (!r) break
    // A date has the day, the month and the year in one field.
    if (r.id === last) continue
    if (got.has(r.id)) break
    got.add(last = r.id)
    if (r.fault) faults.push({ ...base, kind: 'focus', where: r.where, detail: r.fault, text: r.text })
  }
  // A menu that closes when the keyboard leaves it: the page has its own turn in another screen.
  if (got.size < 150 && first === (await page.locator('[role="dialog"]').count())) for (const text of await page.evaluate(missed)) faults.push({ ...base, kind: 'focus', where: 'not reached', detail: 'the keyboard does not get there', text })
}

const theme = mode === 'dark' ? 'dark' : 'light', half = [widths.filter((w) => w < 700), widths.filter((w) => w >= 700)]
async function worker(browser) {
  const worlds = new Map(), open = []
  const shut = async () => { for (const o of open.splice(0)) await o?.page.close().catch(() => {}) }
  let at = ''
  for (let u = units[next++]; u; u = units[next++]) {
    const { s, lang } = u, base = { screen: s.id, lang, mode }, here = `${s.world}|${lang}|${isPlain(s)}`
    if (!isPlain(s) || at !== here) await shut()
    at = here
    // What a screen shows can depend on the width it was opened at: phones on their own.
    for (const [k, group] of half.entries()) {
      if (!group.length) continue
      // What was kept at one width is already there at the next one.
      if (k && s.writes) { await shut(); await worlds.get(s.world)?.close(); worlds.delete(s.world) }
      for (let turn = 0; turn < 2; turn++) {
        const mine = []
        try {
          if (!worlds.has(s.world)) worlds.set(s.world, await openWorld(browser, s.world))
          if (open[k]) { open[k].errors.length = 0; await goScreen(open[k].page, s, group[0]) } else open[k] = await openScreen(worlds.get(s.world), s, { lang, width: group[0], theme })
          const { page, errors } = open[k]
          if (mode === 'spacing') { await page.addStyleTag({ content: SPACING }); await settle(page, s.busy) }
          for (const width of group) {
            await page.setViewportSize({ width, height: HEIGHT[width] ?? 800 }); await settle(page, s.busy, 120)
            if (mode === 'keys') await keys(page, { ...base, width }, mine)
            else for (const f of await page.evaluate(probe, { phone: width < 640 })) mine.push({ ...base, width, ...f })
            looked++
            if (shots) await shoot(page, join(out, 'shots', `${s.id}__${lang}__${width}__${mode}.jpg`), width)
          }
          for (const e of errors) mine.push({ ...base, width: group[0], kind: 'error', where: 'page', detail: e, text: '' })
          faults.push(...mine); break
        } catch (e) {
          const page = open[k]?.page ?? e.page
          if (shots && page) await shoot(page, join(out, 'shots', `${s.id}__${lang}__${group[0]}__lost.jpg`), group[0]).catch(() => {})
          await page?.close().catch(() => {}); open[k] = undefined
          // Once more, on a page of its own: the computer can be busy.
          if (turn) faults.push({ ...base, width: group[0], kind: 'lost', where: 'the test did not get to this screen', detail: String(e).split('\n')[0].slice(0, 200), text: '' })
        }
      }
    }
    if (!isPlain(s)) await shut()
    if (s.writes) { await worlds.get(s.world)?.close(); worlds.delete(s.world) }
  }
  await shut()
  for (const c of worlds.values()) await c.close()
}

/** As tall as what it has, up to three screens, so a picture tells the whole of it. */
async function shoot(page, path, width) {
  const h = HEIGHT[width] ?? 800, tall = await page.evaluate(() => { if (document.querySelector('[role="dialog"]')) return 0; let e = document.querySelector('main') ?? document.body; let n = 0; for (; e; e = e.parentElement) n = Math.max(n, e.scrollHeight); return n })
  await page.setViewportSize({ width, height: Math.max(h, Math.min(tall + 10, h * 3)) })
  await page.waitForTimeout(60)
  await page.screenshot({ path, type: 'jpeg', quality: 72 })
  await page.setViewportSize({ width, height: h })
}

const jobs = Math.min(2, Number(arg('jobs', 2)))
await Promise.all(Array.from({ length: jobs }, async () => { const b = await launch(); try { await worker(b) } finally { await b.close() } }))

report(faults, mode, `${looked} views of ${new Set(units.map((x) => x.s.id)).size} screens in ${Math.round((Date.now() - t0) / 1000)} s`)
