// Moves the map makes by itself, in the real viewer: coasting after a drag, the
// double-click flight and the compass; and moves with keys and with fingers
// (Chrome's own touch events, not a phone). Real input events; after each one the
// camera must stand still and drawing go back to what it was at rest. Moves are
// timed: with the machine under load, run the parts one by one.
//   VITE_FEATURE_GIS=true npx vite --port 5394 &  node scripts/e2e/map-moves.mjs <outDir> [baseUrl] [glide,fly,touch,keys,compass,phone]
// Needs the DEV build: it reads the camera through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5394'
const want = (part) => (process.argv[4] ?? 'glide,fly,touch,keys,compass,phone').split(',').includes(part)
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
  // On a busy machine the app offers help over the corner where the compass is.
  await page.addStyleTag({ content: '[data-testid=perf-struggle-notice]{display:none!important}' })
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
      const h = c.y - (w.__measure.travelGroundAt(c.x, c.z) ?? -Infinity)
      if (h < w.__low) { w.__low = h; w.__lowAt = [w.__part, c.x, c.y, c.z] }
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
  const part = (name) => page.evaluate((n) => { window.__part = n }, name)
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
        if (await page.evaluate(() => window.__late) < 75) break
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

  if (want('touch')) {
    const cdp = await page.context().newCDPSession(page)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 3 })
    const send = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
    /** Fingers from `a` to `b` (lists of points), let go with or without a pause. */
    const swipe = async (a, b, still = 300, steps = 16) => {
      await send('touchStart', a.slice(0, 1))
      if (a.length > 1) await send('touchStart', a)
      for (let i = 1; i <= steps; i++) { await send('touchMove', a.map((p, k) => p.map((v, j) => v + ((b[k][j] - v) * i) / steps))); await sleep(12) }
      if (still) { await sleep(still); await drawn() }
    }
    const lift = () => send('touchEnd', [])
    const away = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1])
    for (const [name, h, tilt] of [['high', 1500, 0.9], ['middle', 120, 0.6], ['street', 1.7, 0.2]]) {
      await stand(-150, -900, h, tilt, Math.PI)
      const from = at(0.6, 0.7), to = at(0.3, 0.75)
      const held = await pick(from)
      await swipe([from], [to])
      const px = away(await project(held.p), to)
      await lift()
      check(`${name}: one finger holds the map`, px < 3, `${px.toFixed(1)} px`)
      await rests(`${name}, one finger`)
      // Apart, and turned by 40 degrees.
      await stand(-150, -900, h, tilt, Math.PI)
      await part(`${name}, two fingers`)
      const m = at(0.35, 0.6)
      const ring = (r, deg) => [0, 180].map((o) => [m[0] + r * Math.cos(((deg + o) * Math.PI) / 180), m[1] + r * Math.sin(((deg + o) * Math.PI) / 180)])
      const mid = await pick(m)
      let a = await pose()
      await swipe(ring(60, 0), ring(150, 40))
      let b = await pose()
      let off = away(await project(mid.p), m)
      await page.screenshot({ path: `${OUT}/pinch-${name}.png` })
      await lift()
      const spin = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az))
      check(`${name}: two fingers come closer and turn together`, gap(b.at, mid.p) < gap(a.at, mid.p) * 0.62 && spin > 0.4 && spin < 0.75 && (off < 25 || h < 5), `${gap(a.at, mid.p).toFixed(1)} -> ${gap(b.at, mid.p).toFixed(1)} m, turned ${((spin * 180) / Math.PI).toFixed(0)} deg, middle ${off.toFixed(1)} px off, height ${a.h.toFixed(1)} -> ${b.h.toFixed(1)}`)
      await rests(`${name}, two fingers`)
      a = await pose()
      await swipe(ring(150, 0), ring(60, 0)); await lift()
      b = await pose()
      check(`${name}: and back out`, b.h > a.h * 1.5 || gap(b.at, a.at) > 1, `height ${a.h.toFixed(1)} -> ${b.h.toFixed(1)}`)
      await part(`${name}, tilt`)
      // Side by side, up and then down.
      await stand(-150, -900, h, tilt, Math.PI)
      a = await pose()
      const side = (y) => [[m[0] - 60, y], [m[0] + 60, y]]
      await swipe(side(m[1]), side(m[1] - 90)); await lift()
      b = await pose()
      await swipe(side(m[1] - 90), side(m[1] + 60)); await lift()
      const c = await pose()
      check(`${name}: two fingers up and down tilt`, (b.polar > a.polar + 0.2 || b.polar > 1.5) && c.polar < b.polar - 0.4 && Math.abs(Math.sin(c.az - a.az)) < 0.02, `${a.polar.toFixed(2)} -> ${b.polar.toFixed(2)} -> ${c.polar.toFixed(2)}, height ${b.h.toFixed(1)}`)
    }
    await part('one finger')
    await stand(-150, -900, 120, 0.6, Math.PI)
    // Stamped 12 ms apart, as the screen would: how late the page hears them does not count.
    const start = Date.now() / 1000
    const [from, to] = [at(0.6, 0.65), at(0.35, 0.72)]
    const timed = (type, k) => cdp.send('Input.dispatchTouchEvent', { type, timestamp: start + k * 0.012, touchPoints: type === 'touchEnd' ? [] : [{ x: from[0] + ((to[0] - from[0]) * k) / 16, y: from[1] + ((to[1] - from[1]) * k) / 16, id: 0 }] })
    await timed('touchStart', 0)
    for (let k = 1; k <= 16; k++) { await timed('touchMove', k); await sleep(12) }
    await timed('touchEnd', 17)
    const t = await mark()
    await sleep(2500)
    check('a finger that lets go moving leaves it coasting', (await trail(t)).way > 2, JSON.stringify(await trail(t)))
    // A double tap.
    await stand(-150, -900, 120, 0.6, Math.PI)
    const spotH = (await pose()).h
    for (let i = 0; i < 2; i++) { await send('touchStart', [at(0.62, 0.7)]); await sleep(40); await lift(); await sleep(60) }
    await sleep(1500)
    console.log('      a double tap: height', spotH.toFixed(0), '->', (await pose()).h.toFixed(0))
    await part('the model')
    // Held still: the menu, on the model as with the right button.
    await page.evaluate(() => { window.__menus = 0; window.addEventListener('contextmenu', () => { window.__menus++ }) })
    await page.evaluate(() => window.__measure.frame()); await sleep(1200)
    let spot = null
    for (const fx of [0.5, 0.45, 0.55, 0.4, 0.6]) for (const fy of [0.5, 0.4, 0.6]) if (!spot && (await pick(at(fx, fy)))?.model) spot = at(fx, fy)
    let a = await pose()
    await swipe([spot], [[spot[0] - 120, spot[1]]]); await lift()
    await sleep(600)
    let b = await pose()
    check('one finger on the model orbits it', Math.abs(b.az - a.az) > 0.2, (b.az - a.az).toFixed(2))
    await page.evaluate(() => window.__measure.frame()); await sleep(1200)
    a = await pose()
    await send('touchStart', [spot]); await sleep(800)
    const menus = await page.evaluate(() => window.__menus)
    await page.screenshot({ path: `${OUT}/long-press.png` })
    await lift()
    check('a long press opens the menu and moves nothing', menus === 1 && gap((await pose()).at, a.at) < 0.01, `${menus} menu`)
    await page.keyboard.press('Escape')
    const own = await page.evaluate(() => { const c = window.__measure.controls(); const A = c.constructor.ACTION; return c.touches.one === A.TOUCH_ROTATE && c.touches.two !== A.NONE })
    check('the fingers are handed back', own)
    await cdp.send('Emulation.setTouchEmulationEnabled', { enabled: false })
  }

  if (want('keys')) {
    const middle = () => page.evaluate(() => {
      const cam = window.__measure.camera()
      const p = cam.getWorldDirection(cam.position.clone()).add(cam.position).project(cam)
      const r = document.querySelector('canvas').getBoundingClientRect()
      return [r.left + ((p.x + 1) / 2) * r.width, r.top + ((1 - p.y) / 2) * r.height]
    })
    /** Hold keys for `ms`; false when the page drew too few frames to feel them. */
    const hold = async (keys, ms) => {
      const ticks = await page.evaluate(() => window.__ticks)
      for (const k of keys) await page.keyboard.down(k)
      await sleep(ms)
      for (const k of [...keys].reverse()) await page.keyboard.up(k)
      const felt = (await page.evaluate(() => window.__ticks)) - ticks > ms / 50
      await sleep(400)
      return felt
    }
    /** From the same place until the page keeps up, twenty times at most. */
    const steady = async (go) => { for (let i = 0; i < 20 && !await go(); i++) console.log('      the page stalled under the keys; again') }
    for (const [name, h, tilt] of [['high', 1500, 0.9], ['middle', 120, 0.6], ['street', 1.7, 0.2]]) {
      await part(`${name}, keys`)
      let a, b
      const from = async (keys, ms) => {
        await stand(-150, -900, h, tilt, Math.PI)
        a = await pose()
        const felt = await hold(keys, ms)
        b = await pose()
        return felt
      }
      await steady(() => from(['ArrowUp'], 700))
      const arrow = gap(a.at, b.at)
      const straight = Math.abs(b.az - a.az) < 1e-6
      await steady(() => from(['w'], 700))
      const w = gap(a.at, b.at)
      check(`${name}: the arrows and W move, by the height`, arrow > Math.max(1, h * 0.1) && w > Math.max(1, h * 0.1) && straight, `${arrow.toFixed(1)} m and ${w.toFixed(1)} m in 0.7 s`)
      await stand(-150, -900, h, tilt, Math.PI)
      const mid = await middle()
      const centre = await pick(mid)
      await steady(() => from(['Shift', 'ArrowRight'], 900))
      const px = Math.hypot(...(await project(centre.p)).map((v, i) => v - mid[i]))
      const right = Math.atan2(Math.sin(b.az - a.az), Math.cos(b.az - a.az))
      let c
      await steady(async () => { const felt = await hold(['Shift', 'ArrowDown'], 500); c = await pose(); return felt })
      check(`${name}: Shift + arrows turn and tilt around the middle`, right < -0.4 && c.polar < b.polar - 0.1 && (px < 4 || h < 5), `${right.toFixed(2)} rad, ${px.toFixed(1)} px, tilt ${b.polar.toFixed(2)} -> ${c.polar.toFixed(2)}`)
      await rests(`${name}, keys`)
    }
  }

  if (want('compass')) {
    await part('compass')
    const compass = page.getByTestId('map-compass')
    const [tilt, north] = [compass.locator('button').nth(0), compass.locator('button').nth(1)]
    // True north from the map itself: a step up in latitude, not the code's own answer.
    const bearing = () => page.evaluate(async () => {
      const geo = await window.__measure.geo()
      const g = geo.getAnchor().placement
      const [a, b] = [geo.sceneOfLatLon(g.lat, g.lon), geo.sceneOfLatLon(g.lat + 0.001, g.lon)]
      const d = window.__measure.camera().getWorldDirection(a.clone())
      const w = Math.atan2(d.x, -d.z) - Math.atan2(b.x - a.x, -(b.z - a.z))
      const shown = Number(/rotate\(([-\d.]+)/.exec(document.querySelector('[data-testid=map-compass] g').getAttribute('transform'))[1])
      return { real: (Math.atan2(Math.sin(w), Math.cos(w)) * 180) / Math.PI, shown }
    })
    /** A short move takes longer on a page that stalls: wait until the camera stands still. */
    const landed = async () => {
      await sleep(300)
      for (let i = 0, last = null; i < 40; i++) {
        const now = JSON.stringify(await pose())
        if (now === last) return
        last = now
        await sleep(250)
      }
    }
    const apart = (b) => Math.abs(((b.real + b.shown + 540) % 360) - 180)
    for (const az of [Math.PI, 0.7, -1.9]) {
      await stand(-150, -900, 300, 0.6, az)
      const b = await bearing()
      check('the needle shows real north', apart(b) < 0.2, `looking ${b.real.toFixed(1)} deg from north, needle at ${b.shown}`)
    }
    await page.screenshot({ path: `${OUT}/compass-wide.png` })
    const mid = await pick(at(0.5, 0.5))
    await north.click()
    await landed()
    let b = await bearing()
    const p = await pose()
    check('a click turns north up', Math.abs(b.real) < 0.1 && Math.abs(p.h - 300) < 40, `${b.real.toFixed(2)} deg, height ${p.h.toFixed(0)}, middle was ${gap(mid.p, p.at).toFixed(0)} m away`)
    await tilt.click(); await landed()
    const above = await pose()
    b = await bearing()
    await page.screenshot({ path: `${OUT}/compass-above.png` })
    check('seen from above, north still up', above.polar < 0.02 && Math.abs(b.shown) < 0.2, `polar ${above.polar.toFixed(3)}, needle ${b.shown}, button says ${await tilt.getAttribute('aria-label')}`)
    // By keyboard, and interrupted by a wheel.
    await tilt.focus(); await page.keyboard.press('Enter'); await landed()
    check('and back in 3D from the keyboard', Math.abs((await pose()).polar - 0.95) < 0.02, `focus kept: ${await tilt.evaluate((e) => e === document.activeElement)}`)
    await rests('compass')
    await stand(-150, -900, 300, 0.6, 0.2)
    await north.click(); await sleep(120)
    await page.mouse.move(...at(0.3, 0.5)); await page.mouse.wheel(0, 1); await sleep(900)
    check('a wheel interrupts the turn', Math.abs((await bearing()).real) > 5)
    await page.evaluate(() => window.__measure.controls().setLookAt(0, 200, 300, 0, 0, 0, false))
    await page.keyboard.press('g'); await sleep(500)
    check('it leaves while walking', await compass.count() === 0)
    await page.keyboard.press('g'); await sleep(500)
  }

  const low = await page.evaluate(() => window.__low)
  check('never under the ground', low > 1.55, `lowest ${low.toFixed(2)} m, at ${await page.evaluate(() => JSON.stringify(window.__lowAt))}`)
  // A phone-sized window with touch, opened that way: the compass under a finger.
  if (want('phone')) {
    await page.close()
    const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true, locale: 'es-ES' })
    await phone.addInitScript(() => localStorage.setItem('ifc-geo-consent:v1', '1'))
    await phone.goto(`${BASE}/?lang=es&model=${MODEL}&map=terrain,buildings&validate=0`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
    const north = phone.getByTestId('map-compass').locator('button').nth(1)
    await north.waitFor({ timeout: 150_000 })
    await sleep(12_000)
    await phone.screenshot({ path: `${OUT}/compass-phone.png` })
    const own = await north.evaluate((e) => { const r = e.getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2, w: r.width, top: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button') === e } })
    await phone.touchscreen.tap(own.x, own.y)
    await sleep(3000)
    const turn = await north.locator('g').getAttribute('transform')
    check('on a phone the compass is free and answers a tap', own.top && own.w >= 40 && Math.abs(Number(/rotate\(([-\d.]+)/.exec(turn)[1])) < 0.2, `${JSON.stringify(own)} ${turn}`)
    await phone.screenshot({ path: `${OUT}/compass-phone-north.png` })
  }
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
