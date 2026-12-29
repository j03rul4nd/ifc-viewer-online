#!/usr/bin/env node
/**
 * Before/after pictures of hard streets, with SAVED OpenStreetMap data.
 *
 *   node scripts/geo/city-shots.mjs --url http://localhost:3397 --osm <dir> --out <dir> --tag before
 *     [--sites glories,espanya] [--views bird,mid,street] [--detail simple|detailed|showcase]
 *     [--scene name-in-public/scenes] [--ifc file.ifc[,second.ifc] [--own-place | --ifc-at lat,lon[,degrees[,lift]]]] [--subsurface xray|cut]
 *     [--query "pack=0" (added to the address)] [--without dem5a_png (requests that fail on purpose)] [--catastro <dir>] [--places more-sites.json]
 *     [--look daylight | --looks daylight,night] [--theme light|dark] [--model] [--terrain on|off] [--headed]
 *
 * Every Overpass request is answered from `<osm>/<box>.json` (one download per
 * box, see docs/CITY_STREETS.md), so two versions of the code draw the same data
 * from the same camera and the public service is never asked. Anything outside
 * the saved boxes answers 429, which is what a busy service says. Headless with
 * the real GPU: fine for pictures, never for frame rates (use bench:map).
 */
import { writeFileSync, mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
const BASE = String(args.url ?? 'http://localhost:3397').replace(/\/$/, '')
const OUT = String(args.out ?? '.'); mkdirSync(OUT, { recursive: true })
const OSM = String(args.osm ?? '.')
const TAG = String(args.tag ?? 'shot')
const DETAIL = String(args.detail ?? 'detailed')
const { boxes, sites } = JSON.parse(readFileSync(join(dirname(fileURLToPath(import.meta.url)), 'city-sites.json'), 'utf8'))
// --places: more sites of the same shape, for a place that does not belong in the repository.
if (args.places) { const more = JSON.parse(readFileSync(String(args.places), 'utf8')); Object.assign(boxes, more.boxes); Object.assign(sites, more.sites) }
const wanted = args.sites ? String(args.sites).split(',') : Object.keys(sites)
const views = args.views ? String(args.views).split(',') : ['bird', 'mid', 'street']
// --size 1600x900: the picture; --labels off: no names on it (pages and articles).
const [W, H] = String(args.size ?? '1280x720').split('x').map(Number)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const bodies = new Map()
function answerFor(lat, lon) {
  for (const [name, b] of Object.entries(boxes)) {
    // --slack 3: a model of its own place stands a street away from the box's middle; --ifc-at the same.
    const slack = Number(args.slack ?? (args['ifc-at'] ? 6 : args.scene ? 3 : 1))
    if (Math.abs(b.lat - lat) > 0.0004 * slack || Math.abs(b.lon - lon) > 0.0006 * slack) continue
    const f = join(OSM, `${name}.json`)
    if (!existsSync(f)) return null
    if (!bodies.has(name)) bodies.set(name, readFileSync(f, 'utf8'))
    return bodies.get(name)
  }
  return null
}
async function serveSaved(ctx) {
  // --without: requests that fail on purpose, to compare with and without a source (part of its address).
  if (args.without) await ctx.route(new RegExp(String(args.without)), (route) => route.abort())
  // --catastro: Spain's cadastre from disk; what is not there yet is asked for once, one at a time, and kept.
  if (args.catastro) {
    const dir = String(args.catastro); mkdirSync(dir, { recursive: true })
    let turn = Promise.resolve()
    await ctx.route(/ovc\.catastro\.meh\.es/, async (route) => {
      const u = new URL(route.request().url()), f = join(dir, `${u.searchParams.get('typeNames')}_${u.searchParams.get('bbox')}`.replace(/[^\w.,-]/g, '-') + '.xml')
      if (!existsSync(f)) await (turn = turn.then(async () => {
        const r = await fetch(u, { signal: AbortSignal.timeout(60_000) }), body = Buffer.from(await r.arrayBuffer())
        if (r.ok && body.length > 200) writeFileSync(f, body)
      }).catch(() => {}))
      await route.fulfill(existsSync(f) ? { status: 200, contentType: 'application/x-unknown', headers: { 'access-control-allow-origin': '*' }, body: readFileSync(f) } : { status: 503, headers: { 'access-control-allow-origin': '*' }, body: '' }).catch(() => {})
    })
  }
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, async (route) => {
    const q = decodeURIComponent(route.request().postData() ?? route.request().url()).replace(/\+/g, ' ')
    const m = q.match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/)
    const body = m && answerFor((+m[1] + +m[3]) / 2, (+m[2] + +m[4]) / 2)
    const headers = { 'access-control-allow-origin': '*' }
    if (body) await route.fulfill({ status: 200, contentType: 'application/json', headers, body })
    else await route.fulfill({ status: 429, headers, body: '' })
  })
}
/** Built, committed and unchanged for 1.2 s: status flags alone flip before the last layer lands. */
async function stable(page, ms = 45_000) {
  const t0 = Date.now(); let last = '', since = Date.now()
  for (;;) {
    const now = await page.evaluate(async () => {
      const g = globalThis.__geoSystem
      await g.settled?.()
      let n = 0, v = 0
      g.getContextRoot()?.traverse((o) => { if (o.geometry?.attributes?.position && o.visible) { n++; v += o.geometry.attributes.position.count } })
      // The district joins in one frame at the end of its build: until then nothing here changes.
      const building = globalThis.__geoStore.getState().sceneReport?.phase === 'building' ? 1 : 0
      return `${n}/${v}/${(g.getCityStats?.()?.inFlight ?? 0) + building}`
    })
    if (now !== last) { last = now; since = Date.now() }
    if (Date.now() - since > 1200 && now.endsWith('/0')) return now
    if (Date.now() - t0 > ms) { console.log('not stable', now); return now }
    await sleep(300)
  }
}
async function ready(page, ms = 150_000) {
  const t0 = Date.now()
  for (;;) {
    const s = await page.evaluate(() => {
      const s = globalThis.__geoStore?.getState()
      return s ? { b: s.buildingsStatus, t: s.terrainStatus, ok: !!globalThis.__geoSystem } : null
    }).catch(() => null)
    if (s?.ok && s.b === 'ready' && (s.t === 'ready' || args.terrain === 'off')) return
    if (Date.now() - t0 > ms) throw new Error(`map not ready ${JSON.stringify(s)}`)
    await sleep(300)
  }
}
const browser = await chromium.launch({
  headless: !args.headed, channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', `--use-angle=${args.angle ?? 'vulkan'}`, '--enable-features=Vulkan', `--window-size=${W},${H}`],
})
let failed = 0
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: 1, colorScheme: args.theme === 'dark' ? 'dark' : 'light' })
  await serveSaved(ctx)
  await ctx.addInitScript((d) => { try { localStorage.setItem('ifc-geo-detail:v1', d); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0') } catch {} }, DETAIL)
  const page = await ctx.newPage()
  // Only the canvas: the panels would cover the corners being compared. Magenta behind it: a blank
  // picture in that colour is the app's canvas, a white one the browser's own capture.
  await page.addInitScript(() => addEventListener('DOMContentLoaded', () => {
    const st = document.createElement('style'); st.id = 'shots'; st.textContent = 'html{background:#f0f!important} body.shots{background:none!important} body.shots *:not(canvas):not(:has(canvas)){visibility:hidden!important}'
    document.head.append(st)
  }))
  if (args.verbose) page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)) })
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  const map = args.terrain === 'off' ? 'buildings' : 'terrain,buildings'
  // --ifc: a file from disk instead of the usual model, and shown. It lands on the box's own
  // point; with --own-place it stays where its own georeference says (the box must be there).
  const ifc = args.ifc ? String(args.ifc) : null
  // Several files, comma between them: each stays where it says it is (--own-place).
  const files = ifc ? ifc.split(',') : []
  for (const [i, f] of files.entries()) await ctx.route(`**/models/shot/model${i || ''}.ifc`, (route) => route.fulfill({ status: 200, contentType: 'application/octet-stream', body: readFileSync(f) }))
  // --scene name: a scene of public/scenes with all its models, where they say they are.
  await page.goto(args.scene ? `${BASE}/?scene=/scenes/${args.scene}.scene.json&validate=0&ui=client` : `${BASE}/?model=${ifc ? files.map((_, i) => `/models/shot/model${i || ''}.ifc`).join(',') : '/models/barcelona-catalunya/fonts-bessones.ifc'}&map=${map}&validate=0&ui=client${args.query ? `&${args.query}` : ""}`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: args.scene ? 240_000 : 120_000 })
  await page.waitForFunction(() => !!globalThis.__geoRelocate && !!globalThis.__geoSystem && !!globalThis.__geoStore.getState().placement, null, { timeout: args.scene ? 240_000 : 90_000 })
  console.log('gpu', await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const e = g?.getExtension('WEBGL_debug_renderer_info'); return e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : 'none' }))
  await page.evaluate((show) => { document.body.classList.add('shots'); if (show) return; const v = globalThis.__ifcViewer; for (const id of Object.keys(globalThis.__geoStore.getState().georefByModel)) v.setModelVisible(id, false); globalThis.__geoSystem.setContextSuppression({ enabled: false }) }, !!args.model || !!ifc || !!args.scene)
  if (args.look) await page.evaluate((l) => globalThis.__geoLook(l), String(args.look))
  // --looks a,b: every view once per look, without building the city again.
  // --js file: page code run before each picture, given the look; an array of names in `variants` shoots each.
  const looks = args.looks ? String(args.looks).split(',') : [null]
  const js = args.js ? readFileSync(String(args.js), 'utf8') : ''
  const variants = args.variants ? String(args.variants).split(',') : [null]
  let box = null
  for (const name of wanted.slice().sort((a, b) => sites[a].box.localeCompare(sites[b].box))) {
    const site = sites[name]
    try {
      if (site.box !== box) {
        if (!args['own-place'] && !args.scene) {
          const [lat, lon, rotationDeg, heightOffsetM] = args['ifc-at'] ? String(args['ifc-at']).split(',').map(Number) : [boxes[site.box].lat, boxes[site.box].lon]
          await page.evaluate(([lat, lon, more]) => {
            const st = globalThis.__geoStore
            st.setState({ placement: { ...st.getState().placement, ...more } })
            return globalThis.__geoRelocate(lat, lon)
          }, [lat, lon, { ...(rotationDeg ? { rotationDeg } : {}), ...(heightOffsetM ? { heightOffsetM } : {}) }])
        }
        // A move switches it on again, and the hidden model took a whole shopping centre with it.
        if (!args.model && !ifc && !args.scene) await page.evaluate(() => globalThis.__geoSystem.setContextSuppression({ enabled: false }))
        await ready(page); box = site.box
        if (args.subsurface) await page.evaluate((m) => globalThis.__geoSystem.setSubsurfaceMode(m), String(args.subsurface))
        console.log(site.box, await stable(page), await page.evaluate(() => globalThis.__geoStore.getState().contextDetail))
      }
      for (const v of args.views ? views : site.views ?? views) {
        // `street`: a place and heading of its own, on a carriageway with nothing in front.
        const at = { ...site, ...(v === 'street' ? site.street : {}) }
        const s = await page.evaluate(({ lat, lon }) => {
          const geo = globalThis.__geoSystem, p = geo.sceneOfLatLon(lat, lon)
          return { x: p.x, z: p.z, g: (geo.walkHeightAt ?? geo.groundHeightAt)(p.x, p.z) ?? p.y }
        }, at)
        const c = { bird: { d: 330, up: 0.95 }, mid: { d: 95, up: 0.5 }, street: { d: 26, up: 0 } }[v]
        // `over`: what the views from the air look at is so many metres over the ground.
        // `eye`, `aim`: a street camera higher than a person, and what it looks at, metres over the ground.
        // `heading`: compass degrees the camera looks towards.
        const h = ((at.heading ?? 30) * Math.PI) / 180
        const dist = site.dist?.[v] ?? c.d, up = site.up?.[v] ?? c.up
        // By coordinates, not by the axes of the scene: a model with a bearing of its own turns the map under it.
        const { px, pz } = await page.evaluate(({ lat, lon }) => { const p = globalThis.__geoSystem.sceneOfLatLon(lat, lon); return { px: p.x, pz: p.z } },
          { lat: at.lat - (Math.cos(h) * dist) / 111_320, lon: at.lon - (Math.sin(h) * dist) / (111_320 * Math.cos((at.lat * Math.PI) / 180)) })
        await page.evaluate(({ px, pz, s, up, dist, street, eye, aim, over }) => {
          const geo = globalThis.__geoSystem
          const g = (geo.walkHeightAt ?? geo.groundHeightAt)(px, pz) ?? s.g
          // Never inside a hillside behind the camera.
          const y = street ? g + eye : Math.max(s.g + over + dist * up, g + 3)
          globalThis.__shotCamera = [{ x: px, y, z: pz }, { x: s.x, y: s.g + (street ? aim : over), z: s.z }]
          globalThis.__ifcViewer.setCameraLookAt(...globalThis.__shotCamera, false)
        }, { px, pz, s, up, dist, street: v === 'street', eye: site.eye ?? 1.75, aim: site.aim ?? 1.2, over: site.over ?? 0 })
        await sleep(1500); await stable(page, 12_000); await sleep(700)
        if (args.debug) console.log(JSON.stringify(await page.evaluate(() => { const t = globalThis.__geoTerrain?.(); const d = t?.detailDebug?.(); return { zoom: t?.zoom, slots: d?.slots, painted: d?.painted, wanted: d?.wanted, err: d?.lastError, vis: document.visibilityState, city: globalThis.__geoSystem.getCityStats?.() } })))
        if (args.wait) await sleep(+args.wait)
        if (args.who) console.log(JSON.stringify(await page.evaluate(async (s) => {
          const root = globalThis.__geoSystem.getContextRoot(); let top = root; while (top.parent) top = top.parent
          const out = []
          top.traverseVisible((o) => { if (!o.isMesh || !o.geometry?.attributes?.position) return
            if (!o.geometry.boundingBox && !o.geometry.attributes.position.array) { out.push([o.name, "no array", o.renderOrder]); return } if (!o.geometry.boundingBox) o.geometry.computeBoundingBox(); const b = o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
            if (b.min.x > s.x + 60 || b.max.x < s.x - 60 || b.min.z > s.z + 60 || b.max.z < s.z - 60 || b.max.x - b.min.x > 60000) return
            const m = Array.isArray(o.material) ? o.material[0] : o.material
            out.push([o.name || o.parent?.name || o.type, o.renderOrder, Math.round(b.max.x - b.min.x), +b.min.y.toFixed(1), +b.max.y.toFixed(1), m.type, m.color?.getHexString?.(), m.transparent, m.depthWrite, !!m.map]) })
          return { bg: top.background?.type ?? String(top.background), g: s.g, out } }, s)).replaceAll('],[', '],\n['))
        for (const look of looks) for (const variant of variants) {
          const said = js && await page.evaluate(({ js, variant, look }) => (0, eval)(`(async (variant, look) => {${js}\n})`)(variant, look), { js, variant, look })
          if (said) console.log(variant ?? '', JSON.stringify(said))
          if (look) await page.evaluate((l) => globalThis.__geoLook(l), look)
          if (look || js) { await sleep(1300); await stable(page, 12_000); await sleep(500) }
          if (args.labels === 'off') await page.evaluate(() => { let top = globalThis.__geoSystem.getContextRoot(); while (top.parent) top = top.parent; top.traverse((o) => { if (/^(screen-labels|label-spots)$/.test(o.name)) { o.visible = false; Object.defineProperty(o, 'visible', { get: () => false, set: () => {} }) } }) })
          if (args.labels === 'off') await sleep(300)
          const file = join(OUT, `${[TAG, name, v, look, variant].filter(Boolean).join('-')}.jpg`)
          for (let go = 0; go < 3; go++) {
            const picture = await page.screenshot({ path: file, type: 'jpeg', quality: args.size ? 95 : 88 })
            const glError = () => page.evaluate(() => [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]?.getContext('webgl2')?.getError())
            if (picture.length > 9000) { if (args.verbose) console.log('gl error', await glError()); break }
            writeFileSync(file.replace('.jpg', '-blank.jpg'), picture)
            // One plain colour. Say why: a machine short of graphics memory takes the context away.
            console.log('BLANK', file, JSON.stringify(await page.evaluate(() => {
              const c = [...document.querySelectorAll('canvas')].sort((a, b) => b.width * b.height - a.width * a.height)[0]
              const gl = c?.getContext('webgl2'), cam = globalThis.__ifcViewer?.getCameraState?.()
              return { size: c && [c.width, c.height], lost: gl?.isContextLost(), error: gl?.isContextLost() ? null : gl?.getError(), seen: document.visibilityState, cam }
            })))
            // Is it the app's picture or only the browser's capture of it? If only that, the app's own is good.
            const own = Buffer.from(await page.evaluate(async () => {
              const im = new Image(); im.src = globalThis.__ifcViewer.takeSnapshot(1, { annotations: false }); await im.decode()
              const c = Object.assign(document.createElement('canvas'), { width: im.width, height: im.height })
              c.getContext('2d').drawImage(im, 0, 0)
              return c.toDataURL('image/jpeg', 0.9).split(',')[1]
            }), 'base64')
            console.log('  own snapshot', own.length)
            if (own.length > 20000) { writeFileSync(file, own); break }
            await sleep(4000); await stable(page, 12_000)
          }
          console.log(file)
        }
      }
    } catch (e) { failed++; console.error('FAILED', name, e.message.slice(0, 300)); box = null }
  }
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
