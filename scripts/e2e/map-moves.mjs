// Moves the map makes by itself, in the real viewer: coasting after a drag and
// the double-click flight. Real input events; after each one the camera must stand still and drawing go back to
// what it was at rest.
//   VITE_FEATURE_GIS=true npx vite --port 5394 &  node scripts/e2e/map-moves.mjs <outDir> [baseUrl] [glide,fly]
// Needs the DEV build: it reads the camera through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5394'
const want = (part) => (process.argv[4] ?? 'glide,fly').split(',').includes(part)
const MODEL = `${BASE}/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc`
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, locale: 'es-ES' })
let failed = false
page.on('pageerror', (e) => { failed = true; console.log('PAGE ERROR', e.message) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const check = (name, ok, detail) => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, detail ?? '') }
const gap = (a, b) => Math.hypot(...a.map((v, i) => v - b[i]))
try {
  await page.addInitScript(() => {
    localStorage.setItem('ifc-geo-consent:v1', '1')
    // A frame counts as drawn when anything reached the GPU in it.
    for (const name of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced']) {
      const real = WebGL2RenderingContext.prototype[name]
      WebGL2RenderingContext.prototype[name] = function (...a) { window.__drew = true; return real.apply(this, a) }
    }
  })
  await page.goto(`${BASE}/?lang=es&model=${MODEL}&map=terrain,buildings&validate=0`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.waitForFunction(() => window.__measure?.camera && document.querySelector('canvas'), null, { timeout: 90_000 })
  await page.waitForFunction(() => window.__measure.travelGroundAt(0, 0) !== null, null, { timeout: 120_000, polling: 500 })
  await sleep(12_000)
  // Every frame: where the camera is, how low over the ground, and what was drawn.
  await page.evaluate(() => {
    const w = window
    w.__low = Infinity
    w.__trail = []
    w.__ticks = 0
    w.__draws = 0
    w.__moves = 0
    w.__measure.controls().addEventListener('control', () => { w.__moves++ })
    const tick = () => {
      const c = w.__measure.camera().position
      w.__low = Math.min(w.__low, c.y - (w.__measure.travelGroundAt(c.x, c.z) ?? -Infinity))
      w.__trail.push([performance.now(), c.x, c.y, c.z])
      if (w.__trail.length > 2000) w.__trail.shift()
      w.__ticks++
      if (w.__drew) { w.__draws++; w.__drew = false }
      requestAnimationFrame(tick)
    }
    tick()
  })
  const box = () => page.evaluate(() => { const r = document.querySelector('canvas').getBoundingClientRect(); return [r.left, r.top, r.width, r.height] })
  let [left, top, width, height] = await box()
  const at = (fx, fy) => [left + width * fx, top + height * fy]
  const drawn = () => page.evaluate(() => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))))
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
  const pose = () => page.evaluate(() => {
    const c = window.__measure.camera().position
    const k = window.__measure.controls()
    return { at: [c.x, c.y, c.z], h: c.y - window.__measure.travelGroundAt(c.x, c.z), az: k.azimuthAngle, polar: k.polarAngle }
  })
  const pick = (p) => page.evaluate(async ([x, y]) => {
    const h = await window.__measure.pickForDrag(x, y)
    return h && { p: [h.point.x, h.point.y, h.point.z], model: h.model }
  }, p)
  const project = (p) => page.evaluate(([x, y, z]) => {
    const cam = window.__measure.camera()
    cam.updateMatrixWorld()
    const v = cam.position.clone().set(x, y, z).project(cam)
    const r = document.querySelector('canvas').getBoundingClientRect()
    return [r.left + ((v.x + 1) / 2) * r.width, r.top + ((1 - v.y) / 2) * r.height]
  }, p)
  /** Over `ms` of doing nothing: frames drawn and engine wake-ups per tick, and how far the camera went. */
  const idle = (ms = 1000) => page.evaluate(async (ms) => {
    const read = () => { const c = window.__measure.camera().position; return { ticks: window.__ticks, draws: window.__draws, moves: window.__moves, at: [c.x, c.y, c.z], wakes: window.__ifcGovernor().wakes } }
    const a = read()
    await new Promise((r) => setTimeout(r, ms))
    const b = read()
    return { moved: Math.hypot(...a.at.map((v, i) => v - b.at[i])), moves: b.moves - a.moves, draws: b.draws - a.draws, wakes: b.wakes - a.wakes, ticks: b.ticks - a.ticks }
  }, ms)
  /** Still, and nobody announcing moves, once the 600 ms the governor stays awake are over. */
  const rests = async (name) => {
    await sleep(1600)
    const r = await idle()
    check(`${name}: at rest afterwards`, r.moved === 0 && r.moves === 0 && r.wakes <= idleWakes + 3, JSON.stringify(r))
  }
  const mark = () => page.evaluate(() => { window.__trail.length = 0; return performance.now() })
  /** How long after `t` the camera kept moving, the way it went and the biggest frame. */
  const trail = (t) => page.evaluate((t) => {
    const k = window.__trail.filter((s) => s[0] >= t)
    let end = 0, way = 0, frame = 0
    for (let i = 1; i < k.length; i++) {
      const d = Math.hypot(k[i][1] - k[i - 1][1], k[i][2] - k[i - 1][2], k[i][3] - k[i - 1][3])
      if (d > 1e-6) end = k[i][0] - t
      way += d
      frame = Math.max(frame, k[i][0] - k[i - 1][0])
    }
    return { ms: Math.round(end), way: +way.toFixed(2), frame: Math.round(frame) }
  }, t)
  // A stall between the last move and the release is a still hand to the page, so the times come back too.
  await page.evaluate(() => {
    const seen = (e) => { if (e.type === 'pointermove') window.__lastMove = e.timeStamp; else window.__late = e.timeStamp - window.__lastMove }
    for (const n of ['pointermove', 'pointerup']) window.addEventListener(n, seen, true)
  })
  const flick = async (from, to, still = 0) => {
    await page.mouse.move(...from)
    await page.mouse.down()
    for (let i = 1; i <= 14; i++) { await page.mouse.move(from[0] + ((to[0] - from[0]) * i) / 14, from[1] + ((to[1] - from[1]) * i) / 14); await sleep(12) }
    if (still) await sleep(still)
    await page.mouse.up()
    return mark()
  }
  const before = await idle()
  const idleWakes = before.wakes
  console.log('at rest before anything', JSON.stringify(before))

  if (want('glide')) {
    for (const [name, h, tilt] of [['high', 1500, 0.9], ['middle', 120, 0.6], ['street', 1.7, 0.2]]) {
      let t
      for (let i = 0; i < 4; i++) {
        await stand(-150, -900, h, tilt, Math.PI)
        t = await flick(at(0.6, 0.65), at(0.35, 0.72))
        if (await page.evaluate(() => window.__late) < 55) break
        console.log('     ', name, 'the page stalled before the release; again')
      }
      await sleep(1500)
      const g = await trail(t)
      check(`${name}: coasts and stops`, g.way > h * 0.02 && g.ms > 350 && g.ms < 1400, JSON.stringify(g))
      await rests(name)
    }
    // The map itself is drawn on every tick, moving or not (render governor). With
    // it hidden the gate decides: awake for the coast, asleep after it.
    const hid = await page.evaluate(() => {
      const out = window.__measure.scene().children.filter((o) => o.visible && !o.isLight && !o.isCamera && !/^(ifc-model-pivot-|measure-overlay|section-gizmos)/.test(o.name))
      window.__hidden = out
      for (const o of out) o.visible = false
      return out.map((o) => o.name || o.type)
    })
    {
      await stand(-150, -900, 120, 0.6, Math.PI)
      const t0 = await flick(at(0.6, 0.65), at(0.35, 0.72))
      await sleep(6500)
      const g = await trail(t0)
      const r = await idle(2000)
      check('with the map hidden, drawing stops after the coast', g.way > 2 && r.draws <= 12, `coast ${JSON.stringify(g)}, then ${r.draws} draws in ${r.ticks} ticks (hidden: ${hid.join(', ')})`)
      await page.evaluate(() => { for (const o of window.__hidden) o.visible = true })
    }
    await stand(-150, -900, 120, 0.6, Math.PI)
    let t = await flick(at(0.6, 0.65), at(0.35, 0.72), 250)
    await sleep(700)
    check('a still release stays put', (await trail(t)).way < 0.01, JSON.stringify(await trail(t)))
    for (const [name, stop] of [
      ['a press', async () => { await page.mouse.down(); await page.mouse.up() }],
      ['a key', () => page.keyboard.press('x')],
    ]) {
      await stand(-150, -900, 120, 0.6, Math.PI)
      await flick(at(0.6, 0.65), at(0.35, 0.72))
      await sleep(80)
      await stop()
      t = await mark()
      await sleep(600)
      check(`${name} stops it`, (await trail(t)).way < 0.01, JSON.stringify(await trail(t)))
    }
    await page.emulateMedia({ reducedMotion: 'reduce' })
    await stand(-150, -900, 120, 0.6, Math.PI)
    t = await flick(at(0.6, 0.65), at(0.35, 0.72))
    await sleep(700)
    check('reduced motion: no coast', (await trail(t)).way < 0.01, JSON.stringify(await trail(t)))
    await page.emulateMedia({ reducedMotion: 'no-preference' })
  }

  if (want('fly')) {
    for (const [name, h, tilt, p] of [['high', 1500, 0.9, at(0.35, 0.65)], ['middle', 120, 0.6, at(0.62, 0.7)], ['far', 60, 0.25, at(0.5, 0.42)], ['street', 1.7, 0.2, at(0.45, 0.75)]]) {
      await stand(-150, -900, h, tilt, Math.PI)
      const hit = await pick(p)
      const from = await pose()
      const t = await mark()
      await page.mouse.dblclick(...p)
      await sleep(2200)
      const to = await pose()
      const share = 1 - gap(to.at, hit.p) / gap(from.at, hit.p)
      const px = Math.hypot(...(await project(hit.p)).map((v, i) => v - p[i]))
      check(`${name}: flies half of the way`, share > (h < 5 ? 0.3 : 0.45) && share < 0.55 && (h < 5 || px < 3), `${(share * 100).toFixed(0)} % of ${gap(from.at, hit.p).toFixed(0)} m, ${px.toFixed(1)} px off, height ${from.h.toFixed(1)} -> ${to.h.toFixed(1)}, ${JSON.stringify(await trail(t))}`)
      await rests(name)
    }
    await stand(-150, -900, 1500, 0.9, Math.PI)
    const p = at(0.35, 0.65)
    await page.mouse.dblclick(...p)
    await sleep(250)
    await page.mouse.down(); await page.mouse.up()
    const t = await mark()
    await sleep(800)
    const h = (await pose()).h
    check('a press ends the flight', (await trail(t)).way < 0.01 && h > 800 && h < 1499, `height ${h.toFixed(0)}`)
    // On the model it still turns to the point and stays where it is.
    await page.evaluate(() => window.__measure.frame()); await sleep(1200)
    let spot = null
    for (const fx of [0.5, 0.45, 0.55, 0.4, 0.6]) for (const fy of [0.5, 0.4, 0.6]) if (!spot && (await pick(at(fx, fy)))?.model) spot = at(fx, fy)
    const a = await pose()
    await page.mouse.dblclick(...spot)
    await sleep(1800)
    const b = await pose()
    check('on the model it does not fly', gap(a.at, b.at) < 0.5, `moved ${gap(a.at, b.at).toFixed(2)} m, turned ${(b.az - a.az).toFixed(2)}`)
  }

  const low = await page.evaluate(() => window.__low)
  check('never under the ground', low > 1.55, `lowest ${low.toFixed(2)} m`)
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
