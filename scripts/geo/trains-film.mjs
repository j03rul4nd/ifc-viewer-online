#!/usr/bin/env node
/**
 * Pictures and films of the moving trains, with SAVED OpenStreetMap data and at
 * a fixed time step: the trains have a clock of their own here, so a slow
 * machine draws the same film as a fast one.
 *
 *   node scripts/geo/trains-film.mjs --url http://localhost:3397 --osm <dir> --out <dir> --tag trenes
 *     --plan plan.json [--fps 30] [--look daylight] [--subsurface xray] [--report]
 *
 * plan.json: { "box": "tokyosta", "at": "2026-12-25T03:00:00Z", "shots": [
 *   { "name": "a", "t": 0, "s": 0, "cam": [[e,n,u], [e,n,u]], "look": [[e,n,u], [e,n,u]] } ] }
 * `t` seconds after `at`; `s` seconds of film (0: one picture); `cam` and `look`
 * metres east and north of the box's middle and up from its ground, from and to.
 * A film's frames go to <out>/<tag>-<name>/0001.jpg.
 *
 * The answers are the simulator's (lib/trains/train-sim), read every 30 s of
 * film like a feed, and the note that says so stays in the picture.
 */
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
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
  await ctx.route(/api-public\.odpt\.org/, (route) => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }))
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
  await page.evaluate(async () => {
    const { useTwinDeviceStore } = await import('/src/stores/twinDeviceStore.ts'), { trainSource } = await import('/src/lib/trains/train-feed.ts')
    useTwinDeviceStore.getState().upsertSource(trainSource('simulated', 'Trains (simulated)'))
  })
  await page.waitForFunction(() => globalThis.__geoTrains?.services().length > 0, null, { timeout: 60_000, polling: 300 })
  await sleep(3000)
  // Film time from here on.
  await page.evaluate(async ({ at, fps, ground }) => {
    const [{ simulateTrainAnswer }, { trainRecords, trainSource }, { parseReadings }] = await Promise.all(
      ['/src/lib/trains/train-sim.ts', '/src/lib/trains/train-feed.ts', '/src/lib/twin/devices.ts'].map((m) => import(m)))
    const layer = globalThis.__geoTrains, src = trainSource('simulated', 'x'), geo = globalThis.__geoSystem
    const mid = geo.sceneOfLatLon(ground.lat, ground.lon)
    let asked = -1
    const at30 = (t) => { layer.report(trainRecords(parseReadings(simulateTrainAnswer(layer.services(), t), src, t)), t) }
    globalThis.__film = async (t, cam, look) => {
      const now = at + t * 1000, slot = Math.floor(now / 30_000)
      layer.setClock(now)
      // Six answers of run-up, or a train is first seen half way.
      if (asked < 0 || slot < asked || slot > asked + 1) for (let k = slot - 8; k < slot; k++) at30(k * 30_000)
      if (slot !== asked) { at30(slot * 30_000); asked = slot }
      const p = ([e, n, u]) => ({ x: mid.x + e, y: mid.y + u, z: mid.z - n })
      globalThis.__ifcViewer.setCameraLookAt(p(cam), p(look), false)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      return layer.status()
    }
  }, { at: Date.parse(plan.at), fps: FPS, ground: box })
  if (args.report) console.log(JSON.stringify(await page.evaluate(() => globalThis.__geoTrains.services().map((s) => [s.line, s.direction, s.colour, Math.round(s.track.length), s.cars, s.stops.map((x) => Math.round(x.u))]))))
  const mix = (a, b, k) => a.map((v, i) => v + ((b ?? a)[i] - v) * k), ease = (k) => k * k * (3 - 2 * k)
  for (const s of plan.shots) {
    const n = s.s ? Math.round(s.s * FPS) : 1, dir = join(OUT, `${TAG}-${s.name}`)
    if (s.s) mkdirSync(dir, { recursive: true })
    const put = (i) => { const k = n > 1 ? ease(i / (n - 1)) : 0; return page.evaluate(([t, c, l]) => globalThis.__film(t, c, l), [s.t + i / FPS, mix(s.cam[0], s.cam[1], k), mix(s.look[0], s.look[1], k)]) }
    // The map sharpens for the view: both ends of the move are seen before it starts.
    await put(n - 1); await sleep(s.settle ?? 2500); await put(0); await sleep(s.settle ?? 2500)
    const t0 = Date.now()
    for (let i = 0; i < n; i++) {
      const st = await put(i)
      await page.screenshot({ path: s.s ? join(dir, `${String(i + 1).padStart(4, '0')}.jpg`) : `${dir}.jpg`, type: 'jpeg', quality: 92 })
      if (i === 0 || i === n - 1) console.log(s.name, i, JSON.stringify(st), Date.now() - t0, 'ms')
    }
  }
} finally { await browser.close() }
