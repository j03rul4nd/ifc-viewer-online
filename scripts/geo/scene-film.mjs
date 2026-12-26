// A film inside a scene of public/scenes, at a fixed time step: the scene opens
// as a visitor opens it, and recorded train answers are played on their own clock.
//
//   node scripts/geo/scene-film.mjs --url http://localhost:3404 --osm <dir> --out <dir> --tag station
//     --live <dir with train-*.json> --plan plan.json [--fps 30] [--first 1 --step 1] [--stay 600]
//
// plan.json: { "scene": "/scenes/x.scene.json", "box": "shinjuku", "at": "<time of film 0, UTC>",
//   "origin": [lat, lon, bearing of +u from east, radians], "shots": [{ "name", "t", "s",
//   "keys": [[eye u,v,h, target u,v,h], …], "mode": "cut", "uncut": true }] }
// u and v are metres round the origin, h is the scene's own height. One key is a
// still, more are one smooth move. No service is asked for anything: the map is
// a saved Overpass answer and the trains are saved answers, and the note on the
// map says they are a recording. Existing frames are kept, so a run can go on.
// --stay keeps the page open and takes further shots from `<plan>.next`.

import { existsSync, mkdirSync, readFileSync, readdirSync, unlinkSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, all) => { if (x.startsWith('--')) a.push([x.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]); return a }, []))
const BASE = String(args.url), OUT = String(args.out), TAG = String(args.tag ?? 'scene'), FPS = Number(args.fps ?? 30)
const W = Number(args.width ?? 1920), H = Number(args.height ?? 1080)
const plan = JSON.parse(readFileSync(String(args.plan), 'utf8')), city = readFileSync(join(String(args.osm), `${plan.box}.json`), 'utf8')
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const stamp = (f) => Date.parse(f.replace(/^train-(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)Z\.json$/, '$1-$2-$3T$4:$5:$6Z'))
const film0 = Date.parse(plan.at)
const told = readdirSync(String(args.live)).filter((f) => /^train-.*\.json$/.test(f)).sort().map((f) => ({ t: stamp(f), f }))
  .filter((a) => a.t > film0 - 1_200_000 && a.t < film0 + 300_000).map((a) => ({ t: a.t, body: JSON.parse(readFileSync(join(String(args.live), a.f), 'utf8')) }))
if (told.length === 0) throw new Error('no recorded answer near that time')
// The stations the answers name, placed from the saved map.
const NAMES = { 'Oedo.Tochomae': '都庁前', 'Oedo.ShinjukuNishiguchi': '新宿西口', 'Oedo.Shinjuku': '新宿', 'Oedo.NishiShinjukuGochome': '西新宿五丁目', 'Oedo.HigashiShinjuku': '東新宿', 'Oedo.Yoyogi': '代々木' }
const places = JSON.parse(city).elements.filter((e) => e.type === 'node' && e.tags?.railway === 'station')
const stations = Object.entries(NAMES).flatMap(([id, name]) => {
  const own = places.filter((p) => p.tags.name === name), e = own.find((p) => /東京都交通局|都営/.test(p.tags.operator ?? '')) ?? own[0]
  return e ? [{ 'owl:sameAs': `odpt.Station:Toei.${id}`, 'odpt:railway': 'odpt.Railway:Toei.Oedo', 'dc:title': name, 'geo:lat': e.lat, 'geo:long': e.lon }] : []
})

const browser = await chromium.launch({ headless: true, channel: 'chrome', args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', `--window-size=${W},${H}`] })
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: 'light', locale: 'en' })
  const json = (r, body) => r.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body })
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, (r) => json(r, city))
  await ctx.route(/api-public\.odpt\.org/, (r) => json(r, JSON.stringify(/odpt:Station/.test(decodeURIComponent(r.request().url())) ? stations : told[0].body)))
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror', e.message.slice(0, 300)))
  await page.goto(`${BASE}/?scene=${plan.scene}&ui=article`, { waitUntil: 'domcontentloaded', timeout: 170_000 })
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 100_000 })
  await page.waitForFunction(() => { const s = globalThis.__geoStore?.getState(); return s?.buildingsStatus === 'ready' && s?.terrainStatus === 'ready' }, null, { timeout: 200_000 })
  await page.evaluate(() => globalThis.__geoSystem.settled?.())
  await page.addStyleTag({ content: 'body.shots *:not(canvas):not(:has(canvas)){visibility:hidden!important} body.shots :is([data-trains],[data-testid="geo-attribution"]), body.shots :is([data-trains],[data-testid="geo-attribution"]) *{visibility:visible!important}' })
  await page.evaluate(async () => {
    document.body.classList.add('shots')
    const twin = (await import('/src/stores/twinDeviceStore.ts')).useTwinDeviceStore.getState(), { trainSource } = await import('/src/lib/trains/train-feed.ts')
    twin.upsertSource(trainSource('live', 'Toei trains (recording)'))
  })
  await page.waitForFunction(() => globalThis.__geoTrains?.services().length > 0, null, { timeout: 90_000, polling: 300 })
  await sleep(12_000)
  await page.evaluate(async ({ told, origin, stations }) => {
    const [{ feedStations, trainRecords, trainSource }, { parseReadings }] = await Promise.all(['/src/lib/trains/train-feed.ts', '/src/lib/twin/devices.ts'].map((m) => import(m)))
    const real = trainSource('live', 'x'), [lat, lon, turn] = origin, E = Math.cos(turn), N = Math.sin(turn)
    const put = ([u, v, y]) => { const e = u * E - v * N, n = u * N + v * E, p = globalThis.__geoSystem.sceneOfLatLon(lat + n / 110950, lon + e / (111320 * Math.cos((lat * Math.PI) / 180))); return { x: p.x, y, z: p.z } }
    let layer = null, asked = -1
    globalThis.__sceneFilm = async (now, eye, at) => {
      if (layer !== globalThis.__geoTrains) { layer = globalThis.__geoTrains; asked = -1 }
      layer.setClock(now)
      const upTo = told.filter((a) => a.t <= now).length
      if (asked < 0 || upTo < asked) { layer.setStations(feedStations(stations)); asked = 0 }
      for (; asked < upTo; asked++) layer.report(trainRecords(parseReadings(told[asked].body, real, told[asked].t)), told[asked].t)
      if (eye) globalThis.__ifcViewer.setCameraLookAt(put(eye), put(at), false)
      await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => requestAnimationFrame(r))))
      return layer.status()
    }
    // Where the ends of the trains are, in u, v and scene height: is it on the rails, does it stand still.
    globalThis.__sceneTrains = () => {
      const o = put([0, 0, 0]), out = []
      layer.group.traverse((m) => {
        if (!m.isInstancedMesh || !/cab|end/.test(m.name) || !m.visible) return
        m.updateWorldMatrix(true, false)
        const M = m.matrixWorld.clone()
        for (let i = 0; i < Math.min(m.count, 12); i++) { m.getMatrixAt(i, M); M.premultiply(m.matrixWorld); const e = M.elements, x = e[12] - o.x, n = o.z - e[14]; out.push([x * E + n * N, -x * N + n * E, e[13]].map((q) => +q.toFixed(2))) }
      })
      return out
    }
  }, { told, origin: plan.origin, stations })
  console.log('services', JSON.stringify(await page.evaluate(() => globalThis.__geoTrains.services().map((s) => [s.railway.split('.').pop(), s.track.id, s.dir, s.proper, s.cars, s.track.carM, Math.round(s.track.length), s.stops.map((x) => `${x.station.split('.').pop()} ${Math.round(x.u)}`)]))))
  // One smooth move through the keys: Catmull-Rom, slow at both ends.
  const along = (keys, k) => {
    if (keys.length === 1) return keys[0]
    const e = k * k * k * (k * (k * 6 - 15) + 10), x = e * (keys.length - 1), i = Math.min(keys.length - 2, Math.floor(x)), f = x - i
    const [a, b, c, d] = [keys[Math.max(0, i - 1)], keys[i], keys[i + 1], keys[Math.min(keys.length - 1, i + 2)]]
    return b.map((_, j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * f * f + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * f * f * f))
  }
  const shoot = async (s) => {
    if (s.probe) { for (let t = s.probe[0]; t <= s.probe[1]; t += s.probe[2]) { const st = await page.evaluate((n) => globalThis.__sceneFilm(n), film0 + t * 1000); console.log('probe', t, JSON.stringify(st), JSON.stringify(await page.evaluate(() => globalThis.__sceneTrains()))) } return }
    if (s.mode) await page.evaluate(([m, u]) => { globalThis.__geoSystem.setSubsurfaceMode(m); if (u) globalThis.__ifcViewer.getSections().applyPlanes([]) }, [s.mode, !!s.uncut])
    const n = s.s ? Math.round(s.s * FPS) : 1, dir = join(OUT, `${TAG}-${s.name}`)
    if (n > 1) mkdirSync(dir, { recursive: true })
    const put = (i) => { const k = along(s.keys, n > 1 ? i / (n - 1) : 0); return page.evaluate(([t, e, a]) => globalThis.__sceneFilm(t, e, a), [film0 + (s.t + i / FPS) * 1000, k.slice(0, 3), k.slice(3)]) }
    // The map sharpens for the view: it is shown the whole way once before the first frame.
    for (const k of n > 1 ? [1, 0.75, 0.5, 0.25, 0] : [0]) { await put(Math.round(k * (n - 1))); await sleep(s.wait ?? 4000) }
    const t0 = Date.now()
    for (let i = s.first ?? 0; i < n; i += s.step ?? 1) {
      const file = n > 1 ? join(dir, `${String(i + 1).padStart(4, '0')}.jpg`) : `${dir}.jpg`
      if (n > 1 && existsSync(file)) continue
      const st = await put(i)
      for (let k = 0; k < 6; k++) { if ((await page.screenshot({ path: file, type: 'jpeg', quality: 94 })).length > (W * H) / 25) break; await sleep(200); await put(i) }
      if (i === 0 || i + (s.step ?? 1) >= n) console.log(file, JSON.stringify(st), JSON.stringify(await page.evaluate(() => globalThis.__sceneTrains())), Date.now() - t0, 'ms')
    }
  }
  for (const s of plan.shots) await shoot(s)
  for (let left = Number(args.stay ?? 0); left > 0; left--) {
    const more = `${args.plan}.next`
    if (!existsSync(more)) { await sleep(1000); continue }
    const { shots } = JSON.parse(readFileSync(more, 'utf8'))
    unlinkSync(more)
    for (const s of shots) await shoot(s)
    console.log('next done')
    left = Number(args.stay)
  }
} finally { await browser.close() }
