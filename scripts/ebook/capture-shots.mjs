// ─── Screenshots for "IFC Export Problems, Solved" ───────────────────────────
//
//   npx vite --port 3412          # in another terminal
//   node scripts/ebook/capture-shots.mjs [baseUrl] [shotId…]
//
// Captures the real viewer on sample IFCs that ship in the repo, so every figure
// in the handbook is the tool as it is, not a mock-up. Output goes to
// scripts/ebook/shots/ifc-export-fixes/<id>.png, which content-fixes.mjs embeds.
//
// Re-run when the UI changes enough that a caption stops being true.
//
// Env: CHROME_EXE (default: standard Windows install).

import { chromium } from 'playwright-core'
import { mkdirSync } from 'node:fs'
import path from 'node:path'

const ROOT = path.resolve(import.meta.dirname, '../..')
const OUT  = path.join(ROOT, 'scripts/ebook/shots/ifc-export-fixes')
const EXE  = process.env.CHROME_EXE ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const [BASE = 'http://localhost:3412', ...onlyIds] = process.argv.slice(2)

mkdirSync(OUT, { recursive: true })

const HOTEL = '/models/hotel-vela/'
const MODELS = {
  fzk:   '/models/fzk-haus/AC20-FZK-Haus-vielha.ifc',
  arch:  `${HOTEL}BCN-IVO-ZZ-XX-M3-A-0002.ifc`,
  struc: `${HOTEL}BCN-IVO-ZZ-XX-M3-S-0002.ifc`,
  mep:   `${HOTEL}BCN-IVO-ZZ-XX-M3-M-0002.ifc`,
  low:   '/tests/fixtures/pain/low-score.ifc',
}

/** Each shot: which model(s) to open, then an optional interaction. */
const SHOTS = [
  { id: 'georef',     model: MODELS.fzk },
  { id: 'properties', model: MODELS.arch,  act: selectCentre },
  { id: 'health',     model: MODELS.low,   validate: true },
  { id: 'tree',       model: MODELS.arch,  after: expandTree },
  { id: 'mep',        model: MODELS.mep,   act: selectCentre },
  { id: 'legend',     model: MODELS.arch,  after: tab('Legend') },
  { id: 'quantities', model: MODELS.struc, act: selectCentre, after: computeQuantities },
  { id: 'validation', model: MODELS.arch,  validate: true, clip: { x: 0, y: 0, width: 1440, height: 720 } },
  { id: 'federation', models: [MODELS.arch, MODELS.struc, MODELS.mep] },
]

async function expandTree(page) {
  // Open the building node so the storeys show. The chevron sits left of the
  // BLD badge; its position is stable at the 1440×900 viewport.
  const badge = await page.getByText('BLD', { exact: true }).first().boundingBox()
  if (badge) await page.mouse.click(badge.x - 14, badge.y + badge.height / 2)
  await page.waitForTimeout(2000)
}

async function computeQuantities(page) {
  await tab('Quantities')(page)
  await page.getByRole('button', { name: 'Compute quantities' }).first().click().catch(() => {})
  await page.waitForTimeout(15000)
}

function tab(name) {
  return async (page) => {
    await page.getByRole('button', { name, exact: true }).first().click().catch(() =>
      page.getByText(name, { exact: true }).first().click().catch(() => {}))
    await page.waitForTimeout(3000)
  }
}

async function selectCentre(page) {
  const canvas = page.locator('canvas').first()
  const box = await canvas.boundingBox()
  if (!box) return
  await page.mouse.click(box.x + box.width * 0.5, box.y + box.height * 0.5)
  await page.waitForTimeout(3000)
}

const browser = await chromium.launch({
  executablePath: EXE,
  headless: true,
  args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'],
})

for (const shot of SHOTS) {
  if (onlyIds.length && !onlyIds.includes(shot.id)) continue
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, colorScheme: 'light', deviceScaleFactor: 1 })
  await ctx.addInitScript(() => {
    try { localStorage.setItem('theme', 'light'); localStorage.setItem('ifc-theme', 'light') } catch { /* private mode */ }
    window.__phMock = []
  })
  const page = await ctx.newPage()
  const models = shot.models ?? [shot.model]
  const q = models.map(m => `model=${encodeURIComponent(m)}`).join('&')
  await page.goto(`${BASE}/?${q}&lang=en${shot.validate ? '' : '&validate=0'}`, { timeout: 240_000 })
  // Wait until every model has finished loading (the progress card shows "Elapsed").
  await page.waitForTimeout(5000)
  await page.waitForFunction(() => !/Elapsed \d/.test(document.body.innerText), null, { timeout: 300_000, polling: 1000 })
  await page.waitForTimeout(shot.validate ? 25_000 : 8_000)
  if (shot.act) await shot.act(page)
  if (shot.after) await shot.after(page)
  // House rule for the handbook: no assistant/AI wording on any figure.
  await page.evaluate(() => {
    for (const el of document.querySelectorAll('body *')) {
      if (el.children.length === 0 && /\bAI\b/.test(el.textContent ?? '')) {
        const host = el.closest('button, a, [role="button"]') ?? el
        host.style.visibility = 'hidden'
      }
    }
  })
  await page.screenshot({ path: path.join(OUT, `${shot.id}.png`), clip: shot.clip })
  console.log(`[shots] ${shot.id}`)
  await ctx.close()
}

await browser.close()
