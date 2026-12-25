#!/usr/bin/env node
/**
 * Pictures and films of the view under the street, with SAVED OpenStreetMap data
 * and simulated trains, at a fixed time step: trains and camera moves run on one
 * clock of their own, so a slow machine draws the same film as a fast one.
 *
 *   node scripts/geo/under-shots.mjs --url http://localhost:3397 --osm <dir> --out <dir> --tag bajo --plan plan.json
 *     [--fps 30] [--width 1280 --height 720] [--ui] [--lang es] [--phone] [--stay 90] [--scene /scenes/x.scene.json]
 *
 * plan.json: { "box": "shinjuku", "at": "2026-12-25T03:00:00Z", "shots": [
 *   { "name": "a", "t": 60, "cam": [e,n,u], "look": [e,n,u] },          metres from the box's middle
 *   { "name": "b", "t": 95, "js": "view.select(…)", "wait": 2 },        `view`, `geo`, `layer`, `at(e,n,u)`
 *   { "name": "c", "t": 95, "street": true },                            the map from above, nobody below
 *   { "name": "film", "t": 0, "s": 14, "cues": [[0.8, "geo.setSubsurfaceMode('under')"]] } ] }
 * With --stay, `<plan>.next` holds more shots, or { "plan": "other.json" } to open the page again with that one.
 * `t` is seconds after `at`; `wait` seconds of that clock after `js`. A film's frames go to <out>/<tag>-<name>/.
 */
import { existsSync, mkdirSync, readFileSync, unlinkSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => { if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]); return acc }, []))
const BASE = String(args.url).replace(/\/$/, ''), OUT = String(args.out ?? '.'), TAG = String(args.tag ?? 'under'), FPS = Number(args.fps ?? 30)
const W = Number(args.width ?? (args.phone ? 390 : 1280)), H = Number(args.height ?? (args.phone ? 844 : 720))
let plan = JSON.parse(readFileSync(String(args.plan), 'utf8'))
const { boxes } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'city-sites.json'), 'utf8'))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${args.angle ?? 'vulkan'}`, '--enable-features=Vulkan', `--window-size=${W},${H}`] })
let ctx = null, page = null
/** The page with a box's map on it, trains running, their clock in our hands. */
async function open() {
  await ctx?.close()
  const box = boxes[plan.box], saved = readFileSync(join(String(args.osm), `${plan.box}.json`), 'utf8'), scene = plan.scene ?? args.scene
  ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light', locale: String(args.lang ?? 'en'), hasTouch: !!args.phone, isMobile: !!args.phone, ...(args.still ? { reducedMotion: 'reduce' } : {}) })
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, (route) => {
    const m = decodeURIComponent(route.request().postData() ?? route.request().url()).match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/), headers = { 'access-control-allow-origin': '*' }
    const slack = scene ? 20 : 1, here = m && Math.abs((+m[1] + +m[3]) / 2 - box.lat) < 0.0004 * slack && Math.abs((+m[2] + +m[4]) / 2 - box.lon) < 0.0006 * slack
    return route.fulfill(here ? { status: 200, contentType: 'application/json', headers, body: saved } : { status: 429, headers, body: '' })
  })
  await ctx.route(/api-public\.odpt\.org/, (r) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: '[]' }))
  await ctx.addInitScript(() => { try { localStorage.setItem('ifc-geo-detail:v1', 'detailed'); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0') } catch { /* no storage */ } })
  page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 400)))
  page.on('console', (m) => { if (/THREE\.|under the street|shader|\[geo\]/i.test(m.text()) || (args.verbose && m.type() === 'error')) console.log('console:', m.text().slice(0, 600)) })
  await page.goto(scene ? `${BASE}/?scene=${scene}` : `${BASE}/?model=/models/barcelona-catalunya/fonts-bessones.ifc&map=terrain,buildings&validate=0${args.ui ? '' : '&ui=client'}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 120_000 })
  if (!scene) {
    await page.waitForFunction(() => !!globalThis.__geoRelocate && !!globalThis.__geoSystem && !!globalThis.__geoStore.getState().placement, null, { timeout: 90_000 })
    await page.evaluate(async ({ box, look }) => {
      for (const id of Object.keys(globalThis.__geoStore.getState().georefByModel)) globalThis.__ifcViewer.setModelVisible(id, false)
      globalThis.__geoSystem.setContextSuppression({ enabled: false })
      if (look) await globalThis.__geoLook(look)
      await globalThis.__geoRelocate(box.lat, box.lon)
      globalThis.__geoSystem.setContextSuppression({ enabled: false })
    }, { box, look: args.look ? String(args.look) : null })
  }
  await page.waitForFunction(() => { const s = globalThis.__geoStore?.getState(); return s?.buildingsStatus === 'ready' && s?.terrainStatus === 'ready' }, null, { timeout: 200_000, polling: 500 })
  await page.evaluate(() => globalThis.__geoSystem.settled?.())
  if (!args.ui) await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important} :is([data-under],[data-trains],[data-testid="geo-attribution"]), :is([data-under],[data-trains],[data-testid="geo-attribution"]) *{visibility:visible!important}' })
  if (!args['no-trains']) {
    await page.evaluate(async () => {
      const twin = (await import('/src/stores/twinDeviceStore.ts')).useTwinDeviceStore.getState(), { trainSource } = await import('/src/lib/trains/train-feed.ts')
      twin.upsertSource(trainSource('simulated', 'Trains (simulated)'))
    })
    await page.waitForFunction(() => globalThis.__geoTrains?.services().length >= 0, null, { timeout: 60_000, polling: 300 })
  }
  await page.evaluate(async ({ at0, ground, held }) => {
    const [{ simulateTrainAnswer }, { trainRecords, trainSource }, { parseReadings }] = await Promise.all(['/src/lib/trains/train-sim.ts', '/src/lib/trains/train-feed.ts', '/src/lib/twin/devices.ts'].map((m) => import(m)))
    const src = trainSource('simulated', 'x'), geo = globalThis.__geoSystem
    let asked = -1, had = null
    const frames = (n) => new Promise((r) => { const f = () => (n-- > 0 ? requestAnimationFrame(f) : r()); requestAnimationFrame(f) })
    globalThis.__at = (e, n, u) => { const mid = geo.sceneOfLatLon(ground.lat, ground.lon); return { x: mid.x + e, y: mid.y + u, z: mid.z - n } }
    // Film time: the trains' clock and the view's own, one and the same.
    globalThis.__tick = async (t, wait = 3) => {
      const layer = globalThis.__geoTrains, now = at0 + t * 1000, slot = Math.floor(now / 30_000)
      if (layer) {
        layer.setClock(now)
        const at30 = (ms) => layer.report(trainRecords(parseReadings(simulateTrainAnswer(layer.services(), ms), src, ms)), ms)
        const key = layer.services()
        if (key !== had || asked < 0 || slot < asked || slot > asked + 1) { had = key; if (slot < asked || slot > asked + 1) layer.report([], now); for (let k = slot - 8; k < slot; k++) at30(k * 30_000); asked = -1 }
        if (slot !== asked) { at30(slot * 30_000); asked = slot }
      }
      if (held) geo.underground()?.setClock(t * 1000)
      await frames(wait)
    }
    globalThis.__do = async (js) => (0, eval)(`(async (geo, view, layer, at) => { ${js}\n })`)(geo, geo.underground(), globalThis.__geoTrains, globalThis.__at)
  }, { at0: Date.parse(plan.at), ground: box, held: true })
}

try {
  await open()

  const mode = (m) => page.evaluate((m) => { globalThis.__geoStore.getState().setSubsurfaceMode(m); globalThis.__geoSystem.setSubsurfaceMode(m) }, m)
  const ready = async () => { await page.waitForFunction(() => globalThis.__geoSystem.underground()?.state().ready, null, { timeout: 90_000, polling: 200 }); await page.evaluate(async () => { for (let i = 0; i < 40; i++) await new Promise((r) => requestAnimationFrame(r)) }) }
  const shoot = async (file) => { for (let k = 0; k < 6; k++) { if ((await page.screenshot({ path: file, type: 'jpeg', quality: 92 })).length > 14_000) return; await sleep(200) } console.log('small picture', file) }
  const run = async (s) => {
    if (s.s) {
      // From the street, whoever was below.
      await mode('surface'); await page.evaluate(async (t) => { await globalThis.__tick(t + 100); await globalThis.__tick(t) }, s.t)
      if (s.cam) await page.evaluate(([c, l]) => globalThis.__ifcViewer.setCameraLookAt(globalThis.__at(...c), globalThis.__at(...l), false), [s.cam, s.look])
      if (s.before) await page.evaluate((js) => globalThis.__do(js), s.before)
      await sleep(2500); await page.evaluate(() => globalThis.__geoSystem.settled?.())
      const n = Math.round(s.s * FPS), dir = join(OUT, `${TAG}-${s.name}`), cues = [...(s.cues ?? [])]
      mkdirSync(dir, { recursive: true })
      const t0 = Date.now()
      for (let i = 0; i < n; i++) {
        await page.evaluate((t) => globalThis.__tick(t, 2), s.t + i / FPS)
        while (cues.length && cues[0][0] <= i / FPS + 1e-6) { const [, js] = cues.shift(); const r = await page.evaluate((js) => globalThis.__do(js), js); if (r) console.log(i, JSON.stringify(r)); await page.evaluate((t) => globalThis.__tick(t, 2), s.t + i / FPS) }
        if (i % (s.step ?? 1) === 0) await shoot(join(dir, `${String(i + 1).padStart(4, '0')}.jpg`))
      }
      console.log(s.name, n, 'frames', Date.now() - t0, 'ms')
      return
    }
    await mode(s.street ? 'surface' : s.mode ?? 'under')
    if (!s.street && !s.mode) {
      // The way down is played on the held clock.
      for (let i = 0; i < 60; i++) { await page.evaluate((t) => globalThis.__tick(t, 1), s.t - 8 + i / 20); if (i > 8 && await page.evaluate(() => !!globalThis.__geoSystem.underground()?.state().ready)) break; await sleep(150) }
      await ready()
      for (const d of [-4, -2.6, -1.9, -1.2, -0.6, 0]) await page.evaluate((t) => globalThis.__tick(t, 3), s.t + d)
    }
    await page.evaluate((t) => globalThis.__tick(t, 4), s.t)
    if (s.cam) await page.evaluate(([c, l]) => globalThis.__ifcViewer.setCameraLookAt(globalThis.__at(...c), globalThis.__at(...l), false), [s.cam, s.look])
    if (s.js) { const r = await page.evaluate((js) => globalThis.__do(js), s.js); if (r !== undefined && r !== null) console.log(s.name, JSON.stringify(r).slice(0, 3000)) }
    for (let w = 0; w <= (s.wait ?? 0); w += 0.5) await page.evaluate((t) => globalThis.__tick(t, 2), s.t + w)
    await page.evaluate((t) => globalThis.__tick(t, 12), s.t + (s.wait ?? 0))
    await sleep(500)
    await shoot(join(OUT, `${TAG}-${s.name}.jpg`))
    console.log(s.name, JSON.stringify(await page.evaluate(() => { const v = globalThis.__geoSystem.underground(), st = v?.state(); return { on: st?.on, ready: st?.ready, focus: st?.focus && v.station(st.focus)?.name, stations: st?.stations.length, lines: st?.lines.length, trains: globalThis.__geoTrains?.status() } })))
  }
  for (const s of plan.shots) await run(s)
  for (let left = Number(args.stay ?? 0); left > 0; left--) {
    const more = `${args.plan}.next`
    if (!existsSync(more)) { await sleep(1000); continue }
    const next = JSON.parse(readFileSync(more, 'utf8')); unlinkSync(more)
    if (next.stop) break
    if (next.plan) { plan = JSON.parse(readFileSync(next.plan, 'utf8')); next.shots ??= plan.shots; try { await open() } catch (e) { console.log('FAILED to open', e.message.slice(0, 300)) } }
    for (const s of next.shots) try { await run(s) } catch (e) { console.log('FAILED', s.name, e.message.slice(0, 400)) }
    console.log('next done'); left = Number(args.stay)
  }
} finally { await browser.close() }
