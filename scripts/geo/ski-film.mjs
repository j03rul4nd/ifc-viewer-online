#!/usr/bin/env node
/**
 * Pictures and films of a scene file with a ski area, opened as a visitor opens it, with
 * SAVED OpenStreetMap data and at a fixed time step: the page's clock (Date, performance,
 * animation frames) is held and moved on by hand, so a slow machine draws the same film
 * as a fast one, and the simulated day is at the hour the plan says.
 *
 *   node scripts/geo/ski-film.mjs --url http://localhost:3397 --scene /scenes/el-tarter-gondola.scene.json
 *     --osm <dir> --out <dir> --tag esqui --plan plan.json [--fps 30] [--width 1920 --height 1080]
 *
 * plan.json: { "box": "tarter", "at": { "lat": .., "lon": .. }, "shots": [
 *   { "name": "a", "minute": 690, "s": 0, "solar": "2026-02-14T11:30", "look": "daylight",
 *     "cam": [[e,n,u],[e,n,u]], "to": [[e,n,u],[e,n,u]], "js": "return 1" } ] }
 * `minute` of the simulated day; `s` seconds of film (0: one picture); `cam` and `to`
 * metres east and north of `at` and up from its ground: one pose, or several to go
 * through (`keys`: when, 0..1; "smooth": true goes through them without stopping). "over": true
 * measures `u` from the ground under each pose instead. "own": true keeps the
 * camera of the scene file. A film's frames go to <out>/<tag>-<name>/0001.jpg.
 */
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
const BASE = String(args.url ?? 'http://localhost:3397').replace(/\/$/, ''), OUT = String(args.out ?? '.'), TAG = String(args.tag ?? 'esqui')
const plan = JSON.parse(readFileSync(String(args.plan), 'utf8')), FPS = Number(args.fps ?? 30)
const W = Number(args.width ?? 1920), H = Number(args.height ?? 1080)
const saved = readFileSync(join(String(args.osm ?? '.'), `${plan.box}.json`), 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const DAY_S = 24, minuteMs = (m) => ((m - 480) / 570) * DAY_S * 1000

const browser = await chromium.launch({
  headless: true, channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${args.angle ?? 'vulkan'}`, '--enable-features=Vulkan', `--window-size=${W},${H}`],
})
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light', locale: String(args.lang ?? 'en') })
  let asked = 0
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, (route) => { asked++; return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: saved }) })
  await ctx.addInitScript((d) => {
    try { localStorage.setItem('ifc-geo-detail:v1', d); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0') } catch {}
    // The clock: real until it is held, then where it is put.
    const date = Date.now.bind(Date), perf = performance.now.bind(performance), raf = requestAnimationFrame.bind(window)
    const line = Object.getOwnPropertyDescriptor(AnimationTimeline.prototype, 'currentTime')
    let held = null
    Date.now = () => (held ? held.date + held.ms : date())
    performance.now = () => (held ? held.perf + held.ms : perf())
    Object.defineProperty(AnimationTimeline.prototype, 'currentTime', { configurable: true, get() { return held ? held.perf + held.ms : line.get.call(this) } })
    window.requestAnimationFrame = (f) => raf((t) => f(held ? held.perf + held.ms : t))
    globalThis.__clock = { hold(d) { held = { date: d, perf: held ? held.perf + held.ms : perf(), ms: 0 } }, at(ms) { held.ms = ms }, free() { held = null } }
  }, String(args.detail ?? 'detailed'))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  if (args.verbose) page.on('console', (m) => { if ((m.type() === 'error' || m.type() === 'warning') && !m.text().includes('[i18n]')) console.log('console:', m.text().slice(0, 400)) })
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style')
    st.textContent = 'body.shots *:not(canvas):not(:has(canvas)){visibility:hidden!important} body.shots :is([data-ski-states],[data-testid="geo-attribution"]), body.shots :is([data-ski-states],[data-testid="geo-attribution"]) *{visibility:visible!important}'
    document.head.append(st)
  }))
  const t0 = Date.now()
  await page.goto(`${BASE}/?scene=${encodeURIComponent(String(args.scene))}${args.query ? `&${args.query}` : ''}&ui=client`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  // A visitor is asked once before the map talks to its services.
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 120_000 }).catch(() => console.log('no question about the map'))
  await page.waitForFunction(() => { const s = globalThis.__geoStore?.getState(); return s && s.buildingsStatus === 'ready' && s.terrainStatus === 'ready' }, null, { timeout: 200_000, polling: 500 })
  const stable = async (ms = 60_000) => {
    const from = Date.now(); let last = '', since = Date.now()
    while (Date.now() - from < ms) {
      const now = await page.evaluate(async () => {
        const g = globalThis.__geoSystem; await g.settled?.()
        let n = 0, v = 0
        g.getContextRoot()?.traverse((o) => { if (o.geometry?.attributes?.position && o.visible) { n++; v += o.geometry.attributes.position.count } })
        return `${n}/${v}/${(g.getCityStats?.()?.inFlight ?? 0) + (globalThis.__geoStore.getState().sceneReport?.phase === 'building' ? 1 : 0)}`
      })
      if (now !== last) { last = now; since = Date.now() }
      if (Date.now() - since > 1500 && now.endsWith('/0')) return
      await sleep(300)
    }
    console.log('not stable', last)
  }
  await stable()
  console.log('open after', Math.round((Date.now() - t0) / 1000), 's, map asked', asked, 'times', JSON.stringify(await page.evaluate(() => globalThis.__geoSystem.getSkiStats?.())))
  // The bare view of a client link has a look of its own over the model: the scene's colours are wanted.
  await page.evaluate(async () => { const v = globalThis.__ifcViewer; await v.setPhotoLook(false); v.setGridVisible(false) })
  const view = await page.evaluate(() => { const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0].getBoundingClientRect(); return [c.x, c.y, c.width, c.height] })
  console.log('canvas', JSON.stringify(view))
  if (args.probe) console.log('probe', JSON.stringify(await page.evaluate(readFileSync(String(args.probe), 'utf8').replace(/^/, '(async()=>{').replace(/$/, '})()'))))
  if (!args.ui) await page.evaluate(() => document.body.classList.add('shots'))

  await page.evaluate((at) => {
    globalThis.__look = (cam, to) => {
      if (!cam) return
      // The scene lies along the model's axes: east and north are asked of the map.
      const on = (la, lo) => globalThis.__geoSystem.sceneOfLatLon(la, lo), mid = on(at.lat, at.lon), k = 110574, c = 111320 * Math.cos((at.lat * Math.PI) / 180)
      const E = on(at.lat, at.lon + 100 / c), N = on(at.lat + 100 / k, at.lon)
      const p = ([e, n, u]) => ({ x: mid.x + ((E.x - mid.x) * e + (N.x - mid.x) * n) / 100, y: mid.y + u, z: mid.z + ((E.z - mid.z) * e + (N.z - mid.z) * n) / 100 })
      globalThis.__ifcViewer.setCameraLookAt(p(cam), p(to), false)
    }
    globalThis.__put = async (ms, cam, to) => {
      globalThis.__clock.at(ms)
      globalThis.__look(cam, to)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
    }
  }, plan.at)
  const ease = (k) => k * k * (3 - 2 * k)
  /** Along the poses, `k` 0..1: a curve through all of them, at the times `keys` gives (0..1; else evenly). */
  const mix = (list, k, keys, smooth) => {
    if (list.length === 1) return list[0]
    const at = keys ?? list.map((_, i) => i / (list.length - 1))
    let i = 0
    // One breath from start to end, without a stop at the poses in between.
    if (smooth) k = k * 0.55 + ease(k) * 0.45
    while (i < list.length - 2 && k > at[i + 1]) i++
    if (smooth) {
      // Cubic Hermite over uneven times; the slope at a pose is that of its neighbours.
      const h = at[i + 1] - at[i], t = (k - at[i]) / h, slope = (q, j) => {
        const a = Math.max(0, q - 1), b = Math.min(list.length - 1, q + 1)
        return (list[b][j] - list[a][j]) / (at[b] - at[a])
      }
      return list[i].map((v, j) => (2 * t ** 3 - 3 * t ** 2 + 1) * v + (t ** 3 - 2 * t ** 2 + t) * h * slope(i, j) + (3 * t ** 2 - 2 * t ** 3) * list[i + 1][j] + (t ** 3 - t ** 2) * h * slope(i + 1, j))
    }
    const u = ease(Math.min(1, Math.max(0, (k - at[i]) / (at[i + 1] - at[i]))))
    return list[i].map((v, j) => v + (list[i + 1][j] - v) * u)
  }
  let day = 1_800_000_000_000 - (1_800_000_000_000 % (DAY_S * 1000))
  for (const s of plan.shots) {
    if (args.only && !String(args.only).split(',').includes(s.name)) continue
    if (s.look) await page.evaluate((l) => globalThis.__geoLook(l), s.look)
    if (s.solar) await page.evaluate(async (d) => { const { solar } = { solar: await globalThis.__ifcViewer.getSolar() }; solar.setDate?.(new Date(d)) }, s.solar).catch((e) => console.log('solar', e.message.slice(0, 200)))
    if (s.js) console.log(s.name, JSON.stringify(await page.evaluate(`(async()=>{${s.js}})()`)))
    // Heights over the ground under each pose, read once: a camera does not ride over bumps.
    if (s.over) for (const list of [s.cam, s.to]) {
      const ys = await page.evaluate(([list, at]) => {
        const g = globalThis.__geoSystem, up = (la, lo) => { const p = g.sceneOfLatLon(la, lo); return g.groundHeightAt(p.x, p.z) ?? 0 }, c = 111320 * Math.cos((at.lat * Math.PI) / 180)
        return list.map(([e, n]) => up(at.lat + n / 110574, at.lon + e / c) - g.sceneOfLatLon(at.lat, at.lon).y)
      }, [list, plan.at])
      list.forEach((p, i) => { p[2] += ys[i] })
      console.log(s.name, 'poses', JSON.stringify(list.map((p) => p.map((v) => Math.round(v)))))
    }
    const n = s.s ? Math.round(s.s * FPS) : 1, dir = join(OUT, `${TAG}-${s.name}`)
    if (n > 1) mkdirSync(dir, { recursive: true })
    day += DAY_S * 1000 * 2
    const start = day + minuteMs(s.minute ?? 690), LEAD = 3200
    const cams = (k) => (s.own ? [null, null] : [mix(s.cam, k, s.keys, s.smooth), mix(s.to, k, s.keys, s.smooth)])
    // `ms` from the first frame; the clock is held LEAD before it.
    const put = (ms, k) => page.evaluate(([t, c, l]) => globalThis.__put(t, c, l), [ms + LEAD, ...cams(k)])
    // The map sharpens for the view with the clock running, both ends of a move first.
    await page.evaluate(() => globalThis.__clock.free())
    for (const k of n > 1 ? [1, 0] : [0]) { await page.evaluate(([c, l]) => globalThis.__look(c, l), cams(k)); await sleep(700); await stable(15_000) }
    await page.evaluate((d) => globalThis.__clock.hold(d), start - LEAD)
    // The states of that hour, and the lifts up to speed or at a stand by the first frame.
    await put(-LEAD, 0); await sleep(700)
    for (let t = -LEAD; t < 0; t += 40) await page.evaluate((t) => new Promise((r) => { globalThis.__clock.at(t); requestAnimationFrame(r) }), t + LEAD)
    await put(0, 0); await sleep(600)
    const from = Date.now()
    for (let i = 0; i < n; i++) {
      const file = n > 1 ? join(dir, `${String(i + 1).padStart(4, '0')}.jpg`) : `${dir}.jpg`
      if (n > 1 && existsSync(file) && !args.again) { await put((i * 1000) / FPS, i / (n - 1)); continue }
      await put((i * 1000) / FPS, n > 1 ? i / (n - 1) : 0)
      // The states are read four times a second of real time: a film waits for a change that is due.
      if (n > 1 && i % 6 === 0) { await sleep(270); await put((i * 1000) / FPS, i / (n - 1)) }
      for (let k = 0; k < 6; k++) { if ((await page.screenshot({ path: file, type: 'jpeg', quality: 93 })).length > (W * H) / 30) break; await sleep(150) }
      if (i === 0 || i === n - 1) console.log(file, Date.now() - from, 'ms')
    }
  }
} finally { await browser.close() }
