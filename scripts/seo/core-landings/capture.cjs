// Captures of the viewer for generate-core-landings.ts: the real app, running
// from a local dev server in Chrome, on the public Duplex sample model.
//
//   node scripts/seo/core-landings/capture.cjs <outDir> [shot,shot…] [baseUrl]
//
// Writes <outDir>/<shot>.png (1600×1000, or 1440×900 for the Mac-sized shots).
// The generator then encodes .jpg/.webp from them (--shots <outDir>).
// Needs a local Chrome (CHROME_PATH): headless Chromium has no usable GPU here.
// The interface is captured in English; alt text and captions are translated.
const { chromium } = require('playwright-core')
const [out, shotsArg, baseArg] = process.argv.slice(2)
const BASE = baseArg || 'http://localhost:5173'
const MODEL = '/Ifc2x3_Duplex_Architecture.ifc'
const panel = '[data-bottom-drawer="validation"]'

const validated = (p) => p.waitForFunction(() => /Re-validate/.test(document.body.innerText) && !/Validating…/.test(document.body.innerText), null, { timeout: 180000 })
const click = async (p, loc, wait = 900) => { await loc.first().click({ timeout: 15000 }); await p.waitForTimeout(wait) }

const loaded = async (p) => { await p.waitForFunction(() => /7,181/.test(document.body.innerText) && !/Loading Ifc2x3/.test(document.body.innerText), null, { timeout: 120000 }); await p.waitForTimeout(6000) }
const hideProperties = (p) => click(p, p.getByRole('button', { name: 'Hide panel' }).last(), 600)


// A tender requirement register as a BIM manager would keep it (seeded into
// localStorage before /delivery/ loads): clauses from an EIR, how each is
// verified, and evidence from checked models.
const TENDER_SEED = (() => {
  const at = '2026-12-09T10:00:00.000Z'
  const gid = (i) => ('2O2Fr$t4X7Zf8NOew3FL' + 'ABCDEFGHIJ'[i] + 'k').slice(0, 22)
  const ids = (id, entity, property, pset) => ({ kind: 'ids', rule: { id, type: 'requiredProperty', entity, property, ...(pset ? { pset } : {}), severity: 'error' } })
  const ev = (passed, detail, extra = {}) => [{ at, kind: 'ids', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed, detail, ...extra }]
  const sign = (passed, by) => [{ at, kind: 'signoff', passed, by }]
  return {
    format: 'ifc-requirement-register', version: 1, id: 'hn-eir', title: 'Hospital Norte: EIR rev C',
    sources: [{ id: 'eir', name: 'EIR_Hospital_Norte_revC.pdf' }], updatedAt: at,
    records: [
      { id: 'R-001', ref: '4.2.1', source: { doc: 'eir', page: 12, quote: 'All walls shall carry a fire rating in Pset_WallCommon.' }, text: 'Walls carry a fire rating (Pset_WallCommon.FireRating)', category: 'model_data', method: ids('w', 'IfcWall', 'FireRating', 'Pset_WallCommon'), owner: 'Architecture', due: '2026-12-20', status: 'not_met', evidence: ev(false, '9 of 57 walls fail', { failing: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(gid) }) },
      { id: 'R-002', ref: '4.2.3', source: { doc: 'eir', page: 12 }, text: 'Doors carry a fire rating', category: 'model_data', method: ids('d', 'IfcDoor', 'FireRating', 'Pset_DoorCommon'), owner: 'Architecture', status: 'met', evidence: ev(true, '14 of 14 doors pass') },
      { id: 'R-003', ref: '4.3.2', source: { doc: 'eir', page: 13 }, text: 'Every space has a name and a number', category: 'model_data', method: ids('s', 'IfcSpace', 'Name'), owner: 'Architecture', status: 'met', evidence: ev(true, '21 of 21 spaces pass') },
      { id: 'R-004', ref: '5.1', source: { doc: 'eir', page: 15 }, text: 'File names follow ISO 19650-2 (project-originator-volume-level-type-role-number)', category: 'naming', method: { kind: 'naming' }, owner: 'All disciplines', status: 'met', evidence: [{ at, kind: 'naming', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed: true }] },
      { id: 'R-005', ref: '6.2', source: { doc: 'eir', page: 18 }, text: 'Models are delivered in IFC 4 Reference View', category: 'delivery', method: { kind: 'manual' }, owner: 'BIM manager', status: 'met', evidence: sign(true, 'L. Méndez') },
      { id: 'R-006', ref: '6.4', source: { doc: 'eir', page: 19 }, text: 'No duplicate GlobalIds in any model', category: 'quality', method: { kind: 'manual' }, owner: 'All disciplines', due: '2026-12-15', status: 'open', evidence: [] },
      { id: 'R-007', ref: '7.1', source: { doc: 'eir', page: 22 }, text: 'A BIM execution plan is submitted within 30 days of award', category: 'document', method: { kind: 'document' }, owner: 'Contractor', due: '2027-01-15', status: 'open', evidence: [] },
      { id: 'R-008', ref: '7.3', source: { doc: 'eir', page: 23 }, text: 'COBie handover for maintainable assets', category: 'delivery', method: { kind: 'manual' }, owner: 'Contractor', status: 'not_applicable', override: { status: 'not_applicable', reason: 'Stage 3 delivery: COBie is due at handover', by: 'L. Méndez', at }, evidence: [] },
    ],
  }
})()
const seedRegister = (ctx) => ctx.addInitScript((reg) => { try { localStorage.setItem('ifc-tender-register', JSON.stringify(reg)) } catch {} }, TENDER_SEED)

const SHOTS = {
  // Health Score, what to fix first, and the elements failing the first rule picked out in 3D.
  'score-3d': { q: '&validate=1&panel=1&view=iso&fill=0.9', run: async (p) => {
    await validated(p)
    await hideProperties(p)
    await click(p, p.locator('[data-testid="show-3d-chip"]'), 3500)
  } },
  // The issue list, grouped by rule, with the panel maximised.
  'issues': { q: '&validate=1&panel=1&view=iso', run: async (p) => {
    await validated(p)
    await click(p, p.getByRole('button', { name: 'Maximize panel' }))
    await click(p, p.locator(panel).getByText('Expand all'), 1500)
  } },
  // The bounding-box clash rule switched on.
  'clash': { q: '&validate=1&panel=1&view=iso&fill=0.9&rule=RULE_ELEMENT_CLASH', run: async (p) => {
    await validated(p)
    await hideProperties(p)
    await click(p, p.locator('[data-testid="show-3d-chip"]'), 3500)
  } },
  // An IDS file checked against the model.
  'ids': { q: '&validate=0&view=iso&fill=0.9', run: async (p) => {
    await loaded(p)
    await click(p, p.getByRole('button', { name: /^Check/ }))
    await click(p, p.getByText('Check against IDS…'), 1500)
    await click(p, p.getByRole('button', { name: 'Walls fire rating' }), 1200)
    await click(p, p.getByRole('button', { name: 'Run check' }), 3000)
    await p.waitForFunction(() => !/Checking…/.test(document.body.innerText), null, { timeout: 180000 })
    await p.waitForTimeout(2000)
    await click(p, p.getByRole('button', { name: 'View results' }), 3000)
    await click(p, p.getByRole('button', { name: 'Highlight' }), 3000)
  } },
  // The export dialog of a validation run.
  'export': { q: '&validate=1&panel=1&view=iso', run: async (p) => {
    await validated(p)
    await click(p, p.locator(panel).getByRole('button', { name: 'Export' }), 2000)
  } },
  // The built-in validation profiles.
  'profile': { q: '&validate=1&panel=1&view=iso&fill=0.9', run: async (p) => {
    await validated(p)
    await click(p, p.locator(panel).getByText('Select profile…'), 1200)
  } },
  // A MacBook-sized window: the model, the tree and the properties of an element.
  'mac-properties': { vp: [1440, 900], q: '&validate=0&view=iso&fill=0.8', run: async (p) => {
    await loaded(p)
    await click(p, p.getByRole('button', { name: 'Collapse panel' }), 1500)
    await p.mouse.click(700, 520)
    await p.waitForTimeout(2500)
  } },
  // Same window, a section through the building.
  'mac-section': { vp: [1440, 900], q: '&validate=0&view=iso&fill=0.8', run: async (p) => {
    await loaded(p)
    await click(p, p.getByRole('button', { name: 'Collapse panel' }), 1500)
    await click(p, p.getByRole('button', { name: 'Section', exact: true }), 1500)
    await click(p, p.getByRole('button', { name: 'Cut X' }), 3000)
  } },
  // Tender requirement register on /delivery/: clauses, method, status, owner.
  'tender-register': { url: '/delivery/?lang=en', seed: seedRegister, run: async (p) => {
    await p.waitForFunction(() => /R-008/.test(document.body.innerText), null, { timeout: 90000 })
    await p.waitForTimeout(2500)
  } },
  // One unmet requirement opened: source quote, evidence from the checked model, BCF.
  'tender-evidence': { url: '/delivery/?lang=en', seed: seedRegister, run: async (p) => {
    await p.waitForFunction(() => /R-008/.test(document.body.innerText), null, { timeout: 90000 })
    await click(p, p.getByText('Walls carry a fire rating'), 1500)
  } },
}

;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
  for (const id of (shotsArg && shotsArg !== 'all' ? shotsArg.split(',') : Object.keys(SHOTS))) {
    const s = SHOTS[id]
    const [width, height] = s.vp || [1600, 1000]
    const ctx = await b.newContext({ viewport: { width, height }, locale: 'en' })
    // Keep the capture out of the analytics and skip first-visit notices.
    await ctx.addInitScript(() => { try { localStorage.setItem('i18nextLng', 'en'); localStorage.setItem('ifc.analytics.optout', '1') } catch {} })
    const p = await ctx.newPage()
    try {
      if (s.seed) await s.seed(ctx)
      await p.goto(s.url ? `${BASE}${s.url}` : `${BASE}/?model=${MODEL}&lang=en${s.q}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await s.run(p)
      await p.screenshot({ path: `${out}/${id}.png`, type: 'png' })
      console.log('ok', id)
    } catch (e) {
      await p.screenshot({ path: `${out}/${id}-FAILED.png`, type: 'png' }).catch(() => {})
      console.log('FAIL', id, String(e).slice(0, 300))
    }
    await ctx.close()
  }
  await b.close()
})()
