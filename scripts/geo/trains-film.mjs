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
 * Or "path": a JSON file with one [cam, look] a frame, east, north and up from the
 * rails of the service "over" ("line|direction"), for a camera that rides along.
 * Or "chase": n, and `cam` and `look` are metres from the middle of the n-th train.
 * "switch": true asks nothing of the trains: it goes from simulated to real and
 * back and says what the CANVAS showed in every frame meanwhile (a page picture
 * can come out white from the capture tool alone).
 * A film's frames go to <out>/<tag>-<name>/0001.jpg. Frames that
 * are there are kept, so a film can be made in several goes. With --stay 90 the city stays
 * open that many seconds for more shots, read from <plan>.next as they appear.
 *
 * --live: answers of the real feed, as saved in <dir>/train-*.json, instead of the
 * simulator's, but for shots with "simulated": true. `at` is then the time of the
 * recording to look at, and the note on the map says it is one.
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
    const own = places.filter((p) => p.tags.name === name), e = own.find((p) => /東京都交通局|都営/.test(p.tags.operator ?? '')) ?? own[0]
    return e ? [{ 'owl:sameAs': `odpt.Station:Toei.${id}`, 'odpt:railway': `odpt.Railway:Toei.${id.split('.')[0]}`, 'dc:title': name, 'geo:lat': e.lat, 'geo:long': e.lon }] : []
  })
  await ctx.route(/api-public\.odpt\.org/, (route) => {
    const body = /odpt:Station/.test(decodeURIComponent(route.request().url())) ? JSON.stringify(stations)
      : answers.length ? readFileSync(join(String(args.live), answers[answers.length - 1]), 'utf8') : '[]'
    return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body })
  })
  await ctx.addInitScript((d) => { try { localStorage.setItem('ifc-geo-detail:v1', d); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0') } catch {} }, String(args.detail ?? 'detailed'))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  if (args.verbose) page.on('console', (m) => { if (m.type() === 'error' || m.text().startsWith('trains ')) console.log('console:', m.text().slice(0, 300)) })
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
  const stampOf = (f) => Date.parse(f.replace(/^train-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.json$/, '$1-$2-$3T$4:$5:$6Z'))
  const film0 = Date.parse(plan.at), told = answers.map((f) => ({ t: stampOf(f), f })).filter((a) => a.t > film0 - 1_500_000 && a.t < film0 + 900_000)
    .map((a) => ({ t: a.t, body: JSON.parse(readFileSync(join(String(args.live), a.f), 'utf8')) }))
  await page.evaluate(async ({ at, ground, told }) => {
    const [{ simulateTrainAnswer }, { trainRecords, trainSource }, { parseReadings }] = await Promise.all(
      ['/src/lib/trains/train-sim.ts', '/src/lib/trains/train-feed.ts', '/src/lib/twin/devices.ts'].map((m) => import(m)))
    const src = trainSource('simulated', 'x'), geo = globalThis.__geoSystem
    const mid = geo.sceneOfLatLon(ground.lat, ground.lon)
    let asked = -1, layer = null
    const { nearestOnTrack, trackAt } = await import('/src/lib/trains/rail-tracks.ts')
    globalThis.__near = (t, x, y) => trackAt(t, nearestOnTrack(t, x, y).s).z
    const at30 = (t) => { layer.report(trainRecords(parseReadings(simulateTrainAnswer(layer.services(), t), src, t)), t) }
    const real = { ...trainSource('live', 'x') }
    globalThis.__film = async (t, cam, look, live, over, chase) => {
      if (layer !== globalThis.__geoTrains) { layer = globalThis.__geoTrains; asked = -1 }
      const now = at + t * 1000, slot = Math.floor(now / 30_000)
      if (!live) {
        layer.setClock(now)
        // Eight answers of run-up, or a train is first seen half way.
        if (asked < 0 || slot < asked || slot > asked + 1) { layer.setStations(null); for (let k = slot - 8; k < slot; k++) at30(k * 30_000) }
        if (slot !== asked) { at30(slot * 30_000); asked = slot }
      } else {
        layer.setClock(now)
        const upTo = told.filter((a) => a.t <= now).length
        if (asked < 0 || upTo < asked) { layer.report([], now); asked = 0 }
        for (; asked < upTo; asked++) layer.report(trainRecords(parseReadings(told[asked].body, real, told[asked].t)), told[asked].t)
      }
      const p = ([e, n, u]) => ({ x: mid.x + e, y: mid.y + u, z: mid.z - n })
      if (chase !== undefined) {
        const frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); f() })
        await frames(3)
        // Where the fronts are, and which way they look: the lamps' own instances.
        const front = layer.group.getObjectByName('moving-trains-beam'), M = front.matrixWorld.clone(), at = []
        for (let i = 0; i < front.count; i++) { front.getMatrixAt(i, M); M.premultiply(front.matrixWorld); const e = M.elements, l = Math.hypot(e[0], e[1], e[2]); at.push([e[12] - (e[0] / l) * 75, e[13], e[14] - (e[2] / l) * 75]) }
        console.log('trains', JSON.stringify(at.map((v) => [v[0] - mid.x, mid.z - v[2], v[1] - mid.y].map(Math.round))))
        const o = at[Math.min(chase, at.length - 1)], off = ([e, n, u]) => ({ x: o[0] + e, y: o[1] + u, z: o[2] - n })
        globalThis.__ifcViewer.setCameraLookAt(off(cam), off(look), false)
      } else if (over) {
        const s = layer.services().find((x) => `${x.line}|${x.direction.replace(/^.*:/, '')}` === over), g = layer.group
        const onRails = ([x, y, h]) => { const q = globalThis.__near(s.track, x, y), w = g.localToWorld(g.position.clone().set(x, y, q + h)); return { x: w.x, y: w.y, z: w.z } }
        g.updateWorldMatrix(true, false)
        globalThis.__ifcViewer.setCameraLookAt(onRails(cam), onRails(look), false)
      } else globalThis.__ifcViewer.setCameraLookAt(p(cam), p(look), false)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      return layer.status()
    }
  }, { at: film0, ground: box, told })
  if (args.report) console.log(JSON.stringify(await page.evaluate(() => globalThis.__geoTrains.services().map((s) => [s.line, s.direction, s.colour, Math.round(s.track.length), s.cars, s.stops.map((x) => Math.round(x.u))]))))
  const mix = (a, b, k) => a.map((v, i) => v + ((b ?? a)[i] - v) * k), ease = (k) => k * k * (3 - 2 * k)
  // Every frame the canvas draws while the source changes: its mean and how much is in it.
  const watch = async (s) => {
    const seen = page.evaluate((ms) => new Promise((done) => {
      const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
      const k = document.createElement('canvas'); k.width = 48; k.height = 27
      const x = k.getContext('2d', { willReadFrequently: true }), out = [], t0 = performance.now(), calls = globalThis.__ifcViewer
      const tick = () => {
        x.clearRect(0, 0, 48, 27); x.drawImage(c, 0, 0, 48, 27)
        const d = x.getImageData(0, 0, 48, 27).data; let m = 0, a = 0, v = 0
        for (let i = 0; i < d.length; i += 4) { m += (d[i] + d[i + 1] + d[i + 2]) / 3; a += d[i + 3] }
        m /= 1296; a /= 1296
        for (let i = 0; i < d.length; i += 4) v += Math.abs((d[i] + d[i + 1] + d[i + 2]) / 3 - m)
        out.push([Math.round(performance.now() - t0), Math.round(m), Math.round(a), Math.round(v / 1296)])
        if (performance.now() - t0 < ms) requestAnimationFrame(tick); else done(out)
      }
      requestAnimationFrame(tick)
    }), s.ms ?? 16_000)
    await sleep(1000); await run('live'); await sleep(1500); await run('simulated')
    const all = await seen, drawn = all.filter((f) => f[2] > 0), light = drawn.filter((f) => f[1] > 235 && f[3] < 6)
    console.log('switch frames', all.length, 'read', drawn.length, 'white', light.length, 'mean', Math.min(...drawn.map((f) => f[1])), Math.max(...drawn.map((f) => f[1])), 'least detail', Math.min(...drawn.map((f) => f[3])), JSON.stringify(light.slice(0, 5)))
  }
  const film = async (s) => {
    if (s.switch) return watch(s)
    const path = s.path ? JSON.parse(readFileSync(String(s.path), 'utf8')) : null
    await run(args.live && !s.simulated ? 'live' : 'simulated')
    const n = path && s.s !== 0 ? path.length : s.s ? Math.round(s.s * FPS) : 1, dir = join(OUT, `${TAG}-${s.name}`)
    const many = n > 1
    if (many) mkdirSync(dir, { recursive: true })
    const put = (i) => { const f = path?.[s.s === 0 ? s.frame ?? 0 : i]; if (f) return page.evaluate(([t, c, l, live, over]) => globalThis.__film(t, c, l, live, over), [s.t + (s.s === 0 ? s.frame ?? 0 : i) / FPS, f[0], f[1], mode === 'live', s.over]); const k = n > 1 ? ease(i / (n - 1)) : 0; return page.evaluate(([t, c, l, live, chase]) => globalThis.__film(t, c, l, live, undefined, chase ?? undefined), [s.t + i / FPS, mix(s.cam[0], s.cam[1], k), mix(s.look[0], s.look[1], k), mode === 'live', s.chase ?? null]) }
    // The map sharpens for the view: both ends of the move are seen before it starts.
    await put(n - 1); await sleep(800); await stable(page, 12_000); await put(0); await sleep(800); await stable(page, 12_000)
    const t0 = Date.now()
    for (let i = s.first ?? 0; i < n; i += s.step ?? 1) {
      if (many && !s.again && existsSync(join(dir, `${String(i + 1).padStart(4, '0')}.jpg`))) continue
      const st = await put(i)
      const file = many ? join(dir, `${String(i + 1).padStart(4, '0')}.jpg`) : `${dir}.jpg`
      // The capture tool now and then hands over a white page: not a picture of this map.
      for (let k = 0; k < 6; k++) { if ((await page.screenshot({ path: file, type: 'jpeg', quality: 93 })).length > (W * H) / 25) break; await sleep(150); await put(i) }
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
