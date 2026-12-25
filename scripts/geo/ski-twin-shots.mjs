#!/usr/bin/env node
/**
 * Pictures of the Grandvalira twin (`?scene=grandvalira`) from fixed cameras.
 *   node scripts/geo/ski-twin-shots.mjs --url http://localhost:3397 --out <dir> --tag before [--sites area,soldeu,run,station]
 * Its data is saved in the repo; only relief and map tiles come from the network.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { chromium } from 'playwright-core'

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true])
  return acc
}, []))
/** lat, lon looked at; compass heading; distance and height of the eye, metres. */
const VIEWS = {
  area: { lat: 42.555, lon: 1.69, heading: 0, dist: 9000, up: 5500 },
  soldeu: { lat: 42.5735, lon: 1.668, heading: 180, dist: 1500, up: 700 },
  run: { lat: 42.568, lon: 1.667, heading: 180, dist: 420, up: 170 },
  station: { lat: 42.5762, lon: 1.6675, heading: 200, dist: 160, up: 55 },
}
const OUT = String(args.out ?? '.'); mkdirSync(OUT, { recursive: true })
const W = 1280, H = 720, sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const browser = await chromium.launch({
  headless: true, channel: 'chrome',
  args: ['--enable-gpu', '--ignore-gpu-blocklist', '--use-angle=vulkan', '--enable-features=Vulkan', `--window-size=${W},${H}`],
})
try {
  const page = await (await browser.newContext({ viewport: { width: W, height: H } })).newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message.slice(0, 300)))
  if (args.verbose) page.on('console', (m) => { if (m.type() !== 'log') console.log(m.type(), m.text().slice(0, 300)) })
  await page.goto(`${String(args.url ?? 'http://localhost:3397')}/?scene=grandvalira`, { waitUntil: 'domcontentloaded', timeout: 90_000 })
  // The map's own question comes whenever the app is ready for it: keep answering until it has.
  let asking = true
  void (async () => {
    while (asking) await page.getByRole('button', { name: /^(enable map|activar mapa|activar el mapa)$/i }).first().click({ timeout: 5000 }).catch(() => sleep(500))
  })()
  await page.waitForFunction(() => !!globalThis.__ifcSkiTwin?.twin?.stats, null, { timeout: 120_000 }).catch(async (e) => {
    await page.screenshot({ path: join(OUT, `${args.tag ?? 'twin'}-stuck.jpg`), type: 'jpeg' }); throw e
  })
  asking = false
  await page.addStyleTag({ content: 'body *:not(canvas):not(:has(canvas)){visibility:hidden!important}' })
  for (const name of String(args.sites ?? Object.keys(VIEWS).join()).split(',')) {
    const v = VIEWS[name]
    const look = () => page.evaluate(async (v) => {
      const { host } = globalThis.__ifcSkiTwin; const geo = await host.getGeo(), h = host.splatHost()
      const p = geo.sceneOfLatLon(v.lat, v.lon), a = (v.heading * Math.PI) / 180
      const V = p.constructor, y = geo.groundAtWorld(p.x, p.z) ?? p.y
      h.setView(new V(p.x - Math.sin(a) * v.dist, y + v.up, p.z + Math.cos(a) * v.dist), new V(p.x, y, p.z))
      h.requestRender()
      return globalThis.__ifcSkiTwin.twin.stats
    }, v)
    console.log(name, JSON.stringify(await look()))
    await sleep(7000); await look(); await sleep(2500)
    const file = join(OUT, `${args.tag ?? 'twin'}-${name}.jpg`)
    // The browser's first capture is often one plain colour: take it again.
    for (let i = 0; i < 6; i++) {
      if ((await page.screenshot({ path: file, type: 'jpeg', quality: 88 })).length > 12_000) break
      console.log('BLANK', name); await look(); await sleep(4000)
    }
    console.log(file)
  }
} finally { await browser.close() }
