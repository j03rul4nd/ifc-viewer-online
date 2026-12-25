#!/usr/bin/env node
/**
 * Pictures and films of the moving trains, with SAVED OpenStreetMap data and at
 * a fixed time step: the trains have a clock of their own here, so a slow
 * machine draws the same film as a fast one.
 *
 *   node scripts/geo/trains-film.mjs --url http://localhost:3397 --osm <dir> --out <dir> --tag trenes
 *     [--live <dir>] --plan plan.json [--fps 30] [--look daylight] [--subsurface xray] [--report]
 *
 * plan.json: { "box": "tokyosta", "at": "2026-12-25T03:00:00Z", "shots": [
 *   { "name": "a", "t": 0, "s": 0, "cam": [[e,n,u], [e,n,u]], "look": [[e,n,u], [e,n,u]] } ] }
 * `t` seconds after `at`; `s` seconds of film (0: one picture); `cam` and `look`
 * metres east and north of the box's middle and up from its ground, from and to.
 * A film's frames go to <out>/<tag>-<name>/0001.jpg. Frames that
 * are there are kept, so a film can be made in several goes. With --stay 90 the city stays
 * open that many seconds for more shots, read from <plan>.next as they appear.
 *
 * --live: answers of the real feed, as saved in <dir>/train-*.json, instead of the
 * simulator's, but for shots with "simulated": true. They are shown as the app shows them, by its own clock.
 *
 * The answers are the simulator's (lib/trains/train-sim), read every 30 s of
 * film like a feed, and the note that says so stays in the picture.
 */
import { mkdirSync, readFileSync, readdirSync, existsSync, unlinkSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
const BASE = String(args.url ?? 'http://localhost:3397').replace(/\/$/, ''), OUT = String(args.out ?? '.'), TAG = String(args.tag ?? 'trains')
const plan = JSON.parse(readFileSync(String(args.plan), 'utf8')), FPS = Number(args.fps ?? 30)
const { boxes } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'city-sites.json'), 'utf8'))
const box = boxes[plan.box], saved = join(String(args.osm ?? '.'), `${plan.box}.json`)
if (!box || !existsSync(saved)) throw new Error(`no saved box ${plan.box}`)
const W = Number(args.width ?? 1280), H = Number(args.height ?? 720)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Built and unchanged for 1.5 s: on a busy machine the last layer lands long after the status says so. */
async function stable(page, ms = 60_000) {
  const t0 = Date.now(); let last = '', since = Date.now()
  while (Date.now() - t0 < ms) {
    const now = await page.evaluate(async () => {
      const g = globalThis.__geoSystem
      await g.settled?.()
      let n = 0, v = 0
      g.getContextRoot()?.traverse((o) => { if (o.geometry?.attributes?.position && o.visible && !o.name.startsWith('moving')) { n++; v += o.geometry.attributes.position.count } })
      return `${n}/${v}/${(g.getCityStats?.()?.inFlight ?? 0) + (globalThis.__geoStore.getState().sceneReport?.phase === 'building' ? 1 : 0)}`
    })
    if (now !== last) { last = now; since = Date.now() }
    if (Date.now() - since > 1500 && now.endsWith('/0')) return
    await sleep(300)
  }
  console.log('not stable', last)
}
const browser = await chromium.launch({
  headless: true, channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${args.angle ?? 'vulkan'}`, '--enable-features=Vulkan', `--window-size=${W},${H}`],
})
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light', locale: String(args.lang ?? 'en') })
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, async (route) => {
    const q = decodeURIComponent(route.request().postData() ?? route.request().url()).replace(/\+/g, ' ')
    const m = q.match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/), headers = { 'access-control-allow-origin': '*' }
    const here = m && Math.abs((+m[1] + +m[3]) / 2 - box.lat) < 0.0004 && Math.abs((+m[2] + +m[4]) / 2 - box.lon) < 0.0006
    await route.fulfill(here ? { status: 200, contentType: 'application/json', headers, body: readFileSync(saved, 'utf8') } : { status: 429, headers, body: '' })
  })
  // No train service is asked for anything from here.
  const answers = args.live ? readdirSync(String(args.live)).filter((f) => /^train-.*\.json$/.test(f)).sort() : []
  // The stations a saved answer speaks of, placed from the saved map: name in the answer → name in OSM.
  const NAMES = { 'Oedo.Tochomae': '都庁前', 'Oedo.ShinjukuNishiguchi': '新宿西口', 'Oedo.Shinjuku': '新宿', 'Oedo.NishiShinjukuGochome': '西新宿五丁目', 'Oedo.HigashiShinjuku': '東新宿', 'Oedo.Yoyogi': '代々木', 'Shinjuku.Shinjuku': '新宿', 'Shinjuku.ShinjukuSanchome': '新宿三丁目' }
  const places = JSON.parse(readFileSync(saved, 'utf8')).elements.filter((e) => e.type === 'node' && e.tags?.railway === 'station')
  const stations = Object.entries(NAMES).flatMap(([id, name]) => {
    const line = id.startsWith('Oedo') ? /大江戸/ : /新宿線/, e = places.find((p) => p.tags.name === name && line.test(p.tags.line ?? p.tags.operator ?? '')) ?? places.find((p) => p.tags.name === name)
    return e ? [{ 'owl:sameAs': `odpt.Station:Toei.${id}`, 'odpt:railway': `odpt.Railway:Toei.${id.split('.')[0]}`, 'dc:title': name, 'geo:lat': e.lat, 'geo:long': e.lon }] : []
  })
  let given = 0
  await ctx.route(/api-public\.odpt\.org/, (route) => {
    const body = /odpt:Station/.test(decodeURIComponent(route.request().url())) ? JSON.stringify(stations)
      : answers.length ? readFileSync(join(String(args.live), answers[Math.min(given++, answers.length - 1)]), 'utf8') : '[]'
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body })
  })
  await ctx.addInitScript((d) => { try { localStorage.setItem('ifc-geo-detail:v1', d); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0') } catch {} }, String(args.detail ?? 'detailed'))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  if (args.verbose) page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)) })
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style')
    st.textContent = 'body.shots *:not(canvas):not(:has(canvas)){visibility:hidden!important} body.shots :is([data-trains],[data-testid="geo-attribution"]), body.shots :is([data-trains],[data-testid="geo-attribution"]) *{visibility:visible!important}'
    document.head.append(st)
  }))
  await page.goto(`${BASE}/?model=/models/barcelona-catalunya/fonts-bessones.ifc&map=terrain,buildings&validate=0&ui=client`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 120_000 })
  await page.waitForFunction(() => !!globalThis.__geoRelocate && !!globalThis.__geoSystem && !!globalThis.__geoStore.getState().placement, null, { timeout: 90_000 })
  await page.evaluate(async ({ box, look }) => {
    document.body.classList.add('shots')
    for (const id of Object.keys(globalThis.__geoStore.getState().georefByModel)) globalThis.__ifcViewer.setModelVisible(id, false)
    globalThis.__geoSystem.setContextSuppression({ enabled: false })
    if (look) await globalThis.__geoLook(look)
    await globalThis.__geoRelocate(box.lat, box.lon)
    globalThis.__geoSystem.setContextSuppression({ enabled: false })
  }, { box, look: args.look ? String(args.look) : null })
  await page.waitForFunction(() => { const s = globalThis.__geoStore.getState(); return s.buildingsStatus === 'ready' && s.terrainStatus === 'ready' }, null, { timeout: 200_000, polling: 500 })
  if (args.subsurface) await page.evaluate((m) => globalThis.__geoSystem.setSubsurfaceMode(m), String(args.subsurface))
  let mode = ''
  const run = async (next) => {
    if (next === mode) return
    mode = next
    await page.evaluate(async (mode) => {
      const twin = (await import('/src/stores/twinDeviceStore.ts')).useTwinDeviceStore.getState(), { trainSource } = await import('/src/lib/trains/train-feed.ts')
      globalThis.__geoTrains = undefined
      twin.removeSource('map-trains')
      await new Promise((r) => setTimeout(r, 500))
      twin.upsertSource(trainSource(mode, mode === 'live' ? 'Toei trains (ODPT)' : 'Trains (simulated)'))
    }, mode)
    await page.waitForFunction(() => globalThis.__geoTrains?.services().length > 0, null, { timeout: 60_000, polling: 300 })
    if (mode === 'live') await sleep(4000)
  }
  await run(args.live && !plan.shots[0].simulated ? 'live' : 'simulated')
  await stable(page)
  // Film time from here on.
  await page.evaluate(async ({ at, ground }) => {
    const [{ simulateTrainAnswer }, { trainRecords, trainSource }, { parseReadings }] = await Promise.all(
      ['/src/lib/trains/train-sim.ts', '/src/lib/trains/train-feed.ts', '/src/lib/twin/devices.ts'].map((m) => import(m)))
    const src = trainSource('simulated', 'x'), geo = globalThis.__geoSystem
    const mid = geo.sceneOfLatLon(ground.lat, ground.lon)
    let asked = -1, layer = null
    const at30 = (t) => { layer.report(trainRecords(parseReadings(simulateTrainAnswer(layer.services(), t), src, t)), t) }
    globalThis.__film = async (t, cam, look, live) => {
      if (layer !== globalThis.__geoTrains) { layer = globalThis.__geoTrains; asked = -1 }
      const now = at + t * 1000, slot = Math.floor(now / 30_000)
      if (!live) {
        layer.setClock(now)
        // Eight answers of run-up, or a train is first seen half way.
        if (asked < 0 || slot < asked || slot > asked + 1) { layer.setStations(null); for (let k = slot - 8; k < slot; k++) at30(k * 30_000) }
        if (slot !== asked) { at30(slot * 30_000); asked = slot }
      }
      const p = ([e, n, u]) => ({ x: mid.x + e, y: mid.y + u, z: mid.z - n })
      globalThis.__ifcViewer.setCameraLookAt(p(cam), p(look), false)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      return layer.status()
    }
  }, { at: Date.parse(plan.at), ground: box })
  if (args.report) console.log(JSON.stringify(await page.evaluate(() => globalThis.__geoTrains.services().map((s) => [s.line, s.direction, s.colour, Math.round(s.track.length), s.cars, s.stops.map((x) => Math.round(x.u))]))))
  const mix = (a, b, k) => a.map((v, i) => v + ((b ?? a)[i] - v) * k), ease = (k) => k * k * (3 - 2 * k)
  const film = async (s) => {
    await run(args.live && !s.simulated ? 'live' : 'simulated')
    const n = s.s ? Math.round(s.s * FPS) : 1, dir = join(OUT, `${TAG}-${s.name}`)
    if (s.s) mkdirSync(dir, { recursive: true })
    const put = (i) => { const k = n > 1 ? ease(i / (n - 1)) : 0; return page.evaluate(([t, c, l, live]) => globalThis.__film(t, c, l, live), [s.t + i / FPS, mix(s.cam[0], s.cam[1], k), mix(s.look[0], s.look[1], k), mode === 'live']) }
    // The map sharpens for the view: both ends of the move are seen before it starts.
    await put(n - 1); await sleep(800); await stable(page, 12_000); await put(0); await sleep(800); await stable(page, 12_000)
    const t0 = Date.now()
    for (let i = s.first ?? 0; i < n; i++) {
      if (s.s && !s.again && existsSync(join(dir, `${String(i + 1).padStart(4, '0')}.jpg`))) continue
      const st = await put(i)
      await page.screenshot({ path: s.s ? join(dir, `${String(i + 1).padStart(4, '0')}.jpg`) : `${dir}.jpg`, type: 'jpeg', quality: 92 })
      if (i === 0 || i === n - 1) console.log(s.name, i, JSON.stringify(st), Date.now() - t0, 'ms')
    }
  }
  for (const s of plan.shots) await film(s)
  for (let left = Number(args.stay ?? 0); left > 0; left--) {
    const more = `${args.plan}.next`
    if (!existsSync(more)) { await sleep(1000); continue }
    const { shots } = JSON.parse(readFileSync(more, 'utf8'))
    unlinkSync(more)
    for (const s of shots) await film(s)
    console.log('next done')
    left = Number(args.stay)
  }
} finally { await browser.close() }
