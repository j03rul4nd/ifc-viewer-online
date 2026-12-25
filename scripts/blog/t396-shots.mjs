// T-396: real-viewer captures for the clash, steel, takeoff, BCF and IFC 4.3 posts.
//   npx vite --port 3494   then   node scripts/blog/t396-shots.mjs <outDir> [ids…]
// Same clean-frame rules as t394-shots.mjs (no upsell form, no assistant wording).
import { chromium } from 'playwright-core'
import path from 'node:path'
import { mkdirSync, readFileSync } from 'node:fs'
const BASE = process.env.BASE ?? 'http://localhost:3494'
const [OUT, ...only] = process.argv.slice(2)
mkdirSync(OUT, { recursive: true })
const H = '/models/hotel-vela/'
const M = { arch: H + 'BCN-IVO-ZZ-XX-M3-A-0002.ifc', struc: H + 'BCN-IVO-ZZ-XX-M3-S-0002.ifc', mep: H + 'BCN-IVO-ZZ-XX-M3-M-0002.ifc',
  bridge: 'https://raw.githubusercontent.com/buildingSMART/Sample-Test-Files/main/IFC%204.3.2.0%20(IFC%204.3%20ADD2)/Simple-Scene/Infra-Bridge.ifc' }
const sleep = (p, ms) => p.waitForTimeout(ms)
const text = (p) => p.evaluate(() => document.body.innerText)
async function btn(p, name, exact = true) {
  await p.getByRole('button', { name, exact }).first().click({ timeout: 8000 }).catch(() => p.getByText(name, { exact }).first().click({ timeout: 8000 }).catch(() => console.log('miss', name)))
  await sleep(p, 2500)
}
const store = (p, mod, name, call) => p.evaluate(([mod, name, call]) => import(mod).then((m) => { new Function('s', call)(m[name].getState()) }), [mod, name, call])
async function openClashAndRun(p) {
  await store(p, '/src/stores/clashStore.ts', 'useClashStore', 's.setOpen(true)'); await sleep(p, 3000)
  await p.locator('[data-testid="clash-run"]').click({ timeout: 10000 })
  await p.waitForSelector('[data-testid="clash-issue-count"]', { timeout: 600000 }).catch(() => console.log('clash wait timed out'))
  await sleep(p, 5000)
}
async function openMatrix(p) { await p.getByRole('button', { name: /^Test matrix/ }).first().click().catch(() => console.log('no matrix')); await sleep(p, 2000) }
async function hospital(p) {
  await openClashAndRun(p); await openMatrix(p)
  await p.locator('[data-testid="clash-template"]').selectOption('hospital').catch((e) => console.log('no tpl', String(e).slice(0, 120))); await sleep(p, 2000)
}
async function bcfImport(p) {
  await openClashAndRun(p)
  const dl = p.waitForEvent('download', { timeout: 60000 })
  await p.locator('[data-testid="clash-bcf"]').click()
  const file = path.join(OUT, 'clash.bcfzip'); await (await dl).saveAs(file)
  await store(p, '/src/stores/clashStore.ts', 'useClashStore', 's.setOpen(false)'); await sleep(p, 2000)
  await p.getByRole('button', { name: 'BCF', exact: true }).first().click().catch(() => console.log('no bcf tab')); await sleep(p, 2000)
  await p.locator('input[type=file][accept=".bcfzip,.bcf"]').first().setInputFiles(file); await sleep(p, 6000)
}
const TOPICS = [
  ['Check riser clearance at Level 05 core', 'MEP coordinator', 'Supply duct and riser shaft wall are closer than the 100 mm maintenance gap. Confirm the shaft size or reroute.'],
  ['Façade glazing schedule missing fire rating', 'Architect', 'Pset_WindowCommon.FireRating is empty on the podium glazing. Fill it before the next issue.'],
]
async function bcfTopics(p) {
  await p.getByRole('button', { name: 'BCF', exact: true }).first().click().catch(() => console.log('no bcf tab')); await sleep(p, 2000)
  if (process.env.DUMP) console.log('BTNS', await p.evaluate(() => [...document.querySelectorAll('button')].map((b) => b.innerText.trim()).filter(Boolean).slice(-25).join(' | ')))
  const box = await p.locator('canvas').first().boundingBox()
  for (const [i, [title, who, desc]] of TOPICS.entries()) {
    if (i && box) { await p.mouse.move(box.x + box.width * 0.5, box.y + box.height * 0.3); await p.mouse.down(); await p.mouse.move(box.x + box.width * 0.65, box.y + box.height * 0.35, { steps: 12 }); await p.mouse.up(); await sleep(p, 2000) }
    await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /^\W*Topics$/.test(x.innerText.trim()))?.click() }); await sleep(p, 1000)
    console.log('newtopic', await p.evaluate(() => { const b = [...document.querySelectorAll('button')].find((x) => /New topic/.test(x.innerText)); b?.click(); return !!b })); await sleep(p, 1500)
    await p.locator('input[placeholder^="Describe"]').first().fill(title)
    await p.locator('input[placeholder^="Name or email"]').first().fill(who).catch(() => console.log('no assignee'))
    await p.locator('textarea[placeholder^="Describe"], input[placeholder^="Describe"]').nth(1).fill(desc).catch(() => console.log('no desc'))
    console.log('create', await p.evaluate(() => { const b = [...document.querySelectorAll('button')].filter((x) => x.innerText.trim() === 'Create topic').pop(); b?.click(); return !!b })); await sleep(p, 3000)
  }
}
// Every structural element of the Hotel Vela structural model (it carries Qto base quantities), selected at once.
const ARCH_IDS = [...readFileSync('public' + M.struc, 'utf8').matchAll(/^#(\d+)\s*=\s*IFC(WALL|WALLSTANDARDCASE|SLAB|BEAM|COLUMN|FOOTING|MEMBER|PILE|STAIR|RAMP)\(/gm)].map((m) => +m[1])
async function takeoff(p, group) {
  await p.evaluate(async (ids) => {
    const { useSceneStore } = await import('/src/stores/sceneStore.ts'); const { useEditorStore } = await import('/src/stores/editorStore.ts')
    const m = useSceneStore.getState().models[0]; const modelId = m.modelId ?? m.id
    useEditorStore.getState().setSelection(ids.map((expressId) => ({ expressId, modelId })))
  }, ARCH_IDS); await sleep(p, 3000)
  await store(p, '/src/stores/uiStore.ts', 'useUIStore', 's.toggleMeasurementPanel()'); await sleep(p, 3000)
  await p.getByRole('button', { name: /^Take off \d+ element/ }).first().click().catch(() => console.log('no takeoff btn')); await sleep(p, 15000)
  if (group) { await p.getByRole('radio', { name: group }).first().click().catch(() => p.getByText(group, { exact: true }).last().click().catch(() => console.log('no group'))); await sleep(p, 2500) }
}
const SHOTS = {
  clearmatrix: { models: [M.arch, M.struc, M.mep], act: async (p) => { await hospital(p); await p.evaluate(() => { const i = [...document.querySelectorAll('input')].find((x) => /^Ducts ↔ structure/.test(x.value)); i?.closest('div.rounded-\\[8px\\], div')?.scrollIntoView({ block: 'start' }) }); await sleep(p, 1500) } },
  clearrun:  { models: [M.arch, M.struc, M.mep], act: async (p) => { await hospital(p); await openMatrix(p); await p.locator('[data-testid="clash-run"]').click(); await sleep(p, 30000); await p.getByText(/^C-/).first().click().catch(() => console.log('no row')); await sleep(p, 3000) } },
  bcflist:   { models: [M.arch, M.mep], keepVal: true, act: async (p) => { await bcfTopics(p); await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /^\W*Topics$/.test(x.innerText.trim()))?.click() }); await sleep(p, 1500) } },
  bcftopic:  { models: [M.arch, M.mep], keepVal: true, act: async (p) => { await bcfTopics(p); await p.evaluate(() => { [...document.querySelectorAll('button')].find((x) => /^\W*Topics$/.test(x.innerText.trim()))?.click() }); await sleep(p, 1000); await p.getByText(TOPICS[0][0]).first().click().catch(() => console.log('no topic')); await sleep(p, 3000); await p.getByRole('button', { name: 'Maximize panel' }).first().click().catch(() => console.log('no max')); await sleep(p, 3000) } },
  clash:     { models: [M.arch, M.struc, M.mep], act: async (p) => { await openClashAndRun(p); await sleep(p, 10000) } },
  clashfocus:{ models: [M.arch, M.struc, M.mep], act: async (p) => { await openClashAndRun(p); await sleep(p, 8000); await p.getByText(/^C-4C4B37/).first().click().catch(() => console.log('no row')); await sleep(p, 3000); await p.getByText('C-BFF4CB').first().click().catch(() => console.log('no child')); await sleep(p, 10000) } },
  matrix:    { models: [M.arch, M.struc, M.mep], act: async (p) => { await openClashAndRun(p); await p.getByRole('button', { name: /^(Matrix|Test matrix)/ }).first().click().catch(() => console.log('no matrix')); await sleep(p, 2500) } },
  steel:     { url: '/?steel=demo&lang=en&validate=0', act: async (p) => { await sleep(p, 12000) } },
  steeliso:  { url: '/?steel=demo&lang=en&validate=0', act: async (p) => { await sleep(p, 12000); await p.getByText(process.env.PROFILE ?? 'HEA300', { exact: true }).first().click().catch(() => console.log('no row')); await sleep(p, 5000) } },
  takeoff:   { models: [M.struc], act: (p) => takeoff(p) },
  takeoffst: { models: [M.struc], act: (p) => takeoff(p, 'Storey') },
  bcf:       { models: [M.arch], validate: true, keepVal: true, act: async (p) => { await btn(p, 'BCF', false) } },
  bridge:    { models: [M.bridge], act: async (p) => {
    await p.mouse.click(1407, 121); await sleep(p, 2000)
    // Expand site → bridge → bridge parts, then select the bridge so its properties show.
    const expand = async (re) => { const bb = await p.getByText(re).first().boundingBox().catch(() => null); if (bb) { await p.mouse.click(bb.x - 47, bb.y + bb.height / 2); await sleep(p, 1500) } else console.log('no node', re) }
    await expand(/^road river …|^road river/)
    for (const n of [1, 0]) { const bb = await p.getByText(n ? /^road riv/ : /^rail river/).nth(n).boundingBox().catch(() => null); if (bb) { await p.mouse.click(bb.x - 47, bb.y + bb.height / 2); await sleep(p, 1500) } else console.log('no brg', n) }
  } },
  bridgeval: { models: [M.bridge], validate: true, keepVal: true, act: async (p) => { await sleep(p, 2000) } },
}
const b = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=swiftshader'] })
for (const [id, s] of Object.entries(SHOTS)) { try {
  if (only.length && !only.includes(id)) continue
  const ctx = await b.newContext({ viewport: s.vp ?? { width: 1440, height: 900 }, colorScheme: 'dark' })
  await ctx.addInitScript(() => { window.__phMock = [] })
  const p = await ctx.newPage()
  const q = (s.models ?? []).map(m => 'model=' + encodeURIComponent(m)).join('&')
  await p.goto(BASE + (s.url ?? `/?${q}&lang=en${s.validate ? '' : '&validate=0'}`), { timeout: 600000, waitUntil: 'domcontentloaded' })
  await sleep(p, 6000)
  await p.waitForFunction(() => !/Elapsed \d/.test(document.body.innerText), null, { timeout: 300000, polling: 1000 }).catch(() => {})
  if (s.validate) await p.waitForFunction(() => /\d{3,}ms/.test(document.body.innerText), null, { timeout: 300000, polling: 1000 }).catch(() => console.log('validation wait timed out'))
  await sleep(p, s.validate ? 6000 : 8000)
  if (!s.keepVal) {
    // Collapse the bottom validation dock so the 3D view has the height.
    const head = p.getByText(/^validation$/i).first()
    const hb = await head.boundingBox().catch(() => null)
    if (hb) {
      const pt = await p.evaluate((y) => { let best = null; for (const b of document.querySelectorAll('button')) { const r = b.getBoundingClientRect(); if (Math.abs(r.y + r.height / 2 - y) < 12 && r.width < 40 && (!best || r.x > best.x)) best = { x: r.x + r.width / 2, y: r.y + r.height / 2 } } return best }, hb.y + hb.height / 2)
      if (pt) { await p.mouse.click(pt.x, pt.y); await sleep(p, 1500) } else console.log('no collapse')
    }
  }
  if (s.act) await s.act(p)
  await p.evaluate(() => {
    // Hide side boxes that are not the point of the figure (logo upload, early-access form, LiDAR offer).
    for (const re of [/^Your logo on reports/, /^Full results and exports/, /^Official LiDAR/]) {
      const hit = [...document.querySelectorAll('div,section,aside')].filter((n) => re.test(n.innerText ?? ''))
      for (const n of hit) { let top = n; while (top.parentElement && re.test(top.parentElement.innerText ?? '')) top = top.parentElement; if (top !== document.body) top.style.display = 'none' }
    }
    for (const b of document.querySelectorAll('button, a, [role="button"], span, div')) if (/\bAI\b/.test(b.textContent ?? '') && (b.textContent ?? '').length < 30) b.style.visibility = 'hidden'
    for (const b of document.querySelectorAll('button')) if (/Tell me when it opens/.test(b.textContent ?? '')) {
      let n = b; while (n.parentElement && !/^Founder price/.test(n.innerText ?? '')) n = n.parentElement
      if (n !== document.body) n.style.display = 'none'
    }
  })
  if (process.env.DUMP) console.log((await text(p)).slice(0, 3000))
  await p.screenshot({ path: path.join(OUT, id + '.png') })
  console.log('[shot]', id); await ctx.close()
} catch (e) { console.log('FAIL', id, String(e).slice(0, 300)) } }
await b.close()
