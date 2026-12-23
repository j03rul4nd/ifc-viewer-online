// Takes the "model view" picture the sample mails use: Hotel Vela (architecture
// + structure) in the viewer, canvas only, 1280x600 JPEG.
//   node scripts/mail/capture-model-view.mjs [http://localhost:3417]
// Needs the dev server running. CHROME_EXE overrides the browser.
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const require = createRequire(join(process.cwd(), 'package.json'))
const { chromium } = require('playwright-core')
const BASE = process.argv[2] ?? 'http://localhost:3417'
const EXE = process.env.CHROME_EXE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const OUT = resolve('public/images/mail/model-view-hotel-vela.jpg')
const H = '/models/hotel-vela/'
const models = [`${H}BCN-IVO-ZZ-XX-M3-A-0002.ifc`, `${H}BCN-IVO-ZZ-XX-M3-S-0002.ifc`]

const browser = await chromium.launch({ executablePath: EXE, headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })
const ctx = await browser.newContext({ viewport: { width: 1600, height: 900 }, colorScheme: 'light', deviceScaleFactor: 1 })
await ctx.addInitScript(() => { try { localStorage.setItem('theme', 'light'); localStorage.setItem('ifc-theme', 'light') } catch { /* private mode */ } })
const page = await ctx.newPage()
await page.goto(`${BASE}/?${models.map((m) => `model=${encodeURIComponent(m)}`).join('&')}&lang=es&validate=0`, { timeout: 240_000 })
await page.waitForTimeout(5000)
await page.waitForFunction(() => !/Elapsed \d|Transcurrido \d/.test(document.body.innerText), null, { timeout: 300_000, polling: 1000 })
await page.waitForTimeout(8000)
// Hide every panel and button over the 3D view.
await page.evaluate(() => {
  const c = document.querySelector('canvas')
  const keep = new Set(); for (let e = c; e; e = e.parentElement) keep.add(e)
  for (const el of document.querySelectorAll('body *')) if (!keep.has(el) && !el.contains(c)) el.style.visibility = 'hidden'
})
await page.waitForTimeout(500)
const canvas = page.locator('canvas').first()
const box = await canvas.boundingBox()
if (!box) throw new Error('no canvas')
// Centre a 1280x600 crop on the canvas; nothing but the model.
const w = Math.min(1280, box.width), h = Math.min(600, box.height)
await page.screenshot({ path: OUT, type: 'jpeg', quality: 82, clip: { x: box.x + (box.width - w) / 2, y: box.y + (box.height - h) / 2, width: w, height: h } })
console.log(`${OUT} ${w}x${h}`)
await browser.close()
