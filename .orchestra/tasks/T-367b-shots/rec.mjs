// node rec.mjs <outDir> <dataset> [label]
import { createRequire } from 'node:module'
const require = createRequire('C:/repo/ifc-latest/node_modules/')
const { chromium } = require('playwright-core')
import { readdirSync, readFileSync } from 'node:fs'
const OUT = process.argv[2], DS = process.argv[3], BASE = 'http://localhost:5397'
const root = `C:/data/reality-capture/pexels/${DS}`
const files = [...readdirSync(`${root}/sparse_txt`).map((f) => `sparse_txt/${f}`), ...readdirSync(`${root}/images`).map((f) => `images/${f}`)]
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--enable-gpu'] })
const ctx = await browser.newContext({ viewport: { width: 1366, height: 900 }, acceptDownloads: true, serviceWorkers: 'block' })
const page = await ctx.newPage()
page.on('pageerror', (e) => console.log('PAGE ERROR', e.message))
page.on('console', (m) => { if (m.type() !== 'debug' && !m.text().includes('i18n')) console.log('CONSOLE', m.text().slice(0, 2000)) })
await page.route('**/__rc/**', (r) => { const p = decodeURIComponent(new URL(r.request().url()).pathname.replace('/__rc/', '')); r.fulfill({ body: readFileSync(`${root}/${p}`) }) })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
await page.goto(`${BASE}/?lang=en&model=/HelloWorld.ifc`, { waitUntil: 'commit', timeout: 400000 })
await page.waitForFunction(() => { const b = document.querySelector('button[aria-haspopup=menu][aria-label="Capture"]'); return b && !b.disabled }, null, { timeout: 400000 })
await sleep(4000)
// Remove the IFC so the clip is reality-only (best effort).
if (process.env.PLAIN) await page.evaluate(() => { window.__plain = true })
await page.click('button:has-text("Add data")'); await page.waitForSelector('[data-testid=add-data-dropzone]')
await page.evaluate(async (files) => {
  const dt = new DataTransfer()
  for (const f of files) { const b = await (await fetch("/__rc/" + f)).blob(); if (f.endsWith(".txt")) console.log("SIZE", f, b.size); dt.items.add(new File([b], f.split('/').pop())) }
  document.querySelector('[data-testid=add-data-dropzone]').dispatchEvent(new DragEvent('drop', { dataTransfer: dt, bubbles: true, cancelable: true }))
}, files)
await page.getByText(/cameras|failed/i).first().waitFor({ timeout: 180000 }).catch(() => console.log('NO TOAST')); await sleep(3000)
console.log("TOAST", await page.getByText(/cameras|failed/i).first().textContent().catch(() => "-"))
console.log("DBG", await page.evaluate(() => { const l = window.__rl()[0]; const B = (o) => { const b = new l.subject.constructor === Object ? null : null; return null }; const T = l.object.parent; const pts = l.points.object; pts.geometry.computeBoundingSphere(); const bs = pts.geometry.boundingSphere; const c = l.capture.poses.map(p => p.position); return JSON.stringify({ w: l.subjectBounds(), mw: l.object.matrixWorld.elements.map(x=>+x.toFixed(3)), par: T && T.type, ps: [bs.center, bs.radius], c0: c[0], cN: c[c.length-1], pv: pts.visible, mat: [pts.material.size, pts.material.opacity, pts.material.visible] }) }))
if (process.env.STOP) { await page.screenshot({ path: OUT + "/dbg.png" }); await browser.close(); process.exit(0) }
await page.click('button[aria-haspopup=menu][aria-label="Capture"]')
await page.click('[data-testid=cinematic-open]')
await page.waitForSelector('[data-testid=cinematic-canvas]', { timeout: 60000 })
if (process.env.STOP2) { await page.click("[data-testid=cinematic-preview]"); for (const ms of [1000, 3000, 3000, 3000]) { await sleep(ms); await page.locator("[data-testid=cinematic-canvas]").screenshot({ path: OUT + "/pv" + Date.now() % 100000 + ".png" }) }; await page.screenshot({ path: OUT + "/full.png" }); await browser.close(); process.exit(0) }
const dl = page.waitForEvent('download', { timeout: 900000 })
await page.click('[data-testid=cinematic-record]')
const d = await dl
await d.saveAs(`${OUT}/${DS}.mp4`)
console.log('recorded', DS)
await browser.close()
