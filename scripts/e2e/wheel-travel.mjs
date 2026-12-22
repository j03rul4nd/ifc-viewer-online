// The wheel carries you through the building, in the real viewer:
//   npx vite --port 5393 &  node scripts/e2e/wheel-travel.mjs <outDir> [baseUrl]
// Needs the DEV build: it reads the camera through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5393'
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, locale: 'es-ES' })
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = false
const check = (name, ok, detail) => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, detail ?? '') }
try {
  await page.goto(`${BASE}/?lang=es&model=/Ifc2x3_Duplex_Architecture.ifc`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForFunction(() => window.__measure?.camera && document.querySelector('canvas'), null, { timeout: 90_000 })
  const spot = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2] })
  const pick = () => page.evaluate(async ([x, y]) => (await window.__measure.picker.pick(x, y, { snaps: null }))?.depth ?? null, spot)
  for (let i = 0; i < 60 && (await pick().catch(() => null)) === null; i++) await sleep(500)
  await sleep(2500)
  const cam = () => page.evaluate(() => { const c = window.__measure.camera().position; return [c.x, c.y, c.z] })
  // Still for five frames in a row: a busy machine draws late, so no fixed wait.
  const settled = () => page.evaluate(() => new Promise((done) => {
    let last = null, still = 0, moved = false, frames = 0
    const tick = () => {
      const c = window.__measure.camera().position
      const same = last && Math.hypot(c.x - last[0], c.y - last[1], c.z - last[2]) < 1e-3
      if (last && !same) moved = true
      still = same ? still + 1 : 0
      last = [c.x, c.y, c.z]
      if ((moved && still >= 5) || ++frames > 90) done(last)
      else requestAnimationFrame(tick)
    }
    tick()
  }))
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
  await page.mouse.move(...spot)
  await settled(); await settled()
  const start = await cam()
  const depth = await pick()
  await page.screenshot({ path: `${OUT}/0-start.png` })

  // One notch at a time, unhurried: how most people scroll.
  const steps = []
  let prev = start
  for (let i = 0; i < 34; i++) {
    await page.mouse.wheel(0, -100)
    const now = await settled()
    steps.push(dist(prev, now)); prev = now
    if (i === 10 || i === 20) await page.screenshot({ path: `${OUT}/${i}.png` })
  }
  console.log('first surface', depth?.toFixed(2), 'm · steps', steps.map((s) => s.toFixed(2)).join(' '))
  check('no notch is dead', Math.min(...steps) > 0.05, `min ${Math.min(...steps).toFixed(3)} m`)
  check('went past the first surface', dist(start, prev) > depth, `${dist(start, prev).toFixed(1)} m travelled`)
  await page.screenshot({ path: `${OUT}/end.png` })

  // The renderer draws on demand: the last frame must show where the camera
  // stopped. An input event forces a fresh one, which must look the same.
  const clip = { x: spot[0] - 330, y: spot[1] - 150, width: 300, height: 300 }
  const shot = () => page.screenshot({ clip })
  const far = await shot()
  for (let i = 0; i < 6; i++) { await page.mouse.wheel(0, 100); await settled() }
  await sleep(1500)
  const resting = await shot()
  await page.mouse.move(spot[0] + 1, spot[1]); await sleep(1000)
  check('the picture followed the camera', !resting.equals(far))
  check('no stale frame after stopping', resting.equals(await shot()))

  // Sideways: Shift+wheel and a touchpad's horizontal scroll.
  let before = await cam()
  await page.keyboard.down('Shift'); await page.mouse.wheel(0, 100); await page.keyboard.up('Shift')
  await sleep(500)
  let after = await cam()
  check('Shift+wheel moves sideways', dist(before, after) > 0.05 && Math.abs(after[1] - before[1]) < 0.01, dist(before, after).toFixed(2))
  before = after
  for (let i = 0; i < 10; i++) await page.mouse.wheel(-20, 1)
  await sleep(500)
  after = await cam()
  check('two-finger horizontal scroll moves sideways', dist(before, after) > 0.05 && Math.abs(after[1] - before[1]) < 0.01, dist(before, after).toFixed(2))

  // Out again.
  for (let i = 0; i < 30; i++) { await page.mouse.wheel(0, 100); await sleep(80) }
  await sleep(700)
  check('backs out', dist(await cam(), after) > 5, `${dist(await cam(), after).toFixed(1)} m`)
  await page.screenshot({ path: `${OUT}/out.png` })
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
