// Official LiDAR offer: card on a Barcelona IFC, then crop a real ICGC tile around it.
//   node scripts/e2e/lidar-offer-shots.mjs [baseUrl] [outDir] [laz]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const [BASE = 'http://localhost:5199', OUT = '.orchestra/tasks/T-382-shots', LAZ = 'C:/data/reality-capture/pnoa/barcelona-torre-glories/lidar-territorial-full1km432583.laz'] = process.argv.slice(2)
const MODEL = '/tests/fixtures/lidar/glories-test.ifc'
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })

for (const [name, viewport, load] of [['desktop', { width: 1440, height: 900 }, true], ['mobile', { width: 375, height: 812 }, false]]) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: name === 'mobile' ? 2 : 1, isMobile: name === 'mobile', hasTouch: name === 'mobile' })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message))
  page.on('console', (m) => { if (/lidar|crop/i.test(m.text())) console.log('console:', m.text()) })
  await page.goto(`${BASE}/?model=${encodeURIComponent(MODEL)}&lang=en&validate=0`, { timeout: 240_000 })
  const card = page.locator('[data-testid="lidar-offer"]')
  await card.waitFor({ timeout: 240_000 }).catch(() => {})
  console.log(name, 'card:', await card.count(), (await card.innerText().catch(() => '')).replace(/\n/g, ' | '))
  await page.waitForTimeout(1500)
  await page.screenshot({ path: path.join(OUT, `${name}-offer.png`) })
  if (load && !process.env.NOLOAD && await card.count()) {
    const t0 = Date.now()
    await card.locator('input[type="file"]').setInputFiles(LAZ)
    await card.waitFor({ state: 'detached', timeout: 600_000 }).catch(() => {})
    console.log(name, 'crop+load seconds:', Math.round((Date.now() - t0) / 1000))
    await page.waitForTimeout(8000)
    await page.screenshot({ path: path.join(OUT, `${name}-loaded.png`) })
  }
  await ctx.close()
}
await browser.close()
