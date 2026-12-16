// Measuring with a finger, on an emulated phone, through real touch events (CDP):
//   npx vite --port 5391 &  CHROME=<chrome> node scripts/e2e/measure-touch.mjs <outDir> [baseUrl]
// Needs the DEV build: it reads the engine through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5391'
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  // A real GPU: on swiftshader a frame takes seconds and every tap becomes a hold.
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
const ctx = await browser.newContext({ viewport: { width: +(process.env.W ?? 390), height: +(process.env.H ?? 844) }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-ES' })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
await page.goto(`${BASE}/?lang=es&model=/Ifc2x3_Duplex_Architecture.ifc`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
await page.waitForFunction(() => window.__measure?.camera && document.querySelector('canvas'), null, { timeout: 180_000 })
const cdp = await ctx.newCDPSession(page)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) })

// Wait until a pick in the middle of the canvas answers: the model is in.
for (let i = 0; i < 90; i++) {
  const hit = await page.evaluate(async () => {
    const r = document.querySelector('canvas').getBoundingClientRect()
    return !!(await window.__measure.picker.pick(r.left + r.width / 2, r.top + r.height / 2, { snaps: null }))
  }).catch(() => false)
  if (hit) break
  await sleep(1000)
}
await sleep(3000)
await page.screenshot({ path: `${OUT}/1-loaded.png` })

const state = () => page.evaluate(() => {
  const s = window.__measure.measure.getSnapshot()
  const c = window.__measure.camera().position
  return { tool: s.tool, draft: s.draftPoints, items: s.items.map((i) => ({ kind: i.kind, v: i.value ?? i.length ?? null, n: i.points.length })), cam: [c.x, c.y, c.z].map((v) => +v.toFixed(3)) }
})
const reset = () => page.evaluate(() => { const m = window.__measure.measure; m.cancelDraft(); m.clear(); m.setTool('none'); m.setTool('distance') })
/** The state once `ok` holds, or after 5 s: a busy machine answers a pick late. */
async function until(ok) {
  let v = await state()
  for (let i = 0; i < 25 && !ok(v); i++) { await sleep(200); v = await state() }
  return v
}
/** One finger: press, optional drift, release. */
async function finger(x, y, { hold = 80, drift = 0 } = {}) {
  await touch('touchStart', [[x, y]])
  const steps = 4
  for (let i = 1; i <= steps; i++) {
    await sleep(hold / steps)
    if (drift) await touch('touchMove', [[x + (drift * i) / steps, y]])
  }
  await touch('touchEnd', [])
  await sleep(900)
}

// Points on the model that the phone UI does not cover.
const pts = await page.evaluate(async () => {
  const canvas = document.querySelector('canvas')
  const r = canvas.getBoundingClientRect()
  const out = []
  for (let y = r.top + 60; y < r.bottom - 20; y += 24) for (let x = r.left + 30; x < r.right - 30; x += 30) {
    if (document.elementFromPoint(x, y) !== canvas) continue
    if (await window.__measure.picker.pick(x, y, { snaps: null })) out.push([x, y])
  }
  return out
})
console.log('GPU:', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); return g.getParameter(g.getExtension('WEBGL_debug_renderer_info').UNMASKED_RENDERER_WEBGL) }))
await page.evaluate(() => { window.__aims = 0; const m = window.__measure.measure, o = m.aimTouch; let on = false; m.aimTouch = (e) => { if (e && !on) window.__aims++; on = !!e; return o(e) } })
const aims = () => page.evaluate(() => { const n = window.__aims; window.__aims = 0; return n })
console.log('tappable points on the model:', pts.length)
const A = pts[Math.floor(pts.length * 0.35)], B = pts[Math.floor(pts.length * 0.6)]
console.log('A', A, 'B', B)

let failed = 0
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, extra) }

const view0 = await page.evaluate(() => {
  const c = window.__measure.controls()
  return [...c.getPosition().toArray(), ...c.getTarget().toArray()]
})
// A promo card can open over the model at any time and take the tap: close it first.
const clearPromo = () => page.getByRole('button', { name: 'Cerrar', exact: true }).first().tap({ timeout: 400 }).catch(() => {})
const home = () => clearPromo().then(() => page.evaluate((v) => { void window.__measure.controls().setLookAt(...v, false) }, view0)).then(() => sleep(1200))
for (const [name, opts] of [
  ['clean tap (80 ms)', {}],
  ['slow tap (450 ms)', { hold: 450 }],
  ['tap that drifts 9 px', { hold: 160, drift: 9 }],
  ['slow tap that drifts 7 px', { hold: 500, drift: 7 }],
]) {
  await reset()
  await home() // a drifting finger orbits a little: A must still be on the model
  await finger(...A, opts); const one = await until((v) => v.draft === 1)
  const under = await page.evaluate(async ([x, y]) => {
    const el = document.elementFromPoint(x, y)
    return `${el?.tagName}${el?.closest('[data-testid]')?.dataset.testid ?? ''} hit=${!!(await window.__measure.picker.pick(x, y, { snaps: null }))}`
  }, [B[0] + (opts.drift ?? 0), B[1]])
  await finger(...B, opts); const two = await until((v) => v.items.length === 1)
  check(name, one.draft === 1 && two.items.length === 1, JSON.stringify({ afterFirst: one.draft, items: two.items, aimed: await aims(), under }))
}

// Gestures must NOT place points.
await reset(); await home()
await finger(...A, { hold: 300, drift: 90 })
check('a drag orbits and places nothing', (await state()).draft === 0)
await reset()
{
  const [x, y] = A
  await touch('touchStart', [[x - 20, y, 0]])
  await touch('touchStart', [[x - 20, y, 0], [x + 20, y, 1]])
  for (let i = 1; i <= 5; i++) { await sleep(20); await touch('touchMove', [[x - 20 - i * 6, y, 0], [x + 20 + i * 6, y, 1]]) }
  await touch('touchEnd', [[x - 50, y, 0]])
  await touch('touchEnd', [])
  await sleep(900)
  check('a pinch places nothing', (await state()).draft === 0, JSON.stringify(await state()))
  await reset()
  await touch('touchStart', [[x - 20, y, 0]])
  await touch('touchStart', [[x - 20, y, 0], [x + 20, y, 1]])
  await sleep(60)
  await touch('touchEnd', [[x - 20, y, 0]])
  await touch('touchEnd', [])
  await sleep(900)
  check('a two-finger tap places nothing', (await state()).draft === 0)
}

// The panel, as a person opens it.
await page.evaluate(() => { const m = window.__measure.measure; m.cancelDraft(); m.clear(); m.setTool('none') })
await home()
await page.getByRole('button', { name: 'Herramientas' }).first().tap()
await sleep(1200)
await page.getByText(/^Medir$/).last().tap()
await sleep(1500)
await page.getByRole('button', { name: /distancia/i }).first().tap()
await sleep(500)
check('tapping the armed tool keeps it armed', (await state()).tool === 'distance')
await page.screenshot({ path: `${OUT}/2-panel.png` })
const free = await page.evaluate(async () => {
  const canvas = document.querySelector('canvas')
  const out = []
  for (let y = 5; y < innerHeight; y += 15) for (let x = 5; x < innerWidth; x += 15) {
    if (document.elementFromPoint(x, y) === canvas && await window.__measure.picker.pick(x, y, { snaps: null })) out.push([x, y])
  }
  return out
})
check('the model is reachable with the panel open', free.length > 60, `${free.length} cells`)
const C = free[Math.floor(free.length * 0.25)], D = free[Math.floor(free.length * 0.75)]
await finger(...C)
check('first point', (await state()).draft === 1)
await page.screenshot({ path: `${OUT}/3-first-point.png` })
const before = (await state()).cam
await touch('touchStart', [[D[0] - 40, D[1] - 20]])
await sleep(700) // past the long-press menu, which used to cancel the draft
check('a long press keeps the first point', (await state()).draft === 1)
for (let i = 1; i <= 8; i++) { await touch('touchMove', [[D[0] - 40 + i * 5, D[1] - 20 + i * 2.5]]); await sleep(60) }
await sleep(900)
check('the loupe is up', await page.locator('[data-testid="measure-loupe"]').isVisible())
await page.screenshot({ path: `${OUT}/4-loupe.png` })
check('aiming does not orbit', JSON.stringify((await state()).cam) === JSON.stringify(before))
const shown = await page.evaluate(() => window.__measure.measure.getHover()?.live?.value ?? null)
await touch('touchEnd', [])
await sleep(1200)
const end = await state()
check('lifting places what the loupe showed', end.items.length === 1 && shown !== null && Math.abs(end.items[0].v - shown) < 1e-3, JSON.stringify({ shown, end: end.items }))
check('the loupe is gone', await page.locator('[data-testid="measure-loupe"]').count() === 0)
check('the camera is given back', await page.evaluate(() => window.__measure.controls().enabled))
await page.screenshot({ path: `${OUT}/5-done.png` })

// Several points: an area is closed with the Finish button, an angle closes itself.
const tool = (name) => page.getByRole('button', { name }).first().tap()
const free2 = async () => page.evaluate(async () => {
  const canvas = document.querySelector('canvas')
  const out = []
  for (let y = 5; y < innerHeight; y += 15) for (let x = 5; x < innerWidth; x += 15) {
    if (document.elementFromPoint(x, y) === canvas && await window.__measure.picker.pick(x, y, { snaps: null })) out.push([x, y])
  }
  return out
})
await page.evaluate(() => window.__measure.measure.clear())
await tool(/polígono|área/i); await sleep(400)
const P = await free2()
const corner = (fx, fy) => P.reduce((b, p) => { const d = (q) => Math.hypot(q[0] - innerW * fx, q[1] - innerH * fy); return d(p) < d(b) ? p : b })
const { w: innerW, h: innerH } = await page.evaluate(() => ({ w: innerWidth, h: innerHeight }))
for (const c of [[0.25, 0.42], [0.45, 0.42], [0.35, 0.52]]) await finger(...corner(...c))
await page.getByRole('button', { name: /terminar|finalizar|cerrar área/i }).first().tap().catch((e) => console.log(e.message.split('\n')[0]))
await sleep(600)
check('an area closes with the Finish button', (await state()).items.some((i) => i.kind === 'area'), JSON.stringify(await state()))
await page.screenshot({ path: `${OUT}/6-area.png` })
await page.evaluate(() => window.__measure.measure.clear())
await tool(/ángulo/i); await sleep(400)
for (const c of [[0.25, 0.42], [0.45, 0.42], [0.35, 0.52]]) await finger(...corner(...c))
check('an angle takes three taps', (await state()).items.some((i) => i.kind === 'angle'), JSON.stringify(await state()))
check('the performance card waits while measuring', await page.locator('[data-testid="perf-struggle-notice"]').count() === 0)

// The other docks: the model behind them must still orbit.
await page.evaluate(() => window.__measure.measure.clear())
for (const name of [/^Secci[oó]n(es)?$|^Cortes?$/, /^Plantas?$|^Planos?( de planta)?$/]) {
  await page.getByRole('button', { name: 'Herramientas' }).first().tap(); await sleep(1200)
  if (!await page.getByText(name).count()) { console.log('menu:', (await page.locator('body').innerText()).slice(-700)); check(`menu entry ${name}`, false); continue }
  await page.getByText(name).last().tap(); await sleep(1500)
  await clearPromo()
  const cells = await free2()
  const from = cells[Math.floor(cells.length / 2)] ?? [195, 400]
  const c0 = (await state()).cam
  await finger(...from, { hold: 200, drift: 80 })
  check(`${name}: the model answers with the dock open`, JSON.stringify((await state()).cam) !== JSON.stringify(c0), `${cells.length} cells`)
  await page.screenshot({ path: `${OUT}/7-dock-${String(name).replace(/\W+/g, '').slice(0, 6)}.png` })
  await home()
}
await browser.close()
console.log(failed ? `${failed} FAILED` : 'all passed')
process.exit(failed ? 1 : 0)
