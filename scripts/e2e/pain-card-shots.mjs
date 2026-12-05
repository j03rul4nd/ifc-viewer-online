// Pain card after a failing check: Health Score card, IDS card, /delivery prefill.
//   node scripts/e2e/pain-card-shots.mjs [baseUrl] [outDir] [model] [ids]
import { chromium } from 'playwright-core'
import fs from 'node:fs'
import path from 'node:path'

const [BASE = 'http://localhost:3391', OUT = '.orchestra/tasks/T-386-shots', MODEL = '/tests/fixtures/pain/low-score.ifc', IDS_MODEL = '/src/lib/ids/ids-fixtures/attribute/fail-attributes_with_empty_strings_always_fail.ifc', IDS = 'src/lib/ids/ids-fixtures/attribute/fail-attributes_with_empty_strings_always_fail.ids'] = process.argv.slice(2)
fs.mkdirSync(OUT, { recursive: true })
const browser = await chromium.launch({ executablePath: process.env.CHROME, headless: process.env.HEADED ? false : true, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })

async function session(theme) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme })
  await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('ifc-theme', t) } catch { /* */ } window.__phMock = [] }, theme)
  const page = await ctx.newPage()
  page.on('pageerror', (e) => console.log('pageerror:', e.message))
  await page.goto(`${BASE}/?model=${encodeURIComponent(MODEL)}&lang=en`, { timeout: 240_000 })
  return { ctx, page }
}

const events = (page) => page.evaluate(() => (window.__phMock ?? []).map((e) => e[0]).filter((n) => /^pain_|lead_|email_/.test(n)))

for (const theme of process.env.SKIP_SCORE ? [] : ['dark', 'light']) {
  const { ctx, page } = await session(theme)
  const card = page.locator('[data-testid="pain-card"]')
  // Health Score card (auto-validation on load).
  await card.first().waitFor({ timeout: 240_000 }).catch(() => {})
  console.log(theme, 'score card visible:', await card.count(), await card.first().innerText().catch(() => '').then((t) => t.replace(/\n/g, ' | ')))
  await page.screenshot({ path: path.join(OUT, `score-${theme}.png`) })
  if (await card.count()) await card.first().screenshot({ path: path.join(OUT, `score-card-${theme}.png`) })
  if (!(await card.count())) { await ctx.close(); continue }
  // Click: opens /delivery/ prefilled.
  const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 20_000 }), card.first().getByRole('button', { name: /delivery control/i }).click()])
  await popup.waitForLoadState('domcontentloaded')
  await popup.waitForTimeout(4000)
  console.log(theme, 'delivery url:', popup.url())
  console.log(theme, 'min score input:', await popup.locator('input[type="number"]').first().inputValue().catch(() => 'n/a'))
  await popup.screenshot({ path: path.join(OUT, `delivery-${theme}.png`) })
  await popup.close()
  console.log(theme, 'events:', JSON.stringify(await events(page)))
  await ctx.close()
}

// IDS card: fresh session, dismiss the score card first? No: the slot is per session, so
// open a session that never validates (?validate=0) and run the IDS.
for (const theme of ['dark', 'light']) {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: theme })
  await ctx.addInitScript((t) => { try { localStorage.setItem('theme', t); localStorage.setItem('ifc-theme', t) } catch { /* */ } window.__phMock = [] }, theme)
  const page = await ctx.newPage()
  await page.goto(`${BASE}/?model=${encodeURIComponent(IDS_MODEL)}&lang=en&validate=0`, { timeout: 240_000 })
  await page.waitForTimeout(15000)
  await page.getByRole('button', { name: /^Check/ }).first().click()
  await page.getByText('Check against IDS…').first().click()
  const idsInput = page.locator('input[type="file"][accept*=".ids"]').first()
  await idsInput.waitFor({ state: 'attached', timeout: 60_000 })
  await idsInput.setInputFiles(path.resolve(IDS))
  await page.waitForTimeout(3000)
  const run = page.getByRole('button', { name: 'Run check' }).first()
  if (await run.count()) await run.click().catch(() => {})
  await page.waitForTimeout(6000)
  await page.keyboard.press('Escape')
  // Results land in the collapsed IDS strip: expand it.
  await page.getByRole('button', { name: /^IDS/ }).first().click().catch(() => {})
  const card = page.locator('[data-testid="pain-card"]')
  await card.first().waitFor({ timeout: 120_000 }).catch(() => {})
  console.log(theme, 'ids card visible:', await card.count(), await card.first().innerText().catch(() => '').then((t) => t.replace(/\n/g, ' | ')))
  await page.screenshot({ path: path.join(OUT, `ids-${theme}.png`) })
  if (await card.count()) {
    await card.first().screenshot({ path: path.join(OUT, `ids-card-${theme}.png`) })
    const [popup] = await Promise.all([ctx.waitForEvent('page', { timeout: 20_000 }), card.first().getByRole('button', { name: /delivery control/i }).click()])
    await popup.getByText('Requirements package').first().waitFor({ timeout: 120_000 }).catch(() => {})
    await popup.waitForTimeout(1500)
    console.log(theme, 'ids delivery url:', popup.url(), 'loaded:', /fail-attributes_with_empty/i.test(await popup.locator('body').innerText()))
    await popup.screenshot({ path: path.join(OUT, `delivery-ids-${theme}.png`), fullPage: true })
    await popup.close()
    await card.first().getByRole('button', { name: 'Dismiss' }).click()
    console.log(theme, 'after dismiss:', await card.count(), JSON.stringify(await events(page)))
  }
  await ctx.close()
}
await browser.close()
