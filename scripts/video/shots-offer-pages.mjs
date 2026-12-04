// Screenshots of the offer pages (T-373) in EN/DE/ES, desktop and phone, from
// a static server on public/ (python -m http.server 3374 in public/).
// Usage: node scripts/video/shots-offer-pages.mjs
import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'

const EXE = process.env.CHROME_EXE || 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const BASE = process.env.BASE || 'http://127.0.0.1:3374'
const OUT = '.orchestra/tasks/T-373-shots'
mkdirSync(OUT, { recursive: true })
const PAGES = [
  ['delivery-en', '/ifc-delivery-control/'], ['delivery-de', '/de/ifc-lieferkontrolle/'], ['delivery-es', '/es/control-entregas-ifc/'],
  ['report-en', '/ifc-compliance-report/'], ['report-de', '/de/ifc-pruefbericht/'], ['report-es', '/es/certificado-ifc/'],
  ['contractors-es', '/es/para-constructoras/'], ['engineering-de', '/de/fuer-ingenieurbueros/'],
]
const browser = await chromium.launch({ executablePath: EXE, headless: true })
let problems = 0
for (const [vp, size, mobile] of [['desktop', { width: 1366, height: 900 }, false], ['mobile', { width: 390, height: 844 }, true]]) {
  const ctx = await browser.newContext({ viewport: size, deviceScaleFactor: 1, isMobile: mobile, hasTouch: mobile })
  for (const [name, path] of PAGES) {
    const page = await ctx.newPage()
    const errs = []
    page.on('pageerror', (e) => errs.push(e.message))
    page.on('console', (m) => { if (m.type() === 'error' && !/fonts|favicon|posthog|404/i.test(m.text())) errs.push(m.text()) })
    await page.goto(BASE + path, { waitUntil: 'load' })
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)
    await page.screenshot({ path: `${OUT}/${name}-${vp}.png` })
    if (name.startsWith('delivery')) {
      await page.locator('#roi').scrollIntoViewIfNeeded()
      await page.fill('#roi-models', '30')
      await page.waitForTimeout(1200)
      const out = await page.evaluate(() => [...document.querySelectorAll('.roi-out dd')].map((d) => d.textContent))
      const ev = await page.evaluate(() => (window.__offerEvents || []).map((e) => e.event))
      console.log(name, vp, 'roi', out.join(' | '), 'events', ev.join(','))
      await page.locator('#roi').screenshot({ path: `${OUT}/${name}-${vp}-roi.png` })
      await page.locator('.stepper [role=tab]').nth(2).click()
      await page.locator('.stepper').screenshot({ path: `${OUT}/${name}-${vp}-steps.png` })
      await page.locator('figure.video').screenshot({ path: `${OUT}/${name}-${vp}-video.png` })
    }
    console.log(name, vp, 'overflow', overflow, errs.length ? 'ERRORS ' + errs.join(' / ') : 'ok')
    if (overflow > 0 || errs.length) problems++
    await page.close()
  }
  await ctx.close()
}
await browser.close()
console.log('problems', problems)
