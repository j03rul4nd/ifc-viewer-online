// node rec.mjs <outDir> <dataset> ; env: SPLAT=1 MODE=stop|preview|record ASPECT=horizontal DUR=16 KEEPIFC=1 MODEL=/x.ifc
import { createRequire } from 'node:module'
const require = createRequire('C:/repo/ifc/.claude/worktrees/agent-a64cb279f3d06be0e/node_modules/')
const { chromium } = require('playwright-core')
import { readdirSync, readFileSync } from 'node:fs'
const OUT = process.argv[2], DS = process.argv[3], BASE = 'http://localhost:5398'
const MODE = process.env.MODE ?? 'record'
const root = `C:/data/reality-capture/pexels/${DS}`
const files = process.env.NOCOLMAP ? [] : [...readdirSync(`${root}/sparse_txt`).map((f) => `sparse_txt/${f}`), ...readdirSync(`${root}/images`).map((f) => `images/${f}`)]
if (process.env.SPLAT) files.push(`splat/${DS}.sog`)
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /splat|reality|ALIGN/i.test(t)) console.log('CONSOLE', t.slice(0, 300)) })
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
await page.route('**/__rc/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname.replace('/__rc/', '')); r.fulfill({ body: readFileSync(`${root}/${p}`) }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto(`${BASE}/?lang=en${process.env.MODEL ? '&model=' + process.env.MODEL : ''}`, { timeout: 400000 })
await sleep(6000)
if (!process.env.MODEL) await page.click('button:has-text("Open viewer")')
await page.waitForFunction(() => { const b = document.querySelector('button[aria-haspopup=menu][aria-label="Capture"]'); return b && !b.disabled }, null, { timeout: 400000 }); await sleep(3000)
await page.click('button:has-text("Add data")'); await page.waitForSelector('[data-testid=add-data-dropzone]')
await page.evaluate(async (files) => {
  const dt = new DataTransfer()
  for (const f of files) { const b = await (await fetch("/__rc/" + f)).blob(); dt.items.add(new File([b], f.split('/').pop())) }
  document.querySelector('[data-testid=add-data-dropzone]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
}, files)
await page.getByText(/cameras|failed/i).first().waitFor({ timeout: 180000 }).catch(() => console.log('NO TOAST')); await sleep(process.env.SPLAT ? 12000 : 3000)
console.log("TOAST", await page.getByText(/cameras|failed/i).first().textContent().catch(() => "-"))
await page.keyboard.press('Escape'); await sleep(500)
if (!process.env.KEEPIFC) {
  await page.click('button[aria-label="Remove model"]'); await sleep(500)
  await page.click('button:has-text("Remove?")').catch(() => {}); await sleep(4000)
}
if (MODE === 'stop') { await page.screenshot({ path: OUT + `/${DS}-stop.png` }); await browser.close(); process.exit(0) }
const cap = page.locator('button[aria-haspopup=menu][aria-label="Capture"]')
await cap.click()
await page.click('[data-testid=cinematic-open]')
await page.waitForSelector('[data-testid=cinematic-canvas]', { timeout: 60000 })
if (process.env.ASPECT === 'horizontal') await page.click('button:has-text("16:9 horizontal")')
if (process.env.DUR) await page.locator('input[type=range]').first().fill(process.env.DUR)
await sleep(1000)
if (MODE === 'preview') { await page.click('[data-testid=cinematic-preview]'); let i = 0; for (const ms of [1500, 2500, 2500, 2500, 2500, 2500, 2500]) { await sleep(ms); await page.locator('[data-testid=cinematic-canvas]').screenshot({ path: `${OUT}/${DS}-pv-${++i}.png` }) }; await browser.close(); process.exit(0) }
const dl = page.waitForEvent('download', { timeout: 1200000 })
await page.click('[data-testid=cinematic-record]')
const d = await dl
await d.saveAs(`${OUT}/${process.env.NAME ?? DS}.mp4`)
console.log('recorded')
await browser.close()
