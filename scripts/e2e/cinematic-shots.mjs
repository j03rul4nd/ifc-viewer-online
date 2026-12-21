// Drone-reveal preview shots + a 9:16 recording.  npx vite --port 5397 & node scripts/e2e/cinematic-shots.mjs <outDir> [baseUrl]
import { chromium } from 'playwright-core'
import { writeFileSync } from 'node:fs'
const OUT = process.argv[2], BASE = process.argv[3]
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto(`${BASE}/?lang=en&model=/Ifc2x3_Duplex_Architecture.ifc`, { waitUntil: 'commit', timeout: 400000 })
await page.waitForFunction(() => document.querySelector('canvas'), null, { timeout: 400000 })
await page.waitForFunction(() => { const b = document.querySelector('button[aria-haspopup=menu][aria-label="Capture"]'); return b && !b.disabled }, null, { timeout: 400000 })
await sleep(8000)
await page.click('button[aria-haspopup=menu][aria-label="Capture"]')
await page.click('[data-testid=cinematic-open]')
await page.waitForSelector('[data-testid=cinematic-canvas]', { timeout: 60000 })
await page.fill('[data-testid=cinematic-title]', 'Result')
await page.click('[data-testid=cinematic-preview]')
const canvas = page.locator('[data-testid=cinematic-canvas]')
const t0 = Date.now()
for (const [name, at] of [['1-closed-vignette', 1200], ['2-orbit-open', 6500], ['3-push-in', 10500], ['4-island-title', 15400]]) {
  const wait = at - (Date.now() - t0); if (wait > 0) await sleep(wait)
  await canvas.screenshot({ path: `${OUT}/${name}.png` })
  console.log('shot', name, await page.textContent('[data-testid=cinematic-progress]').catch(() => 'done'))
}
await page.waitForSelector('[data-testid=cinematic-record]', { timeout: 120000 })
const dl = page.waitForEvent('download', { timeout: 600000 })
await page.click('[data-testid=cinematic-record]')
const d = await dl
await d.saveAs(`${OUT}/${d.suggestedFilename()}`)
console.log('recorded', d.suggestedFilename())
await browser.close()
