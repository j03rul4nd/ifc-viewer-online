// What happens after measuring, on an emulated phone (or DESKTOP=1): adjust a
// point, note, undo, files, the report, a reload, and a browser that refuses to save.
//   npx vite --port 5391 &  node scripts/e2e/measure-work.mjs <outDir> [baseUrl]
// Needs the DEV build: it reads the engine through window.__measure.
import { chromium } from 'playwright-core'
import { statSync } from 'node:fs'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5391'
const MODEL = process.env.MODEL ?? '/Ifc2x3_Duplex_Architecture.ifc'
const desktop = !!process.env.DESKTOP
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
const ctx = await browser.newContext(desktop
  ? { viewport: { width: 1366, height: 800 }, locale: 'es-ES', acceptDownloads: true }
  : { viewport: { width: +(process.env.W ?? 390), height: +(process.env.H ?? 844) }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, locale: 'es-ES', acceptDownloads: true })
// Headless Chrome has a share sheet nobody can answer: take the download path.
await ctx.addInitScript(() => { Object.defineProperty(navigator, 'canShare', { value: undefined }) })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
page.on('console', (m) => { if (/\[measure\]/.test(m.text())) console.log('console:', m.text()) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = 0
const check = (name, ok, extra = '') => { if (!ok) failed++; console.log(ok ? 'ok  ' : 'FAIL', name, extra) }
const state = () => page.evaluate(() => {
  const s = window.__measure.measure.getSnapshot()
  return { items: s.items.map((i) => ({ id: i.id, v: i.value, note: i.note ?? null, pts: i.points })), selected: s.selectedId, draft: s.draftPoints }
})
async function until(ok, ms = 8000) {
  let v = await state()
  for (const end = Date.now() + ms; Date.now() < end && !ok(v);) { await sleep(200); v = await state() }
  return v
}
const shot = (n) => page.screenshot({ path: `${OUT}/${n}.png` })
async function load() {
  await page.goto(`${BASE}/?lang=es&model=${MODEL}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
  await page.waitForFunction(() => window.__measure?.camera && document.querySelector('canvas'), null, { timeout: 180_000 })
  for (let i = 0; i < 120; i++) {
    if (await page.evaluate(async () => {
      const r = document.querySelector('canvas').getBoundingClientRect()
      return !!(await window.__measure.picker.pick(r.left + r.width / 2, r.top + r.height / 2, { snaps: null }))
    }).catch(() => false)) break
    await sleep(1000)
  }
  await sleep(2500)
}
async function openPanel() {
  if (desktop) { await page.keyboard.press('m'); await sleep(800); return }
  await page.getByRole('button', { name: 'Cerrar', exact: true }).first().tap({ timeout: 500 }).catch(() => {})
  await page.getByRole('button', { name: 'Herramientas' }).first().tap()
  await sleep(1000)
  await page.getByText(/^Medir$/).last().tap()
  await sleep(1500)
}
const press = (l) => (desktop ? l.click() : l.tap())

await load()
await openPanel()
const cdp = await ctx.newCDPSession(page)
const touch = (type, pts) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y, id = 0]) => ({ x, y, id })) })
const free = () => page.evaluate(async () => {
  const c = document.querySelector('canvas'), r = c.getBoundingClientRect(), out = []
  for (let y = r.top + 80; y < r.bottom - 20; y += 22) for (let x = r.left + 30; x < r.right - 30; x += 26) {
    if (document.elementFromPoint(x, y) === c && await window.__measure.picker.pick(x, y, { snaps: null })) out.push([x, y])
  }
  return out
})
const tapAt = async ([x, y]) => { if (desktop) await page.mouse.click(x, y); else { await touch('touchStart', [[x, y]]); await sleep(70); await touch('touchEnd', []) } }
const pts = await free()
const A = pts[Math.floor(pts.length * 0.3)], B = pts[Math.floor(pts.length * 0.6)], C = pts[Math.floor(pts.length * 0.8)]
await tapAt(A); await until((v) => v.draft === 1); await tapAt(B)
let s = await until((v) => v.items.length === 1)
check('measures a distance', s.items.length === 1, JSON.stringify({ v: s.items[0]?.v }))
await sleep(600); await shot('1-measured')

// ── Adjust: drag the end point ──
const screenOf = (i) => page.evaluate((i) => {
  const m = window.__measure, it = m.measure.getSnapshot().items[0]
  const v = m.camera().position.clone().set(it.points[i].x, it.points[i].y, it.points[i].z)
  const p = m.picker.project(v); return [p.x, p.y]
}, i)
const g = await screenOf(1)
const v0 = s.items[0].v
if (desktop) {
  await page.mouse.move(...g); await page.mouse.down(); await page.mouse.move((g[0] + C[0]) / 2, (g[1] + C[1]) / 2, { steps: 4 }); await page.mouse.move(...C, { steps: 4 })
} else {
  // 15 px beside it, as a thumb lands.
  await touch('touchStart', [[g[0] + 15, g[1]]])
  for (let i = 1; i <= 8; i++) { await sleep(40); await touch('touchMove', [[g[0] + ((C[0] - g[0]) * i) / 8, g[1] + ((C[1] - g[1]) * i) / 8]]) }
}
await sleep(700)
if (!desktop) check('the loupe follows the point being moved', await page.getByTestId('measure-loupe').count() === 1)
await shot('2-adjusting')
if (desktop) await page.mouse.up(); else await touch('touchEnd', [])
s = await until((v) => Math.abs(v.items[0].v - v0) > 0.01)
check('dragging a point changes the value, and adds nothing', Math.abs(s.items[0].v - v0) > 0.01 && s.items.length === 1 && s.draft === 0, `${v0.toFixed(3)} → ${s.items[0].v.toFixed(3)}`)
const v1 = s.items[0].v
await page.evaluate(() => window.__measure.measure.undo())
s = await state(); check('undo puts the point back', Math.abs(s.items[0].v - v0) < 1e-9)
await page.evaluate(() => window.__measure.measure.redo())
s = await state(); check('redo moves it again', Math.abs(s.items[0].v - v1) < 1e-9)

if (!desktop) {
  // A tap on that same corner is still a new first point.
  await tapAt(await screenOf(1)); s = await until((v) => v.draft === 1)
  check('a tap on a point starts the next measurement there', s.draft === 1, JSON.stringify(s.draft))
  await page.evaluate(() => window.__measure.measure.cancelDraft())
  // A pinch that starts on a point zooms and leaves it where it was.
  await page.evaluate(() => window.__measure.measure.select(window.__measure.measure.getSnapshot().items[0].id))
  const q = await screenOf(1)
  await touch('touchStart', [[q[0], q[1], 0]]); await touch('touchStart', [[q[0], q[1], 0], [q[0] - 60, q[1], 1]])
  for (let i = 1; i <= 5; i++) { await sleep(30); await touch('touchMove', [[q[0] + i * 5, q[1], 0], [q[0] - 60 - i * 5, q[1], 1]]) }
  await touch('touchEnd', []); await sleep(700); s = await state()
  check('a pinch over a point does not move it', Math.abs(s.items[0].v - v1) < 1e-9 && s.draft === 0)
}

// ── Note ──
if (!desktop) { await press(page.getByRole('button', { name: 'Nota', exact: true }).first()); await sleep(300) }
const note = page.getByPlaceholder('Añade una nota…').first()
await note.fill('Revisar con la propiedad'); await note.press('Enter')
s = await until((v) => v.items[0].note !== null)
check('the note is kept', s.items[0].note === 'Revisar con la propiedad', JSON.stringify(s.items[0].note))
await sleep(400); await shot('3-note')

// ── Delete and take it back ──
await page.evaluate(() => { const m = window.__measure.measure; m.remove(m.getSnapshot().items[0].id) })
await sleep(400); await shot('4-deleted')
await press(page.getByRole('button', { name: 'Deshacer', exact: true }).first())
s = await until((v) => v.items.length === 1)
check('a deleted measurement comes back', s.items.length === 1 && s.items[0].note !== null)

// ── Files ──
if (!desktop) { await press(page.getByRole('button', { name: 'Lista' }).first()); await sleep(900) }
await shot('5-list')
async function file(name, act, ms = 180_000) {
  const t = Date.now()
  const wait = page.waitForEvent('download', { timeout: ms })
  await act()
  const d = await wait.catch(() => null)
  if (!d) { check(name, false, 'no download'); return }
  const path = `${OUT}/${d.suggestedFilename().replace(/\d{12}/, 'x')}`
  await d.saveAs(path)
  check(name, statSync(path).size > 200, `${path.split('/').pop()} ${statSync(path).size} B, ${((Date.now() - t) / 1000).toFixed(1)} s`)
}
const more = async (label) => { await press(page.getByRole('button', { name: 'Otros formatos' }).first()); await sleep(250); await press(page.getByRole('button', { name: label, exact: true }).first()) }
await page.evaluate(() => { window.__long = 0; new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__long = Math.max(window.__long, e.duration) }).observe({ entryTypes: ['longtask'] }) })
await file('the PDF report', async () => { await press(page.getByTestId('measure-report')); await sleep(350); await shot('6-working') })
console.log('     longest block of the page while it was made:', await page.evaluate(() => Math.round(window.__long)), 'ms')
await page.getByRole('button', { name: 'Otros formatos' }).first().waitFor({ timeout: 20_000 })
await sleep(500); await shot('6b-offer')
check('after the report, one line about the version with your logo', await page.getByTestId('measure-report-offer').count() === 1)
await press(page.getByTestId('measure-report-offer').getByRole('button'))
check('and it goes away when told to', await page.getByTestId('measure-report-offer').count() === 0)
await press(page.getByRole('button', { name: 'Otros formatos' }).first()); await sleep(300); await shot('7-formats'); await press(page.getByRole('button', { name: 'Otros formatos' }).first())
await file('CSV', () => more('CSV'))
await file('Excel', () => more('Excel'))
await file('DXF plan', () => more('Plano DXF'))

// ── Reload ──
await sleep(900)
await load(); await openPanel()
await sleep(800); await shot('8-offer')
check('the last session is offered', await page.getByRole('button', { name: 'Restaurar' }).count() > 0)
// Measuring before answering must not lose it.
const p2 = await free()
await tapAt(p2[Math.floor(p2.length * 0.3)]); await until((v) => v.draft === 1); await tapAt(p2[Math.floor(p2.length * 0.6)]); await until((v) => v.items.length === 1)
await sleep(1200)
const kept = await page.evaluate(() => JSON.parse(localStorage.getItem(Object.keys(localStorage).find((k) => k.startsWith('pv.measure.session:')))).measurements.length)
const before = await state()
check('measuring before answering keeps both', kept === 2, `${kept} saved, ${before.items.length} in the list, ${before.draft} points drawn`)
await press(page.getByRole('button', { name: 'Restaurar' }).first())
s = await until((v) => v.items.length === 2)
check('restored next to the new one', s.items.length === 2 && s.items.some((i) => i.note))

// ── Storage full, then closed for good ──
const put = () => page.evaluate(() => { const m = window.__measure.measure; m.annotate(m.getSnapshot().items[0].id, { note: String(Math.random()) }) })
await page.evaluate(() => { Storage.prototype.setItem = () => { throw new DOMException('full', 'QuotaExceededError') } })
await put(); await sleep(1500)
const inIdb = await page.evaluate(() => new Promise((res) => { const r = indexedDB.open('ifc-measure', 1); r.onsuccess = () => { const q = r.result.transaction('sessions').objectStore('sessions').getAll(); q.onsuccess = () => { res(q.result.length); r.result.close() } }; r.onerror = () => res(-1) }))
check('with localStorage full it saves in IndexedDB', inIdb > 0, String(inIdb))
await page.evaluate(() => { IDBFactory.prototype.open = () => { throw new Error('SecurityError') } })
await put(); await sleep(1500)
if (!desktop) { await press(page.getByRole('button', { name: 'Lista' }).first()); await sleep(900) }
await shot('9-unsaved')
check('with no storage at all it says so', await page.getByText('Este navegador no nos deja guardar', { exact: false }).count() > 0)
console.log(failed ? `${failed} FAILED` : 'all passed')
await browser.close()
process.exit(failed ? 1 : 0)
