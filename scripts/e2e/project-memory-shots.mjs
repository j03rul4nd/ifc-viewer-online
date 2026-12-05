// Project memory (T-392b): validate v4 then v5 of the same model in one
// browser profile; the panel shows the trend and, once, the sign-in offer.
//   node scripts/e2e/project-memory-shots.mjs [baseUrl] [outDir]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'

const [BASE = 'http://localhost:3391', OUT = '.orchestra/tasks/T-393-shots'] = process.argv.slice(2)
const SRC = 'tests/fixtures/revision/F8'
const NAME = 'BCN-IVO-ZZ-XX-M3-A-0001'
fs.mkdirSync(OUT, { recursive: true })
const tmp = path.join(SRC, 'pm-tmp'); fs.mkdirSync(tmp, { recursive: true })
const v4 = path.join(tmp, `${NAME}_v4.ifc`)
const v5 = path.join(tmp, `${NAME}_v5.ifc`)
fs.copyFileSync(path.join(SRC, 'a', `${NAME}.ifc`), v4)
fs.copyFileSync(path.join(SRC, 'b', `${NAME}.ifc`), v5)

const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: !process.env.HEADED, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })

async function open(page, file) {
  await page.goto(`${BASE}/?lang=en&model=${encodeURIComponent("/" + file.split(path.sep).join('/'))}`, { timeout: 240_000 })
}

const memText = (page) => page.locator('[data-testid="project-memory"]').first().innerText({ timeout: 2000 }).catch(() => '')

for (const [theme, viewport] of [['dark', { width: 1440, height: 900 }], ['light', { width: 1440, height: 900 }], ['dark', { width: 390, height: 844 }]]) {
  const tag = `${theme}-${viewport.width}`
  const ctx = await browser.newContext({ viewport, colorScheme: theme, isMobile: viewport.width < 500, hasTouch: viewport.width < 500 })
  await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('ifc-theme', t) } catch { /* */ } window.__phMock = [] }, theme)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message))
  await open(page, v4)
  await page.locator('[data-testid="project-memory"]').first().waitFor({ timeout: 240_000 }).catch(() => {})
  console.log(tag, 'after v4:', (await memText(page)).replace(/\n/g, ' | '))
  await page.screenshot({ path: path.join(OUT, `v4-${tag}.png`) })
  // Second version, same profile → history.
  await open(page, v5)
  await page.getByText(/since last run/).first().waitFor({ timeout: 240_000 }).catch(() => {})
  console.log(tag, 'after v5:', (await memText(page)).replace(/\n/g, ' | '))
  await page.screenshot({ path: path.join(OUT, `v5-${tag}.png`) })
  const bar = page.locator('[data-testid="project-memory"]').first()
  if (await bar.count()) await bar.screenshot({ path: path.join(OUT, `bar-${tag}.png`) }).catch(() => {})
  console.log(tag, 'offer visible:', await page.locator('[data-testid="memory-signin-offer"]').count())
  console.log(tag, 'events:', JSON.stringify(await page.evaluate(() => (window.__phMock ?? []).map((e) => e[0]).filter((n) => /history_|signin_|return_/.test(n)))))
  await ctx.close()
}
// Embed: nothing recorded, nothing shown.
{
  const ctx = await browser.newContext({ viewport: { width: 1200, height: 800 } })
  await ctx.addInitScript(() => { window.__phMock = [] })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/?embed=1&lang=en&model=${encodeURIComponent(`/${SRC}/a/${NAME}.ifc`)}`, { timeout: 240_000 })
  await page.waitForTimeout(30_000)
  console.log('embed memory bars:', await page.locator('[data-testid="project-memory"]').count(),
    'events:', JSON.stringify(await page.evaluate(() => (window.__phMock ?? []).map((e) => e[0]).filter((n) => /history_|signin_/.test(n)))))
  await ctx.close()
}
await browser.close()
fs.rmSync(tmp, { recursive: true, force: true })
