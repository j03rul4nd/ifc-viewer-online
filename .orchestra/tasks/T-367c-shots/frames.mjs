// node frames.mjs <mp4> <outPrefix> fractions...
import { createRequire } from 'node:module'
const require = createRequire('C:/repo/ifc-latest/node_modules/')
const { chromium } = require('playwright-core')
import { readFileSync } from 'node:fs'
const [mp4, prefix, ...fr] = process.argv.slice(2)
const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true })
const page = await browser.newPage({ viewport: { width: 1200, height: 1000 } })
await page.route('http://x.test/**', (r) => r.request().url().endsWith('.mp4') ? r.fulfill({ body: readFileSync(mp4), contentType: 'video/mp4' }) : r.fulfill({ body: '<body style="margin:0;background:#000"><video id=v muted style="max-height:1000px;max-width:1200px"></video>', contentType: 'text/html' }))
await page.goto('http://x.test/')
await page.evaluate(async () => { const b = await (await fetch('/v.mp4')).blob(); document.getElementById('v').src = URL.createObjectURL(b) })
await page.waitForFunction(() => document.getElementById('v').readyState >= 1)
const dur = await page.evaluate(() => document.getElementById('v').duration)
console.log('duration', dur)
let i = 0
for (const f of fr) {
  await page.evaluate((t) => new Promise((r) => { const v = document.getElementById('v'); v.onseeked = () => r(); v.currentTime = t }), dur * Number(f))
  await page.waitForTimeout(300)
  await page.locator('#v').screenshot({ path: `${prefix}-${++i}.png` })
}
await browser.close()
