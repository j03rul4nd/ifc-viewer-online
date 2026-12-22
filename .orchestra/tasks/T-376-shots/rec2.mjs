// node rec2.mjs <out.mp4|dir for MODE=stop> ; env: IFC=<abs path> FILES=<abs,abs> TEMPLATE=bimOverlay DUR=10 MODE=record|stop|preview WAIT=ms
import { createRequire } from 'node:module'
const require = createRequire('C:/repo/ifc/.claude/worktrees/agent-a64cb279f3d06be0e/node_modules/')
const { chromium } = require('playwright-core')
import { readFileSync } from 'node:fs'
const OUT = process.argv[2], BASE = 'http://localhost:5398', MODE = process.env.MODE ?? 'record'
const files = (process.env.FILES ?? '').split(',').filter(Boolean)
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.on('console', (m) => { const t = m.text(); if (m.type() === 'error' || /splat|point|laz|cloud/i.test(t)) console.log('CONSOLE', t.slice(0, 200)) })
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
const byName = new Map([...files, process.env.IFC].filter(Boolean).map((f) => [f.split(/[\\/]/).pop(), f]))
await page.route((u) => u.pathname.startsWith('/__rc/'), (r) => { const n = decodeURIComponent(new URL(r.request().url()).pathname.split('/').pop()); byName.has(n) ? r.fulfill({ body: readFileSync(byName.get(n)) }) : r.fulfill({ status: 404, body: '' }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const ifcName = process.env.IFC.split(/[\\/]/).pop()
await page.goto(`${BASE}/?lang=en&model=/__rc/${ifcName}`, { timeout: 400000 })
await page.waitForFunction(() => { const b = document.querySelector('button[aria-haspopup=menu][aria-label="Capture"]'); return b && !b.disabled }, null, { timeout: 400000 }); await sleep(4000)
if (files.length) {
  await page.click('button:has-text("Add data")'); await page.waitForSelector('[data-testid=add-data-dropzone]')
  await page.evaluate(async (names) => {
    const dt = new DataTransfer()
    for (const n of names) { const b = await (await fetch('/__rc/' + n)).blob(); dt.items.add(new File([b], n)) }
    document.querySelector('[data-testid=add-data-dropzone]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
  }, files.map((f) => f.split(/[\\/]/).pop()))
  await sleep(Number(process.env.WAIT ?? 20000))
  if (!process.env.NOESC) { await page.keyboard.press('Escape'); await sleep(500) }
}
if (MODE === 'stop') { await page.screenshot({ path: OUT }); await browser.close(); process.exit(0) }
await page.click('button[aria-haspopup=menu][aria-label="Capture"]')
await page.click('[data-testid=cinematic-open]')
await page.waitForSelector('[data-testid=cinematic-canvas]', { timeout: 60000 })
await page.click(`[data-testid=cinematic-template-${process.env.TEMPLATE ?? 'bimOverlay'}]`)
await page.click('button:has-text("16:9 horizontal")')
await page.locator('input[type=range]').first().fill(process.env.DUR ?? '10')
await sleep(1500)
if (MODE === 'preview') { await page.click('[data-testid=cinematic-preview]'); let i = 0; for (const ms of [1500, 2500, 2500, 2500]) { await sleep(ms); await page.locator('[data-testid=cinematic-canvas]').screenshot({ path: `${OUT}-pv-${++i}.png` }) }; await browser.close(); process.exit(0) }
const dl = page.waitForEvent('download', { timeout: 1200000 })
await page.click('[data-testid=cinematic-record]')
await (await dl).saveAs(OUT)
console.log('recorded')
await browser.close()
