// T-394: real-viewer captures for weak SEO blog posts.
//   npx vite --port 3494   then   node scripts/blog/t394-shots.mjs <outDir> [ids…]
import { chromium } from 'playwright-core'
import path from 'node:path'
import { mkdirSync } from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:3494'
const [OUT, ...only] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
const H = '/models/hotel-vela/'
const M = { arch: H + 'BCN-IVO-ZZ-XX-M3-A-0002.ifc', struc: H + 'BCN-IVO-ZZ-XX-M3-S-0002.ifc', mep: H + 'BCN-IVO-ZZ-XX-M3-M-0002.ifc', fzk: '/models/fzk-haus/AC20-FZK-Haus-vielha.ifc', low: '/tests/fixtures/pain/low-score.ifc' }
const sleep = (p, ms) => p.waitForTimeout(ms)
async function clickCentre(p, fx = 0.5, fy = 0.5) {
  const box = await p.locator('canvas').first().boundingBox(); if (!box) return
  await p.mouse.click(box.x + box.width * fx, box.y + box.height * fy); await sleep(p, 3000)
}
async function btn(p, name, exact = true) {
  await p.getByRole('button', { name, exact }).first().click({ timeout: 8000 }).catch(() => p.getByText(name, { exact }).first().click({ timeout: 8000 }).catch(e => console.log('miss', name)))
  await sleep(p, 2500)
}
const at = (x, y, ms = 2500) => async p => { await p.mouse.click(x, y); await sleep(p, ms) }
const maxi = at(1384, 595), collapseVal = at(1415, 595), hideRight = at(1407, 121)
const SHOTS = {
  props:   { models: [M.arch], act: async p => { await at(760, 420, 4000)(p); await collapseVal(p) } },
  tree:    { models: [M.arch], act: async p => {
    const bld = await p.getByText('BLD', { exact: true }).first().boundingBox()
    if (bld) await p.mouse.click(bld.x - 14, bld.y + bld.height / 2); await sleep(p, 2500)
    await at(760, 420, 4000)(p); await collapseVal(p) } },
  fed:     { models: [M.arch, M.struc, M.mep], act: async p => { await sleep(p, 8000); await hideRight(p); await collapseVal(p) } },
  valid:   { models: [M.arch], validate: true, act: hideRight },
  validfs: { models: [M.arch], validate: true, act: maxi },
  show3d:  { models: [M.arch], validate: true, act: async p => { await hideRight(p); await p.getByRole('button', { name: 'Show in 3D' }).first().click({ force: true }); await sleep(p, 6000) } },
  low:     { models: [M.low], validate: true, act: maxi },
  lowfix:  { models: [M.low], validate: true, act: async p => { await btn(p, 'Fix 41'); console.log((await p.evaluate(() => document.body.innerText)).slice(-1500)) } },
  ids:     { models: [M.arch], act: async p => {
    await btn(p, 'Check'); await btn(p, 'Check against IDS…', false)
    const inp = p.locator('input[type=file][accept*="ids"]').first()
    if (await inp.count()) await inp.setInputFiles('public/samples/ids/subcontractor-delivery-baseline.ids')
    else console.log('no ids input')
    await sleep(p, 3000); await btn(p, 'Run check')
    await p.waitForFunction(() => !/Checking…|checking…/.test(document.body.innerText), null, { timeout: 400000, polling: 2000 }).catch(() => console.log('ids wait timed out'))
    await sleep(p, 4000); console.log((await p.evaluate(() => document.body.innerText)).slice(-2500)) } },
  show3d2: { models: [M.arch], validate: true, act: async p => { await hideRight(p); await p.getByRole('button', { name: 'Show in 3D' }).nth(1).click({ force: true }); await sleep(p, 6000) } },
  lowone:  { models: [M.low], validate: true, act: async p => { await btn(p, 'Fix them here for free, one by one'); console.log((await p.evaluate(() => document.body.innerText)).slice(-1500)) } },
  export:  { models: [M.arch], validate: true, act: async p => { await btn(p, 'Export'); console.log((await p.evaluate(() => document.body.innerText)).slice(-1500)) } },
}
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })
for (const [id, s] of Object.entries(SHOTS)) { try {
  if (only.length && !only.includes(id)) continue
  const ctx = await b.newContext({ viewport: s.vp ?? { width: 1440, height: 900 }, colorScheme: 'dark' })
  await ctx.addInitScript(() => { window.__phMock = [] })
  const p = await ctx.newPage()
  const q = s.models.map(m => 'model=' + encodeURIComponent(m)).join('&')
  await p.goto(`${BASE}/?${q}&lang=en${s.validate ? '' : '&validate=0'}`, { timeout: 600000, waitUntil: 'domcontentloaded' })
  await sleep(p, 6000)
  await p.waitForFunction(() => !/Elapsed \d/.test(document.body.innerText), null, { timeout: 300000, polling: 1000 }).catch(() => {})
  if (s.validate) await p.waitForFunction(() => /\d{3,}ms/.test(document.body.innerText), null, { timeout: 300000, polling: 1000 }).catch(() => console.log('validation wait timed out'))
  await sleep(p, s.validate ? 6000 : 8000)
  if (s.act) await s.act(p)
  // Clean frame: no upsell form, no assistant wording (house rule for figures).
  await p.evaluate(() => {
    for (const b of document.querySelectorAll('button, a, [role="button"]')) if (/\bAI\b/.test(b.textContent ?? '')) b.style.visibility = 'hidden'
    for (const b of document.querySelectorAll('button')) if (/Tell me when it opens/.test(b.textContent ?? '')) {
      let n = b; while (n.parentElement && !/^Founder price/.test(n.innerText ?? '')) n = n.parentElement
      if (n !== document.body) n.style.display = 'none'
    }
  })
  await p.screenshot({ path: path.join(OUT, id + '.png'), clip: s.clip })
  console.log('[shot]', id); await ctx.close()
} catch (e) { console.log('FAIL', id, String(e).slice(0, 300)) } }
await b.close()
