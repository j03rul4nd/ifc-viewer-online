import { createRequire } from 'node:module'
const require = createRequire('C:/repo/ifc-latest/node_modules/')
const { chromium } = require('playwright-core')
import { readdirSync, readFileSync } from 'node:fs'
const OUT = process.argv[2], DS = process.argv[3], BASE = 'http://localhost:5411'
const root = `C:/data/reality-capture/pexels/${DS}`
const files = [...readdirSync(`${root}/sparse_txt`).map((f) => `sparse_txt/${f}`), ...readdirSync(`${root}/images`).map((f) => `images/${f}`)]
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning') console.log('CONSOLE', m.text().slice(0, 300)) })
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
await page.route('**/__rc/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname.replace('/__rc/', '')); r.fulfill({ body: readFileSync(`${root}/${p}`) }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto(`${BASE}/?lang=en`, { timeout: 400000 })
await sleep(6000)
await page.click('button:has-text("Open viewer")')
await page.waitForSelector('button[aria-label="Remove model"]', { timeout: 400000 }); await sleep(3000)
await page.click('button:has-text("Add data")'); await page.waitForSelector('[data-testid=add-data-dropzone]')
await page.evaluate(async (files) => {
  const dt = new DataTransfer()
  for (const f of files) { const b = await (await fetch("/__rc/" + f)).blob(); dt.items.add(new File([b], f.split('/').pop())) }
  document.querySelector('[data-testid=add-data-dropzone]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
}, files)
await page.getByText(/cameras|failed/i).first().waitFor({ timeout: 180000 }).catch(() => console.log('NO TOAST')); await sleep(3000)
console.log("TOAST", await page.getByText(/cameras|failed/i).first().textContent().catch(() => "-"))
await page.keyboard.press('Escape'); await sleep(500)
// Remove the IFC: clip must be reality-only.
await page.click('button[aria-label="Remove model"]'); await sleep(500)
await page.click('button:has-text("Remove?")').catch(() => {}); await sleep(4000)
console.log('models left', await page.locator('button[aria-label="Remove model"]').count())
const cap = page.locator('button[aria-haspopup=menu][aria-label="Capture"]')
console.log('capture enabled', await cap.isEnabled())
await page.screenshot({ path: OUT + '/after-remove.png' })
await cap.click()
await page.click('[data-testid=cinematic-open]')
await page.waitForSelector('[data-testid=cinematic-canvas]', { timeout: 60000 })
if (process.env.PREVIEW) { await page.click('[data-testid=cinematic-preview]'); let i = 0; for (const ms of [1500, 3500, 3500, 3500]) { await sleep(ms); await page.locator('[data-testid=cinematic-canvas]').screenshot({ path: `${OUT}/frame-${++i}.png` }) }; await browser.close(); process.exit(0) }
const dl = page.waitForEvent('download', { timeout: 900000 })
await page.click('[data-testid=cinematic-record]')
if (process.env.RECDBGX) { for (let i = 0; i < 4; i++) { await sleep(30000); await page.screenshot({ path: `${OUT}/rec-${i}.png` }); console.log('BODY', (await page.locator('[role=dialog]').first().innerText().catch(() => '-')).slice(0, 400).replace(/\n/g, ' | ')) } await browser.close(); process.exit(0) }
const d = await dl
await d.saveAs(`${OUT}/${DS}.mp4`)
console.log('recorded')
await browser.close()
