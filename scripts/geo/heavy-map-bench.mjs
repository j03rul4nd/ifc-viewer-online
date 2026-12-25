#!/usr/bin/env node
/**
 * A heavy IFC together with the 3D map: what breaks first, in numbers.
 *
 *   node scripts/geo/heavy-map-bench.mjs --url http://localhost:3401 --osm <dir> --sites espanya
 *     --ifc file.ifc --label 455 [--profile dir] [--map on|off] [--detail detailed] [--gpu nvidia]
 *     [--uncapped] [--adaptive] [--query mapmodel=0] [--lose] [--out dir --tag name]
 *
 * Headed Chrome (frame rates of a hidden page are not real). With --profile the converted model
 * stays in that profile: the first run converts, the ones after read the cache. The file is put
 * on a public place (scripts/geo/city-sites.json) with saved OpenStreetMap data, never on its
 * own, and nothing but localhost is reachable until it is there. Its name is never printed.
 *
 * GPU memory is counted from the WebGL calls themselves (buffers, textures, renderbuffers), so it
 * holds whatever library made them; the driver's own copy is larger. Longest blocks are the
 * browser's long tasks, on the main thread.
 */
import { readdirSync, readFileSync, existsSync, mkdirSync, writeFileSync, statSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { execSync } from 'node:child_process'
import { loadavg } from 'node:os'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
const BASE = String(args.url ?? 'http://localhost:3397').replace(/\/$/, '')
const OSM = String(args.osm ?? '.')
const { boxes } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'city-sites.json'), 'utf8'))
const box = boxes[String(args.sites ?? 'espanya')]
const boxName = String(args.sites ?? 'espanya')
const mapOn = args.map !== 'off'
const nvidia = args.gpu === 'nvidia'
const W = Number(args.width ?? 1600), H = Number(args.height ?? 900)
const TURN_MS = Number(args.turn ?? 8000)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const t00 = Date.now()
const log = (...m) => console.log(`[${((Date.now() - t00) / 1000).toFixed(0)}s]`, ...m)

const env = { ...process.env }
delete env.VK_ICD_FILENAMES; delete env.__EGL_VENDOR_LIBRARY_FILENAMES
if (nvidia) { env.__NV_PRIME_RENDER_OFFLOAD = '1'; env.__GLX_VENDOR_LIBRARY_NAME = 'nvidia' }
const flags = [
  `--window-size=${W + 16},${H + 140}`, '--disable-backgrounding-occluded-windows', '--disable-renderer-backgrounding',
  '--disable-background-timer-throttling', '--enable-precise-memory-info', '--js-flags=--expose-gc',
  ...(nvidia ? ['--ozone-platform=x11', '--use-angle=gl', '--ignore-gpu-blocklist'] : []),
  ...(args.uncapped ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : []),
]

/** Runs in the page before anything: counts what WebGL is asked to hold, and the long tasks. */
function instrument() {
  const S = globalThis.__heavy = { buffers: 0, textures: 0, renderbuffers: 0, tasks: [], losses: 0, marks: {}, tiles: { create: 0, delete: 0, update: 0, finish: 0, again: 0 } }
  try { new PerformanceObserver((l) => { for (const e of l.getEntries()) S.tasks.push([Math.round(e.startTime), Math.round(e.duration)]) }).observe({ type: 'longtask', buffered: true }) } catch { /* no long tasks here */ }
  const P = WebGL2RenderingContext.prototype
  const size = new WeakMap()
  const put = (o, key, n) => { if (!o) return; const was = size.get(o) ?? 0; S[key] += n - was; size.set(o, n) }
  const bpp = (f) => ({ 0x8229: 1, 0x822B: 2, 0x8D62: 2, 0x8058: 4, 0x8C43: 4, 0x8059: 4, 0x822D: 2, 0x822F: 4, 0x881A: 8, 0x822E: 4, 0x8230: 8, 0x8814: 16, 0x81A5: 2, 0x81A6: 4, 0x8CAC: 4, 0x88F0: 4, 0x8CAD: 8, 0x8C3A: 4 }[f] ?? 4)
  const wrap = (name, after) => { const f = P[name]; P[name] = function (...a) { const r = f.apply(this, a); after.call(this, a, r); return r } }
  const BIND = { 0x8892: 0x8894, 0x8893: 0x8895, 0x8A11: 0x8A28, 0x88EB: 0x88ED, 0x88EC: 0x88EF, 0x8F36: 0x8F36, 0x8F37: 0x8F37 }
  wrap('bufferData', function ([target, data, , off, len]) {
    const n = typeof data === 'number' ? data : len ? len * (data.BYTES_PER_ELEMENT ?? 1) : data ? data.byteLength - (off ?? 0) * (data.BYTES_PER_ELEMENT ?? 1) : 0
    put(this.getParameter(BIND[target] ?? 0x8894), 'buffers', n)
  })
  wrap('deleteBuffer', function ([o]) { put(o, 'buffers', 0) })
  const texOf = (gl, t) => gl.getParameter(t === 0x0DE1 ? 0x8069 : t === 0x806F ? 0x806A : t === 0x8C1A ? 0x8C1D : 0x8514)
  const chain = (levels) => levels > 1 ? 4 / 3 : 1
  wrap('texStorage2D', function ([t, levels, f, w, h]) { put(texOf(this, t), 'textures', w * h * bpp(f) * chain(levels) * (t === 0x8513 ? 6 : 1)) })
  wrap('texStorage3D', function ([t, levels, f, w, h, d]) { put(texOf(this, t), 'textures', w * h * d * bpp(f) * chain(levels)) })
  wrap('texImage2D', function (a) { if (a[1] !== 0) return; const src = a.length === 6 ? a[5] : null; put(texOf(this, a[0]), 'textures', (src ? src.width * src.height : a[3] * a[4]) * bpp(a[2])) })
  wrap('deleteTexture', function ([o]) { put(o, 'textures', 0) })
  wrap('renderbufferStorageMultisample', function ([, s, f, w, h]) { put(this.getParameter(0x8CA7), 'renderbuffers', Math.max(1, s) * w * h * bpp(f)) })
  wrap('renderbufferStorage', function ([, f, w, h]) { put(this.getParameter(0x8CA7), 'renderbuffers', w * h * bpp(f)) })
  wrap('deleteRenderbuffer', function ([o]) { put(o, 'renderbuffers', 0) })
  addEventListener('webglcontextlost', () => { S.losses++ }, true)
}

/** A full turn round a point, `ms` long; frame intervals and what the main thread did. */
function turn({ ms, c, r, up, from = 0 }) {
  return new Promise((resolve) => {
    const v = globalThis.__ifcViewer, H = globalThis.__heavy, D = globalThis.__ifcDev
    const dts = [], t0 = performance.now(); let last = t0
    const tiles0 = { ...H.tiles }, drawn0 = globalThis.__ifcGovernor?.().drawn
    let tri = 0, calls = 0, n = 0
    const step = (now) => {
      dts.push(now - last); last = now
      const a = from + ((now - t0) / ms) * Math.PI * 2
      v.setCameraLookAt({ x: c.x + Math.cos(a) * r, y: c.y + up, z: c.z + Math.sin(a) * r }, c, false)
      const i = D?.renderer.info.render; if (i) { tri += i.triangles; calls += i.calls; n++ }
      if (now - t0 < ms) { requestAnimationFrame(step); return }
      dts.shift()
      const s = [...dts].sort((x, y) => x - y), q = (p) => +s[Math.min(s.length - 1, Math.floor(p * s.length))].toFixed(1)
      const tasks = H.tasks.filter(([at]) => at >= t0 && at <= now).map(([, d]) => d)
      resolve({
        frames: dts.length, drawn: (globalThis.__ifcGovernor?.().drawn ?? 0) - (drawn0 ?? 0), p50: q(0.5), p95: q(0.95), p99: q(0.99), worst: q(1),
        fps: +(1000 * dts.length / (now - t0)).toFixed(1), tasks: tasks.length, longest: Math.max(0, ...tasks), blocked: tasks.reduce((x, y) => x + Math.max(0, y - 50), 0),
        triM: +(tri / Math.max(1, n) / 1e6).toFixed(2), calls: Math.round(calls / Math.max(1, n)),
        tiles: Object.fromEntries(Object.keys(H.tiles).map((k) => [k, H.tiles[k] - tiles0[k]])),
      })
    }
    requestAnimationFrame(step)
  })
}

/** The longest stretches without an idle sample, and the functions they were spent in (own and with callees). */
function longestBlocks(p, most = 5) {
  const by = new Map(p.nodes.map((n) => [n.id, n])), up = new Map()
  for (const n of p.nodes) for (const c of n.children ?? []) up.set(c, n.id)
  const name = (n) => `${n.callFrame.functionName || 'anonymous'}@${n.callFrame.url.split('/').pop().split('?')[0]}:${n.callFrame.lineNumber + 1}`
  const runs = []; let run = null
  p.samples.forEach((id, i) => {
    const f = by.get(id).callFrame.functionName, d = (p.timeDeltas[i] ?? 0) / 1000
    if (f === '(idle)' || f === '(program)') { if (run) runs.push(run); run = null; return }
    run ??= { ms: 0, all: new Map() }; run.ms += d
    const seen = new Set()
    for (let n = id; n !== undefined; n = up.get(n)) { const k = name(by.get(n)); if (!seen.has(k)) { seen.add(k); run.all.set(k, (run.all.get(k) ?? 0) + d) } }
  })
  if (run) runs.push(run)
  return runs.sort((a, b) => b.ms - a.ms).slice(0, most).map((r) => ({ ms: Math.round(r.ms), top: [...r.all].filter(([k]) => !k.startsWith('(root)')).sort((a, b) => b[1] - a[1]).slice(0, 14).map(([k, v]) => `${k} ${Math.round(v)}`) }))
}

async function memory(page) {
  const m = await page.evaluate(async () => {
    const H = globalThis.__heavy, MB = (n) => Math.round(n / 1e6)
    if (globalThis.gc) { globalThis.gc(); await new Promise((r) => setTimeout(r, 300)); globalThis.gc() }
    return { buffersMB: MB(H.buffers), texturesMB: MB(H.textures), rendersMB: MB(H.renderbuffers), heapMB: MB(performance.memory?.usedJSHeapSize ?? 0), losses: H.losses }
  })
  try {
    const pids = execSync(`pgrep -f -- "--user-data-dir=${profile}"`).toString().trim().split('\n')
    let pss = 0
    for (const p of pids) try { pss += Number(/^Pss:\s+(\d+)/m.exec(readFileSync(`/proc/${p}/smaps_rollup`, 'utf8'))?.[1] ?? 0) } catch { /* gone */ }
    m.browserMB = Math.round(pss / 1024)
    if (nvidia) {
      const rows = execSync('nvidia-smi --query-compute-apps=pid,used_memory --format=csv,noheader,nounits 2>/dev/null; nvidia-smi pmon -c 1 -s m').toString()
      m.cardMB = Math.max(0, ...rows.split('\n').map((l) => l.trim().split(/[\s,]+/)).filter((c) => pids.includes(c[0]) || pids.includes(c[1])).map((c) => Number(c[0] === '0' ? c[3] : c[1]) || 0))
    }
  } catch { /* figures of the machine are extra */ }
  return m
}

const profile = String(args.profile ?? join(process.env.TMPDIR ?? '/tmp', `heavy-map-${process.pid}`))
mkdirSync(profile, { recursive: true })
const out = { label: String(args.label ?? 'model'), map: mapOn, box: boxName, card: nvidia ? 'nvidia' : 'integrated', detail: String(args.detail ?? 'detailed'), sizeMB: Math.round(statSync(String(args.ifc)).size / 1e6), load0: +loadavg()[0].toFixed(1), query: args.query ?? null, at: new Date().toISOString() }
let ctx = null
let code = 0
try {
  ctx = await chromium.launchPersistentContext(profile, { headless: false, channel: 'chrome', viewport: { width: W, height: H }, deviceScaleFactor: 1, args: flags, env })
  let open = false
  await ctx.route((u) => !['localhost', '127.0.0.1'].includes(u.hostname), async (route) => {
    const url = route.request().url()
    if (!open || /google|posthog|clarity|sentry|cloudflareinsights/.test(url)) return route.abort()
    if (!/overpass|api\.openstreetmap\.org\/api/.test(url)) return route.continue()
    const f = join(OSM, `${boxName}.json`)
    // A strip along a long model: what the saved boxes hold of it.
    const poly = decodeURIComponent(route.request().postData() ?? url).replace(/\+/g, ' ').match(/poly:"([^"]+)"/)
    if (poly) {
      out.queries = (out.queries ?? 0) + 1
      const n = poly[1].trim().split(/\s+/).map(Number), ring = n.reduce((a, v, i) => (i % 2 ? a : [...a, [v, n[i + 1]]]), [])
      const inside = (la, lo) => { let on = false; for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) { const [a, b] = ring[i], [c, d] = ring[j]; if ((a > la) !== (c > la) && lo < ((d - b) * (la - a)) / (c - a) + b) on = !on } return on }
      const seen = new Set(), elements = []
      for (const name of readdirSync(OSM).filter((x) => x.endsWith('.json'))) {
        for (const e of JSON.parse(readFileSync(join(OSM, name), 'utf8')).elements ?? []) {
          const pts = e.geometry ?? e.members?.flatMap((x) => x.geometry ?? []) ?? [e]
          if (seen.has(e.type + e.id) || !pts.some((p) => p && inside(p.lat, p.lon))) continue
          seen.add(e.type + e.id); elements.push(e)
        }
      }
      out.strip = { points: ring.length, elements: elements.length }
      return route.fulfill({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: JSON.stringify({ version: 0.6, elements }) })
    }
    const m = decodeURIComponent(route.request().postData() ?? url).replace(/\+/g, ' ').match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/)
    const near = m && Math.abs((+m[1] + +m[3]) / 2 - box.lat) < 0.004 && Math.abs((+m[2] + +m[4]) / 2 - box.lon) < 0.006
    out.queries = (out.queries ?? 0) + 1
    await route.fulfill(near && existsSync(f) ? { status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(f, 'utf8') } : { status: 429, headers: { 'access-control-allow-origin': '*' }, body: '' })
  })
  await ctx.addInitScript(({ d, a }) => { try { localStorage.setItem('ifc-geo-detail:v1', d); localStorage.setItem('ifc-geo-adaptive-quality:v1', a) } catch { /* private */ } }, { d: out.detail, a: args.adaptive ? '1' : '0' })
  await ctx.addInitScript(instrument)
  const page = ctx.pages()[0] ?? await ctx.newPage()
  page.on('pageerror', (e) => log('pageerror:', e.message.slice(0, 200)))
  page.on('crash', () => { log('THE PAGE DIED'); out.died = true })
  if (args.verbose) page.on('console', (m) => { if (m.type() !== 'log') log('console:', m.text().slice(0, 240)) })
  await page.goto(`${BASE}/?validate=0&ui=client${args.query ? `&${args.query}` : ''}`, { waitUntil: 'domcontentloaded', timeout: 240_000 })
  await page.waitForFunction(() => !!globalThis.__ifcDev && !!document.querySelector('input[type=file][accept*=".ifc"]'), null, { timeout: 240_000 })
  out.gpu = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'), e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none' })
  await sleep(1500)
  await page.evaluate(async () => {
    const { appBus } = await import('/src/lib/event-bus.ts'), H = globalThis.__heavy
    H.t0 = performance.now(); H.tasks.length = 0
    const at = () => Math.round(performance.now() - H.t0)
    appBus.on('load:completed', (e) => { H.marks.loaded = at(); H.cached = e.fromCache; H.modelId = e.resultId })
    appBus.on('load:failed', (e) => { H.failed = e.code })
    appBus.on('load:phase', (e) => { (H.phases ??= []).push([e.phase, at()]) })
    // Tiles the engine makes, frees, and makes again: a budget that does not hold the view.
    const core = globalThis.__ifcDev.engine(), seen = new Set()
    const wait = setInterval(() => {
      const mm = core.models; if (!mm?.processTileRequest || mm.__counted) return
      mm.__counted = true; clearInterval(wait)
      const f = mm.processTileRequest
      mm.processTileRequest = function (r) {
        const k = ['update', 'create', 'delete', 'finish'][r.tileRequestClass]; H.tiles[k]++
        if (k === 'create') { H.marks.firstTile ??= at(); H.marks.lastTile = at(); const id = `${r.modelId}/${r.tileId}`; if (seen.has(id)) H.tiles.again++; seen.add(id) }
        return f.call(this, r)
      }
    }, 20)
  })
  const input = page.locator('input[type=file][accept*=".ifc"]').first()
  await input.setInputFiles(String(args.ifc))
  log(`file given (${out.sizeMB} MB)`)
  // A large file asks first. Nobody pressed it before, and the run waited until its limit.
  await page.getByRole('dialog').getByRole('button', { name: /^(load|open|add)\b/i }).last().click({ timeout: 25_000 }).then(() => log('confirmed'), () => {})
  // A file that waits for an answer, or never ends, must be seen: the phases so far and what is on screen.
  await page.waitForFunction(() => globalThis.__heavy.marks.loaded || globalThis.__heavy.failed, null, { timeout: Number(args.load ?? 900) * 1000, polling: 250 }).catch(async (e) => {
    log('not loaded:', JSON.stringify(await page.evaluate(() => ({ phases: globalThis.__heavy.phases, dialogs: [...document.querySelectorAll('[role=dialog],[role=alertdialog]')].map((d) => d.innerText.slice(0, 300)) }))))
    throw e
  })
  const quiet = (ms, cap) => page.evaluate(({ ms, cap }) => new Promise((done) => {
    const H = globalThis.__heavy, t0 = performance.now(); let last = '', since = t0
    const id = setInterval(() => {
      const now = `${H.tiles.create}/${H.tiles.delete}`
      if (now !== last) { last = now; since = performance.now() }
      if (performance.now() - since > ms || performance.now() - t0 > cap) { clearInterval(id); done(Math.round(performance.now() - t0)) }
    }, 100)
  }), { ms, cap })
  await quiet(1500, 60_000)
  out.load = await page.evaluate(() => { const H = globalThis.__heavy; return { ...H.marks, cached: H.cached, failed: H.failed, longest: Math.max(0, ...H.tasks.map((t) => t[1])), blocked: H.tasks.reduce((a, t) => a + Math.max(0, t[1] - 50), 0), phases: H.phases } })
  log('model', JSON.stringify(out.load))
  if (out.load.failed) throw new Error(`load failed: ${out.load.failed}`)
  out.memModel = await memory(page)
  log('memory, model alone', JSON.stringify(out.memModel))
  const centre = await page.evaluate(() => { const b = globalThis.__ifcViewer.getModelBounds(); return { c: { x: b.center.x, y: b.center.y, z: b.center.z }, s: { x: b.size.x, y: b.size.y, z: b.size.z } } })
  out.sizeM = Object.values(centre.s).map((n) => Math.round(n))
  // A picture that does not come must not cost the figures.
  const picture = (path) => page.screenshot({ path, type: 'jpeg', quality: 88, timeout: 90_000 }).catch((e) => log('no picture:', e.message.slice(0, 60)))
  const look = async (into, tag) => {
  const b = await page.evaluate(() => { const b = globalThis.__ifcViewer.getModelBounds(); return { c: { x: b.center.x, y: b.center.y, z: b.center.z }, s: b.size } })
  const r = Math.max(60, Math.hypot(b.s.x, b.s.z) * 0.9)
  const views = { turn: { c: b.c, r, up: r * 0.45 }, close: { c: b.c, r: Math.max(25, r * 0.45), up: 12 }, inside: { c: b.c, r: 3, up: 1 } }
  for (const [name, v] of Object.entries(views)) {
    if (args.views && !String(args.views).split(',').includes(name)) continue
    await page.evaluate(({ c, r, up }) => globalThis.__ifcViewer.setCameraLookAt({ x: c.x + r, y: c.y + up, z: c.z }, c, false), v)
    await sleep(2500); await quiet(1200, 15_000)
    await page.evaluate(turn, { ms: 2500, ...v })           // shaders and first tiles are not the steady cost
    into[name] = await page.evaluate(turn, { ms: TURN_MS, ...v })
    await sleep(600)
    if (args.shots) { await sleep(1500); await picture(`${args.shots}-${tag}${name}.jpg`) }
    log(tag + name, JSON.stringify(into[name]))
  }
  }
  // The model alone first, in the same page and under the same load.
  if (mapOn && args.both) await look(out.alone = {}, 'alone-')
  if (mapOn) {
    open = true
    // --cpu: who holds the main thread in the longest blocks while the map comes up.
    const cdp = args.cpu ? await ctx.newCDPSession(page) : null
    if (cdp) { await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval', { interval: 1000 }); await cdp.send('Profiler.start') }
    const t = await page.evaluate(async ({ lat, lon }) => {
      const H = globalThis.__heavy
      H.tasks.length = 0; H.mapAt = performance.now()
      const { useGeoStore } = await import('/src/stores/geoStore.ts'), { appBus } = await import('/src/lib/event-bus.ts')
      useGeoStore.getState().setConsent(true, false)
      // The panel that answers mounts after the model; and a promise nobody else holds is collected by gc().
      for (let i = 0; !appBus.hasListeners('sdk:site') && i < 600; i++) await new Promise((r) => setTimeout(r, 100))
      if (!appBus.hasListeners('sdk:site')) throw new Error('the map panel never mounted')
      const run = (cmd) => (H.held = new Promise((ok, no) => appBus.emit('sdk:site', H.cmd = { ...cmd, done: (good, why) => good ? ok() : no(new Error(why)) })))
      let shown = 0
      const poll = setInterval(() => { const g = globalThis.__geoSystem; if (!shown && (g?.getCityStats?.()?.cells ?? 0) > 0) shown = performance.now() - H.mapAt }, 100)
      await run({ enabled: true, placeAt: { lat, lon } })
      const onMs = performance.now() - H.mapAt
      await run({ enabled: true, terrain: true, buildings: true })
      await globalThis.__geoSystem.settled()
      clearInterval(poll)
      return { onMs: Math.round(onMs), cellsMs: Math.round(shown), cityMs: Math.round(performance.now() - H.mapAt) }
    }, box)
    await page.waitForFunction(() => { const s = globalThis.__geoStore.getState(); return s.buildingsStatus !== 'loading' && s.sceneReport?.phase !== 'building' && !(globalThis.__geoSystem.getCityStats?.()?.inFlight) }, null, { timeout: 180_000, polling: 300 })
    await quiet(1500, 30_000)
    out.mapLoad = { ...t, ...(await page.evaluate(() => { const H = globalThis.__heavy, r = globalThis.__geoStore.getState().sceneReport; return { doneMs: Math.round(performance.now() - H.mapAt), longest: Math.max(0, ...H.tasks.map((t) => t[1])), blocked: H.tasks.reduce((a, t) => a + Math.max(0, t[1] - 50), 0), over100: H.tasks.filter((t) => t[1] > 100).length, triangles: r?.triangles, budget: r?.budget, skipped: r?.skipped, share: r?.share ?? null } })) }
    log('map', JSON.stringify(out.mapLoad))
    if (cdp) for (const b of out.blocks = longestBlocks((await cdp.send('Profiler.stop')).profile)) log(`block of ${b.ms} ms:`, b.top.join(' | '))
    out.memMap = await memory(page)
    log('memory, model and map', JSON.stringify(out.memMap))
  }
  await look(out, '')
  out.memEnd = await memory(page)
  log('memory after moving', JSON.stringify(out.memEnd))
  if (args.lose) {
    out.lost = await page.evaluate(async () => {
      const gl = globalThis.__ifcDev.renderer.getContext(), e = gl.getExtension('WEBGL_lose_context'), t0 = performance.now()
      const created = globalThis.__heavy.tiles.create, far = () => { const c = globalThis.__geoSystem?.getCityStats?.(); return c && { cells: c.cells, farTiles: c.farTiles, triangles: c.triangles, buildings: c.buildings } }, farBefore = far()
      e.loseContext(); await new Promise((r) => setTimeout(r, 800)); e.restoreContext()
      const H = globalThis.__heavy
      // Each has its own moment: the model's tiles are up and quiet, and the city was built AGAIN.
      let tiles = -1, since = performance.now(), modelMs = null, cityMs = null, built = false
      const map = globalThis.__geoStore?.getState().mapMode === 'on'
      while (performance.now() - t0 < 180_000 && (modelMs === null || (map && cityMs === null))) {
        await new Promise((r) => setTimeout(r, 100))
        if (H.tiles.create !== tiles) { tiles = H.tiles.create; since = performance.now() }
        if (tiles > created && modelMs === null && performance.now() - since > 1500) modelMs = Math.round(since - t0)
        const phase = globalThis.__geoStore?.getState().sceneReport?.phase
        if (phase === 'building') built = true
        if (built && phase === 'ready' && cityMs === null) cityMs = Math.round(performance.now() - t0)
      }
      const s = globalThis.__geoStore?.getState()
      // The far city comes last, cell by cell.
      let still = performance.now(), count = -1
      while (performance.now() - still < 4000 && performance.now() - t0 < 240_000) { await new Promise((r) => setTimeout(r, 200)); const n = far()?.cells ?? 0; if (n !== count || globalThis.__geoSystem?.getCityStats?.()?.inFlight) { count = n; still = performance.now() } }
      return { modelMs, cityMs, allMs: Math.round(still - t0), farBefore, farAfter: far(), share: globalThis.__geoSystem?.getShareStats?.()?.level, lost: gl.isContextLost(), models: globalThis.__ifcViewer.getLoadedModelIds().length, map: s?.mapMode, triangles: s?.sceneReport?.triangles, budget: s?.sceneReport?.budget, tiles: H.tiles.create }
    })
    log('after a lost context', JSON.stringify(out.lost), JSON.stringify(out.memLost = await memory(page)))
    if (args.shots) await picture(`${args.shots}-lost.jpg`)
  }
  if (args.js) log('js', JSON.stringify(out.js = await page.evaluate((js) => (0, eval)(`(async () => {${js}\n})`)(), readFileSync(String(args.js), 'utf8'))))
} catch (e) { log('FAILED', e.message.slice(0, 400)); out.error = e.message.slice(0, 200); code = 1 } finally {
  out.load1 = +loadavg()[0].toFixed(1)
  if (args.out) { mkdirSync(String(args.out), { recursive: true }); writeFileSync(join(String(args.out), `${args.tag ?? 'run'}-${out.label}-${mapOn ? 'map' : 'alone'}-${Date.now()}.json`), JSON.stringify(out, null, 1)) }
  await ctx?.close().catch(() => {})
}
process.exit(code)
