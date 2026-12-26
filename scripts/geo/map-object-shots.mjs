#!/usr/bin/env node
/**
 * Pictures of the card of a map object, with SAVED OpenStreetMap data and the app's own panels.
 *
 *   node scripts/geo/map-object-shots.mjs --url http://localhost:3398 --osm <dir> --out <dir> --tag before
 *     --sites espanya-bldg,espanya-road [--theme light|dark|both] [--phone] [--mode client] [--time]
 *
 * Each site is a camera on a box of city-sites.json and a point of the map to press.
 * The press is a real one (mouse, or a finger with --phone), at the pixel where that
 * point is drawn. Requests outside the saved boxes answer 429, as in city-shots.mjs.
 */
import { mkdirSync, readFileSync, existsSync } from 'node:fs'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
const HERE = dirname(fileURLToPath(import.meta.url))
const BASE = String(args.url ?? 'http://localhost:3397').replace(/\/$/, '')
const OUT = String(args.out ?? '.'); mkdirSync(OUT, { recursive: true })
const OSM = String(args.osm ?? '.'), TAG = String(args.tag ?? 'shot')
const { boxes } = JSON.parse(readFileSync(join(HERE, 'city-sites.json'), 'utf8'))
const sites = JSON.parse(readFileSync(join(HERE, 'map-object-sites.json'), 'utf8'))
const wanted = args.sites ? String(args.sites).split(',') : Object.keys(sites)
const PHONE = !!args.phone
const [W, H] = PHONE ? [390, 844] : [1280, 800]
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

function answerFor(lat, lon) {
  for (const [name, b] of Object.entries(boxes)) {
    if (Math.abs(b.lat - lat) > 0.0004 || Math.abs(b.lon - lon) > 0.0006) continue
    const f = join(OSM, `${name}.json`)
    return existsSync(f) ? readFileSync(f, 'utf8') : null
  }
  return null
}
const browser = await chromium.launch({
  headless: true, channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', `--window-size=${W},${H}`],
})
let failed = 0
try {
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: PHONE ? 2 : 1, hasTouch: PHONE, isMobile: PHONE,
    colorScheme: args.theme === 'dark' ? 'dark' : 'light', locale: String(args.lang ?? 'en') })
  await ctx.route(/overpass|api\.openstreetmap\.org\/api\/0\.6\/map/, async (route) => {
    const q = decodeURIComponent(route.request().postData() ?? route.request().url()).replace(/\+/g, ' ')
    const m = q.match(/\((-?[\d.]+),(-?[\d.]+),(-?[\d.]+),(-?[\d.]+)\)/)
    const body = m && answerFor((+m[1] + +m[3]) / 2, (+m[2] + +m[4]) / 2)
    const headers = { 'access-control-allow-origin': '*' }
    await route.fulfill(body ? { status: 200, contentType: 'application/json', headers, body } : { status: 429, headers, body: '' })
  })
  await ctx.addInitScript(({ theme, lang }) => { try {
    localStorage.setItem('ifc-geo-detail:v1', 'detailed'); localStorage.setItem('ifc-geo-adaptive-quality:v1', '0')
    localStorage.setItem('ifc-viewer-theme', theme); localStorage.setItem('i18nextLng', lang)
  } catch { /* private */ } }, { theme: args.theme === 'dark' ? 'dark' : 'light', lang: String(args.lang ?? 'en') })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  if (args.verbose) page.on('console', (m) => { if (m.type() === 'error') console.log('console:', m.text().slice(0, 300)) })
  await page.goto(`${BASE}/?model=/models/barcelona-catalunya/fonts-bessones.ifc&map=terrain,buildings&validate=0&lang=${args.lang ?? 'en'}&theme=${args.theme === 'dark' ? 'dark' : 'light'}${args.mode === 'client' ? '&ui=client' : ''}`, { waitUntil: 'domcontentloaded', timeout: 240_000 })
  await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 120_000 })
  await page.waitForFunction(() => !!globalThis.__geoRelocate && !!globalThis.__geoSystem && !!globalThis.__geoStore.getState().placement, null, { timeout: 90_000 })
  let box = null
  for (const name of wanted) {
    const s = sites[name]
    try {
      if (s.box !== box) {
        await page.evaluate(([lat, lon]) => globalThis.__geoRelocate(lat, lon), [boxes[s.box].lat, boxes[s.box].lon])
        await page.waitForFunction(() => { const g = globalThis.__geoStore.getState(); return g.buildingsStatus === 'ready' && g.terrainStatus === 'ready' && g.sceneReport?.phase !== 'building' }, null, { timeout: 150_000, polling: 500 })
        await page.evaluate(() => globalThis.__geoSystem.settled()); await sleep(4000); box = s.box
        // The model stands on this ground, and what the app's own start puts over the view goes.
        const lift = await page.evaluate(() => {
          const v = globalThis.__ifcViewer, b = v.getModelBounds()
          return (globalThis.__geoSystem.walkHeightAt(b.center.x, b.center.z) ?? 0) - (b.center.y - b.size.y / 2)
        })
        if (Math.abs(lift) > 0.5) {
          await page.evaluate(async ([up, lat, lon]) => {
            const s = globalThis.__geoStore.getState(); s.setPlacement({ ...s.placement, heightOffsetM: (s.placement.heightOffsetM ?? 0) + up })
            await globalThis.__geoRelocate(lat, lon)
          }, [lift, boxes[s.box].lat, boxes[s.box].lon])
          await page.waitForFunction(() => { const g = globalThis.__geoStore.getState(); return g.buildingsStatus === 'ready' && g.sceneReport?.phase !== 'building' }, null, { timeout: 150_000, polling: 500 })
          await page.evaluate(() => globalThis.__geoSystem.settled()); await sleep(2500)
        }
        await page.evaluate(() => globalThis.__geoStore.getState().setPanelOpen(false))
        for (const n of [/^(not for this project|no para este proyecto)$/i, /^(collapse panel|contraer panel)$/i]) await page.getByRole('button', { name: n }).first().click({ timeout: 800 }).catch(() => {})
      }
      await page.keyboard.press('Escape')
      const at = await page.evaluate(async (s) => {
        const geo = globalThis.__geoSystem, p = geo.sceneOfLatLon(s.lat, s.lon)
        const g = geo.walkHeightAt(p.x, p.z) ?? p.y, h = (s.heading * Math.PI) / 180
        const px = p.x - Math.sin(h) * s.dist, pz = p.z + Math.cos(h) * s.dist
        const y = Math.max(g + s.dist * s.up, (geo.walkHeightAt(px, pz) ?? g) + 3)
        globalThis.__ifcViewer.setCameraLookAt({ x: px, y, z: pz }, { x: p.x, y: g, z: p.z }, false)
      }, s)
      await sleep(3000)
      const c = await page.evaluate(() => { const r = globalThis.__ifcViewer.getCanvas().getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height } })
      const [fx, fy] = s.press ?? [0.5, 0.5]
      const x = c.x + c.w * fx, y = c.y + c.h * fy
      if (args.events) await page.evaluate(() => {
        const seen = globalThis.__presses = [], canvas = globalThis.__ifcViewer.getCanvas()
        for (const k of ['pointerdown', 'pointerup', 'pointercancel', 'click', 'contextmenu']) window.addEventListener(k, (e) => {
          seen.push([k, e.pointerType, Math.round(e.timeStamp), Math.round(e.clientX), Math.round(e.clientY), e.target === canvas ? 'canvas' : `${e.target.tagName}.${String(e.target.className).slice(0, 60)}`])
          if (k === 'click') void globalThis.__ifcViewer.lastPress().then((w) => seen.push(['press', w]))
        }, true)
      })
      if (!s.nopress) { if (PHONE) await page.touchscreen.tap(x, y); else await page.mouse.click(x, y) }
      await sleep(1600)
      // What the app's own start puts over the view is not what is judged here.
      // Two points of a distance, as fractions of the view: is the pointer drawn to the map's own lines?
      if (s.measure) {
        await page.evaluate(() => globalThis.__ifcViewer.getMeasure().setTool('distance'))
        for (const [mx, my] of s.measure) {
          await page.mouse.move(c.x + c.w * mx - 6, c.y + c.h * my); await page.mouse.move(c.x + c.w * mx, c.y + c.h * my, { steps: 4 }); await sleep(500)
          console.log(name, 'snap', JSON.stringify(await page.evaluate(() => { const h = globalThis.__ifcViewer.getMeasure().getHover(); return h && { kind: h.kind ?? h.snap ?? Object.keys(h) } })))
          await page.mouse.click(c.x + c.w * mx, c.y + c.h * my); await sleep(500)
        }
        console.log(name, 'still no card', await page.evaluate(() => !document.querySelector('[data-testid="map-object-card"]')))
      }
      if (s.act) { await page.evaluate(s.act); await sleep(1500); await page.evaluate(() => globalThis.__geoSystem.settled()); await sleep(s.wait ?? 1500) }
      if (args.probe) console.log(name, 'probe', JSON.stringify(await page.evaluate(readFileSync(String(args.probe), 'utf8'))))
      if (args.events) console.log(name, 'events', JSON.stringify(await page.evaluate(() => globalThis.__presses)))
      if (args.time) console.log(name, JSON.stringify(await page.evaluate(() => globalThis.__geoSystem.objects?.()?.timings?.() ?? null)))
      console.log(name, JSON.stringify(await page.evaluate(() => document.querySelector('[data-testid="map-object-card"]')?.innerText.replace(/\n+/g, ' | ').slice(0, 900) ?? 'no card')))
      for (const theme of args.theme === 'both' ? ['light', 'dark'] : [args.theme === 'dark' ? 'dark' : 'light']) {
        await page.evaluate((v) => document.documentElement.setAttribute('data-theme', v), theme)
        await sleep(300)
        const file = join(OUT, `${[TAG, name, theme === 'dark' ? 'dark' : null, PHONE ? 'phone' : null, args.mode === 'client' ? 'client' : null, args.lang].filter(Boolean).join('-')}.jpg`)
        await page.screenshot({ path: file, type: 'jpeg', quality: 90 })
        console.log(file)
      }
    } catch (e) { failed++; console.error('FAILED', name, e.message.slice(0, 300)); box = null }
  }
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
