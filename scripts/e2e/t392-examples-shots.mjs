// Examples gallery: list, open each new example, credit, and (map on) terrain gap.
//   node scripts/e2e/t392-examples-shots.mjs [baseUrl] [outDir]
// Env: ONLY=desktop|mobile, MAP=0 to skip the map pass, EXAMPLES=comma list of ids.
// Needs a DEV server (window.__layerQA is dev-only).
import { chromium, webkit } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const [BASE = 'http://localhost:5192', OUT = 'C:/repo/ifc/.orchestra/tasks/T-392-shots'] = process.argv.slice(2)
const ALL = ['ign-pont-du-gard', 'ign-notre-dame-paris-2023', 'ign-u4-uckange', 'ign-cite-radieuse-marseille', 'pexels-church-orbit', 'pexels-ruins-orbit', 'odm-aukerman']
const LIDAR = ALL.filter((x) => x.startsWith('ign-'))
const pick = (process.env.EXAMPLES ?? ALL.join(',')).split(',')
fs.mkdirSync(OUT, { recursive: true })
const results = []

async function openGallery(page, query = '/?lang=en') {
  await page.goto(BASE + query, { timeout: 240_000 })
  await page.waitForFunction(() => !!window.__layerQA || document.querySelector('button'), null, { timeout: 300_000 })
  await page.getByRole('button', { name: /open an ifc file/i }).first().click().catch(() => {})
  await page.waitForTimeout(2000)
  for (let i = 0; i < 4; i++) {
    const dlg = page.locator('[role="dialog"][aria-label="Open IFC files"]')
    if (!(await dlg.count())) break
    await page.locator('[role="dialog"] button[aria-label]').first().click({ timeout: 5000 }).catch(() => page.keyboard.press('Escape'))
    await page.waitForTimeout(1500)
  }
  const g = page.locator('[data-testid="examples-gallery"]').first()
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press('Escape').catch(() => {})
    await page.evaluate(async () => {
      const m = await import('/src/stores/pointCloudStore.ts')
      m.usePointCloudStore.getState().setPanelOpen(true)
    })
    if (await g.waitFor({ timeout: 60_000 }).then(() => true, () => false)) break
  }
  await g.scrollIntoViewIfNeeded()
  await page.waitForTimeout(1500)
  return g
}

async function run(browserType, label, viewport, mobile) {
  const browser = await browserType.launch({ headless: true, args: browserType === chromium ? ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] : [] })
  const mk = async () => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: mobile ? 2 : 1, hasTouch: mobile })
    const page = await ctx.newPage()
    page.on('pageerror', (e) => console.log(label, 'pageerror:', e.message.slice(0, 160)))
    return { ctx, page }
  }
  // 1. The gallery itself.
  {
    const { ctx, page } = await mk()
    const g = await openGallery(page)
    const info = await page.evaluate(() => {
      const cards = [...document.querySelectorAll('[data-testid^="example-"]')]
      const imgs = [...document.querySelectorAll('[data-testid="examples-gallery"] img')]
      const sc = document.querySelector('[data-testid="examples-scroll"]')
      return {
        cards: cards.map((c) => c.getAttribute('data-testid')),
        minHeight: Math.min(...cards.map((c) => c.getBoundingClientRect().height)),
        coversLoaded: imgs.filter((i) => i.complete && i.naturalWidth > 0).length, imgs: imgs.length,
        groups: [...document.querySelectorAll('[data-testid^="examples-group-"]')].map((x) => x.getAttribute('data-testid')),
        scrollable: sc ? sc.scrollHeight > sc.clientHeight : null,
      }
    })
    console.log(label, 'gallery', JSON.stringify(info))
    results.push({ tag: `${label}-gallery`, info })
    await g.screenshot({ path: path.join(OUT, `${label}-gallery.png`) }).catch(() => {})
    await page.screenshot({ path: path.join(OUT, `${label}-gallery-page.png`) }).catch(() => {})
    await ctx.close()
  }
  // 2. Each example, no IFC: loads, framed, credit shown.
  for (const id of pick) {
    const { ctx, page } = await mk()
    await openGallery(page)
    const splat = !id.startsWith('ign-')
    await page.locator(`[data-testid="example-${id}"]`).click()
    await page.waitForFunction((s) => s ? window.__layerQA.splats().length > 0 : window.__layerQA.clouds().some((x) => x.status === 'ready'), splat, { timeout: 300_000 }).catch(() => console.log(label, id, 'load timeout'))
    await page.waitForTimeout(splat ? 8000 : 9000)
    const measure = await page.evaluate(() => window.__layerQA.measure())
    const clouds = await page.evaluate(() => window.__layerQA.clouds())
    await page.evaluate((s) => {
      const lid = s ? window.__layerQA.splats()[0]?.id : window.__layerQA.clouds()[0]?.id
      if (lid) window.dispatchEvent(new CustomEvent('qa:open-layer', { detail: { kind: s ? 'splat' : 'cloud', id: lid } }))
    }, splat)
    await page.waitForTimeout(2500)
    const credit = await page.waitForFunction(() => /IGN – LiDAR HD|Pexels|OpenDroneMap/.test(document.body.innerText), null, { timeout: 90_000 }).then(() => true, () => false)
    const model = await page.evaluate(() => !!document.querySelector('[data-testid="layer-scan-model"]'))
    const splats = await page.evaluate(() => window.__layerQA.splats())
    console.log(label, id, JSON.stringify({ clouds, splats, measure, credit, model }))
    results.push({ tag: `${label}-${id}`, clouds, splats, measure, credit, model })
    await page.screenshot({ path: path.join(OUT, `${label}-${id}.png`), timeout: 180_000 }).catch(() => {})
    await ctx.close()
  }
  // 3. Map/terrain on (desktop only): LiDAR examples on their real location.
  if (!mobile && process.env.MAP !== '0') {
    for (const id of pick.filter((x) => LIDAR.includes(x))) {
      const { ctx, page } = await mk()
      await openGallery(page)
      await page.locator(`[data-testid="example-${id}"]`).click()
      await page.waitForFunction(() => window.__layerQA.clouds().some((x) => x.status === 'ready'), null, { timeout: 300_000 }).catch(() => console.log(label, id, 'load timeout'))
      await page.waitForTimeout(5000)
      // Map > Terrain > Show on map (no IFC: the scan's own CRS places the map).
      await page.getByRole('button', { name: /^map$/i }).first().click()
      await page.waitForTimeout(2000)
      await page.locator('button', { hasText: 'Real elevation' }).first().click()
      await page.waitForTimeout(1500)
      await page.getByRole('button', { name: /^show on map$/i }).first().click()
      await page.waitForTimeout(3000)
      const ok = page.locator('button:has-text("Enable map")')
      if (await ok.count()) await ok.first().click()
      await page.waitForTimeout(90_000)
      const measure = await page.evaluate(() => window.__layerQA.measure())
      const fit = await page.evaluate(() => window.__terrainFitLog ?? [])
      const mapMode = await page.evaluate(async () => (await import('/src/stores/geoStore.ts')).useGeoStore.getState().mapMode)
      console.log(label, 'map', id, JSON.stringify({ mapMode, measure, fit }))
      results.push({ tag: `${label}-map-${id}`, mapMode, measure, fit })
      await page.screenshot({ path: path.join(OUT, `${label}-map-${id}.png`) }).catch(() => {})
      await ctx.close()
    }
  }
  await browser.close()
}

if (process.env.ONLY !== 'mobile') await run(chromium, 'desktop', { width: 1440, height: 900 }, false)
if (process.env.ONLY !== 'desktop') await run(webkit, 'mobile', { width: 390, height: 844 }, true)
fs.writeFileSync(path.join(OUT, `results-${process.env.ONLY ?? 'all'}.json`), JSON.stringify(results, null, 2))
