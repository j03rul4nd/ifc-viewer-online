// Dragging the map by hand, in the real viewer: the point under the cursor at
// press is still under it at release, a right-drag turns around the middle of
// the view, and nobody ends under the ground.
//   VITE_FEATURE_GIS=true npx vite --port 5394 &  node scripts/e2e/map-drag.mjs <outDir> [baseUrl] [hold,exact,horizon,turn]
// Needs the DEV build: it reads the camera through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5394'
/** The model and rest checks always run. */
const want = (part) => (process.argv[4] ?? 'hold,exact,horizon,turn').split(',').includes(part)
const MODEL = `${BASE}/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc`
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'es-ES' })
page.on('pageerror', (e) => { failed = true; console.log('PAGE ERROR', e.message) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
let failed = false
const check = (name, ok, detail) => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, detail ?? '') }
try {
  await page.addInitScript(() => localStorage.setItem('ifc-geo-consent:v1', '1'))
  await page.goto(`${BASE}/?lang=es&model=${MODEL}&map=terrain,buildings&validate=0`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForFunction(() => window.__measure?.camera && document.querySelector('canvas'), null, { timeout: 90_000 })
  // The map takes about a minute; the panels move the canvas meanwhile.
  await page.waitForFunction(() => window.__measure.travelGroundAt(0, 0) !== null, null, { timeout: 120_000, polling: 500 })
  await sleep(12_000)
  const [left, top, width, height] = await page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })
  const at = (fx, fy) => [left + width * fx, top + height * fy]
  const pick = (p) => page.evaluate(async ([x, y]) => {
    const h = await window.__measure.pickForDrag(x, y)
    if (!h) return null
    const { x: hx, y: hy, z: hz } = h.point
    return { p: [hx, hy, hz], model: h.model, up: hy - window.__measure.travelGroundAt(hx, hz) }
  }, p)

  // Watch every frame: the lowest the camera ever is over the ground.
  await page.evaluate(() => {
    window.__low = Infinity
    const tick = () => {
      const c = window.__measure.camera().position
      window.__low = Math.min(window.__low, c.y - (window.__measure.travelGroundAt(c.x, c.z) ?? -Infinity))
      requestAnimationFrame(tick)
    }
    tick()
  })
  const project = (p) => page.evaluate(([x, y, z]) => {
    const cam = window.__measure.camera()
    cam.updateMatrixWorld()
    const v = cam.position.clone().set(x, y, z).project(cam)
    const r = document.querySelector('canvas').getBoundingClientRect()
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]
  }, p)
  const pose = () => page.evaluate(() => {
    const c = window.__measure.camera().position
    const k = window.__measure.controls()
    return { at: [c.x, c.y, c.z], h: c.y - window.__measure.travelGroundAt(c.x, c.z), az: k.azimuthAngle, polar: k.polarAngle }
  })
  /** Two frames: what was asked for is on screen, however slow the machine. */
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
  /** Stand `h` metres over (x, z), looking `tilt` below the horizon towards `az`. */
  const stand = async (x, z, h, tilt, az) => {
    await page.evaluate(([x, z, h, tilt, az]) => {
      const y = window.__measure.travelGroundAt(x, z) + h
      const d = Math.max(10, h * 2)
      window.__measure.controls().setLookAt(x, y, z,
        x + Math.sin(az) * Math.cos(tilt) * d, y - Math.sin(tilt) * d, z + Math.cos(az) * Math.cos(tilt) * d, false)
    }, [x, z, h, tilt, az])
    await sleep(500)
    await drawn()
  }
  const drag = async (from, to, button = 'left', steps = 12) => {
    const over = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.tagName, from)
    if (over !== 'CANVAS') throw new Error(`the press at ${from} would land on a ${over}`)
    await page.mouse.move(...from)
    await page.mouse.down({ button })
    for (let i = 1; i <= steps; i++) {
      await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / steps, from[1] + ((to[1] - from[1]) * i) / steps)
      await sleep(16)
    }
    await sleep(350)
    await drawn()
  }
  const gap = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1])

  const cost = await page.evaluate(async ([x, y]) => {
    const out = []
    for (let i = 0; i < 6; i++) {
      const t = performance.now()
      const p = window.__measure.pickForDrag(x, y)
      const sync = performance.now() - t
      await p
      out.push([+sync.toFixed(1), Math.round(performance.now() - t)])
    }
    return out
  }, at(0.3, 0.8))
  console.log('pick cost [on the page, until the answer] ms', JSON.stringify(cost))

  // A. The hold. The district lies north of the hotel.
  const places = [
    ['high', 0, 0, 1500, 0.9, Math.PI], ['high, flat', 0, 0, 600, 0.35, Math.PI],
    ['middle', -150, -900, 120, 0.6, Math.PI], ['middle, flat', -150, -900, 60, 0.25, Math.PI],
    ['street', -150, -900, 1.7, 0.12, Math.PI], ['street, other way', -150, -900, 1.7, 0.2, 0.4],
  ]
  if (want('hold')) for (const [name, x, z, h, tilt, az] of places) {
    for (let [k, from, to] of [['facade', null, null], ['sideways', at(0.55, 0.7), at(0.3, 0.75)], ['away', at(0.45, 0.62), at(0.4, 0.8)], ['wall', at(0.55, 0.45), at(0.35, 0.4)]]) {
      await stand(x, z, h, tilt, az)
      if (!from) {
        // Any wall in view, first one found.
        for (let i = 0; i < 40 && !from; i++) {
          const p = at(0.1 + 0.07 * (i % 8), 0.2 + 0.09 * Math.floor(i / 8))
          const hit = await pick(p)
          if (hit && !hit.model && hit.up > 3) { from = p; to = [p[0] + (p[0] < left + width * 0.3 ? 180 : -180), p[1] + 40] }
        }
        if (!from) { console.log('     ', name, 'no wall in view'); continue }
      }
      const held = await pick(from)
      if (!held || held.model) { console.log('     ', name, k, held ? 'on the model' : 'on the sky'); continue }
      const before = await pose()
      await drag(from, to)
      const px = gap(await project(held.p), to)
      const after = await pose()
      await page.mouse.up()
      // Seen too flat (under 2 degrees in the street, 6 from high up) the ground fades instead of holding.
      const flattest = Math.min(...[before, after].map(({ at }) => (at[1] - held.p[1]) / Math.hypot(held.p[0] - at[0], held.p[2] - at[2])))
      const fades = flattest > 0 && flattest < Math.min(0.1, Math.max(0.03, h / 1000))
      check(`${name}, ${k}: ${fades ? 'fades' : 'held'}`, px < (fades ? 40 : 3), `${px.toFixed(1)} px, ${held.up > 2 ? `building ${held.up.toFixed(0)} m up` : 'ground'}, slope ${flattest.toFixed(2)}, moved ${Math.hypot(...before.at.map((v, i) => v - after.at[i])).toFixed(0)} m, height ${before.h.toFixed(1)} -> ${after.h.toFixed(1)}`)
    }
    await page.screenshot({ path: `${OUT}/${name.replace(/\W+/g, '-')}.png` })
  }

  // The quick answer against the slow, exact one: the triangles that are drawn.
  // Only the near district can be asked; the far city has no triangles to ask.
  if (want('exact')) {
    await stand(0, -350, 90, 0.35, Math.PI)
    const offs = []
    for (let i = 0; i < 24; i++) {
      const p = at(0.08 + 0.075 * (i % 8), 0.25 + 0.15 * Math.floor(i / 8))
      const off = await page.evaluate(async ([x, y]) => {
        const [a, b] = [await window.__measure.pickForDrag(x, y), await window.__measure.picker.pick(x, y, { snaps: null })]
        return a && b?.map?.kind === 'building' ? a.point.distanceTo(b.surfacePoint) : null
      }, p)
      if (off !== null) offs.push(off)
    }
    check('takes hold of the wall that is drawn', offs.length > 0 && Math.max(...offs) < 0.05, `${offs.length} walls, worst ${Math.max(...offs).toFixed(3)} m`)
  }

  // Up to the horizon and beyond, frame by frame: no step much bigger than the last.
  if (want('horizon')) {
  await stand(-150, -900, 60, 0.25, Math.PI)
  await page.mouse.move(...at(0.5, 0.8)); await page.mouse.down()
  const steps = []
  let prev = (await pose()).at
  for (let y = 0.8; y > 0.05; y -= 0.025) {
    await page.mouse.move(...at(0.5, y)); await drawn()
    const now = (await pose()).at
    steps.push(Math.hypot(now[0] - prev[0], now[2] - prev[2])); prev = now
  }
  await page.mouse.up()
  console.log('to the horizon, m per 13 px:', steps.map((s) => s.toFixed(0)).join(' '))
  check('the horizon is no jump', Math.max(...steps) < 700 && steps.at(-1) < 100, `max ${Math.max(...steps).toFixed(0)} m`)
  }

  // B. The turn.
  if (want('turn')) for (const [name, x, z, h, tilt] of [['high', 0, 0, 1500, 0.9], ['middle', -150, -900, 120, 0.6]]) {
    for (const button of ['right', 'middle', 'ctrl']) {
      await stand(x, z, h, tilt, Math.PI)
      const mid = await page.evaluate(() => {
        const cam = window.__measure.camera()
        const p = cam.getWorldDirection(cam.position.clone()).add(cam.position).project(cam)
        const r = document.querySelector('canvas').getBoundingClientRect()
        return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]
      })
      const centre = await pick(mid)
      const before = await pose()
      if (button === 'ctrl') await page.keyboard.down('Control')
      await drag(at(0.5, 0.6), at(0.35, 0.5), button === 'ctrl' ? 'left' : button)
      const px = gap(await project(centre.p), mid)
      const after = await pose()
      await page.mouse.up({ button: button === 'ctrl' ? 'left' : button })
      if (button === 'ctrl') await page.keyboard.up('Control')
      check(`${name}, ${button}: turns around the middle`, px < 4 && Math.abs(after.az - before.az) > 0.3 && Math.abs(after.polar - before.polar) > 0.05,
        `${px.toFixed(1)} px, turned ${(after.az - before.az).toFixed(2)}, tilted ${(after.polar - before.polar).toFixed(2)}`)
    }
  }
  // On the model the left button still orbits.
  await page.evaluate(() => window.__measure.frame()); await sleep(1200)
  let spot = null
  for (const fx of [0.5, 0.45, 0.55, 0.4, 0.6]) for (const fy of [0.5, 0.4, 0.6]) {
    if (!spot && (await pick(at(fx, fy)))?.model) spot = at(fx, fy)
  }
  await page.screenshot({ path: `${OUT}/model.png` })
  const before = await pose()
  await drag(spot, [spot[0] - 150, spot[1]])
  await page.mouse.up()
  const turned = await pose()
  check('on the model the left button orbits', Math.abs(turned.az - before.az) > 0.3, (turned.az - before.az).toFixed(2))
  // Shift + left pans: no turn.
  await page.keyboard.down('Shift')
  await drag(at(0.3, 0.8), at(0.4, 0.8)); await page.mouse.up()
  await page.keyboard.up('Shift')
  const panned = await pose()
  const spin = Math.abs(Math.sin((panned.az - turned.az) / 2))
  check('Shift + left pans', spin < 0.01 && gap(panned.at, turned.at) > 0.5, `turned ${(panned.az - turned.az).toFixed(3)}, moved ${gap(panned.at, turned.at).toFixed(1)} m`)

  // H. A still camera afterwards, and never under the ground.
  await sleep(1500)
  const rest = await pose()
  await sleep(800)
  const later = await pose()
  check('the camera comes to rest', rest.at.every((v, i) => v === later.at[i]))
  // Pulled again and again towards the horizon, it stays near the project.
  await stand(0, 0, 3000, 0.4, Math.PI)
  for (let i = 0; i < 8; i++) { await drag(at(0.3, 0.8), at(0.3, 0.2), 'left', 6); await page.mouse.up() }
  const far = Math.hypot(...(await pose()).at.filter((_, i) => i !== 1))
  check('never lost', far > 5000 && far < 30_500, `${(far / 1000).toFixed(1)} km from the project`)
  // Dive and turn at the ground from low down.
  await stand(-150, -900, 8, 0.3, 1)
  await drag(at(0.55, 0.25), at(0.4, 0.8), 'right'); await page.mouse.up({ button: 'right' })
  await drag(at(0.3, 0.85), at(0.4, 0.2), 'right'); await page.mouse.up({ button: 'right' })
  await drag(at(0.3, 0.85), at(0.4, 0.2)); await page.mouse.up()
  const low = await page.evaluate(() => window.__low)
  check('never under the ground', low > 1.55, `lowest ${low.toFixed(2)} m`)
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
