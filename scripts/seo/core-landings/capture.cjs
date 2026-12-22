// Captures of the viewer for generate-core-landings.ts: the real app, running
// from a local dev server in Chrome, on the public Duplex sample model.
//
//   node scripts/seo/core-landings/capture.cjs <outDir> [shot,shot…|all] [baseUrl] [en,es,…]
//
// Writes <outDir>/<shot>[-<lang>].png (1600×1000, or 1440×900 for the Mac-sized shots).
// The generator then encodes .jpg/.webp from them (--shots <outDir>).
// Needs a local Chrome (CHROME_PATH): headless Chromium has no usable GPU here.
// Each screen is set up in English and then the app's own language switch is used,
// so the ten pictures show the same state. What a person typed comes from sample-texts.cjs.
const { chromium } = require('playwright-core')
const T = require('./sample-texts.cjs')
const [out, shotsArg, baseArg, langsArg] = process.argv.slice(2)
const LANGS = (langsArg || Object.keys(T).join(',')).split(',')
const BASE = baseArg || 'http://localhost:5173'
const MODEL = '/Ifc2x3_Duplex_Architecture.ifc'
const panel = '[data-bottom-drawer="validation"]'

const validated = (p) => p.waitForFunction(() => /Re-validate/.test(document.body.innerText) && !/Validating…/.test(document.body.innerText), null, { timeout: 180000 })
const click = async (p, loc, wait = 900) => { await loc.first().click({ timeout: 15000 }); await p.waitForTimeout(wait) }

// The entity count leaves the bar in a Mac-sized window: the file size in the model's chip says the same.
const loaded = async (p) => { await p.waitForFunction(() => /2\.3 MB/.test(document.body.innerText) && !/Loading Ifc2x3/.test(document.body.innerText), null, { timeout: 120000 }); await p.waitForTimeout(6000) }
const hideProperties = (p) => click(p, p.getByRole('button', { name: 'Hide panel' }).last(), 600)


// A tender requirement register as a BIM manager would keep it (seeded into
// localStorage before /delivery/ loads): clauses from an EIR, how each is
// verified, and evidence from checked models.
const tenderSeed = (lang) => {
  const t = T[lang]
  const at = '2026-12-09T10:00:00.000Z'
  const gid = (i) => ('2O2Fr$t4X7Zf8NOew3FL' + 'ABCDEFGHIJ'[i] + 'k').slice(0, 22)
  const ids = (id, entity, property, pset) => ({ kind: 'ids', rule: { id, type: 'requiredProperty', entity, property, ...(pset ? { pset } : {}), severity: 'error' } })
  const ev = (passed, detail, extra = {}) => [{ at, kind: 'ids', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed, detail, ...extra }]
  const sign = (passed, by) => [{ at, kind: 'signoff', passed, by }]
  return {
    format: 'ifc-requirement-register', version: 1, id: 'hn-eir', title: 'Hospital Norte: EIR rev C',
    sources: [{ id: 'eir', name: 'EIR_Hospital_Norte_revC.pdf' }], updatedAt: at,
    records: [
      { id: 'R-001', ref: '4.2.1', source: { doc: 'eir', page: 12, quote: t[8] }, text: t[0], category: 'model_data', method: ids('w', 'IfcWall', 'FireRating', 'Pset_WallCommon'), owner: t[10], due: '2026-12-20', status: 'not_met', evidence: ev(false, t[9], { failing: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(gid) }) },
      { id: 'R-002', ref: '4.2.3', source: { doc: 'eir', page: 12 }, text: t[1], category: 'model_data', method: ids('d', 'IfcDoor', 'FireRating', 'Pset_DoorCommon'), owner: t[10], status: 'met', evidence: ev(true, '14 of 14 doors pass') },
      { id: 'R-003', ref: '4.3.2', source: { doc: 'eir', page: 13 }, text: t[2], category: 'model_data', method: ids('s', 'IfcSpace', 'Name'), owner: t[10], status: 'met', evidence: ev(true, '21 of 21 spaces pass') },
      { id: 'R-004', ref: '5.1', source: { doc: 'eir', page: 15 }, text: t[3], category: 'naming', method: { kind: 'naming' }, owner: t[11], status: 'met', evidence: [{ at, kind: 'naming', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed: true }] },
      { id: 'R-005', ref: '6.2', source: { doc: 'eir', page: 18 }, text: t[4], category: 'delivery', method: { kind: 'manual' }, owner: t[13], status: 'met', evidence: sign(true, 'L. Méndez') },
      { id: 'R-006', ref: '6.4', source: { doc: 'eir', page: 19 }, text: t[5], category: 'quality', method: { kind: 'manual' }, owner: t[11], due: '2026-12-15', status: 'open', evidence: [] },
      { id: 'R-007', ref: '7.1', source: { doc: 'eir', page: 22 }, text: t[6], category: 'document', method: { kind: 'document' }, owner: t[12], due: '2027-01-15', status: 'open', evidence: [] },
      { id: 'R-008', ref: '7.3', source: { doc: 'eir', page: 23 }, text: t[7], category: 'delivery', method: { kind: 'manual' }, owner: t[12], status: 'not_applicable', override: { status: 'not_applicable', reason: 'Stage 3 delivery: COBie is due at handover', by: 'L. Méndez', at }, evidence: [] },
    ],
  }
}
const seedRegister = (ctx, lang) => ctx.addInitScript((reg) => { try { localStorage.setItem('ifc-tender-register', JSON.stringify(reg)) } catch {} }, tenderSeed(lang))


// The paid workspace (/workspace/…) only shows with the pricing preview on.
const previewOn = (ctx) => ctx.addInitScript(() => { try { sessionStorage.setItem('ifc:preview-pricing', '1') } catch {} })
const wsReady = (p, re) => p.waitForFunction((src) => new RegExp(src).test(document.body.innerText), re.source, { timeout: 90000 }).then(() => p.waitForTimeout(2500))

// Files opens on sample files: the comment and the spreadsheet's name in the reader's language.
const seedFiles = async (ctx, lang) => {
  await previewOn(ctx)
  await ctx.route(/cde\/sample\.ts/, async (route) => {
    const res = await route.fetch()
    await route.fulfill({ response: res, body: (await res.text()).replace(T.en[16], T[lang][16]).replace(T.en[17], T[lang][17]) })
  })
}

// A client template as a studio would keep it after a first project with that
// client: the register from the EIR (above), gate checks, checklist, workflow.
const STEP = (id, title, body, label, href) => ({ id, title, body, label, target: { kind: 'url', href } })
const clientSeed = (lang) => ({
  format: 'ifc-client-template', id: 'ct-hn', name: T[lang][14], client: 'Servicio de Salud — Hospital Norte',
  records: tenderSeed(lang).records.map((r) => ({ ...r, source: r.source ? { ...r.source, doc: 'EIR_Hospital_Norte_revC.pdf' } : r.source })),
  gate: [{ id: 'g1', kind: 'min_score', min: 80, severity: 'blocking' }, { id: 'g2', kind: 'ids_pass', severity: 'blocking' }, { id: 'g3', kind: 'naming', severity: 'observation' }],
  checklist: [{ text: 'Kick-off: confirm the EIR revision with the client' }, { text: 'Share the BEP template with every discipline' }, { text: 'Agree the delivery dates per stage' }, { text: 'Send the requirement register to subcontractors' }],
  steps: [STEP('import', 'Bring in the tender documents', 'PDF, Excel or IDS.', 'Import the documents', '/delivery/'), STEP('gate', 'Use the register in the quality gate', 'The checkable requirements become the rules of the package.', 'Open the quality gate', '/delivery/'), STEP('check', 'Check the delivered models', 'Nothing is uploaded.', 'Check the models', '/delivery/'), STEP('decide', 'Accept or reject the delivery', 'Record the decision.', 'Record the decision', '/delivery/')],
  sources: ['pdf', 'ids'], updatedAt: '2026-12-09T10:00:00.000Z',
})
const seedWorkflows = async (ctx, lang) => {
  await previewOn(ctx)
  await seedRegister(ctx, lang)
  await ctx.addInitScript(([ct, schools]) => { try { localStorage.setItem('ifc-ws-client-templates', JSON.stringify([ct, { ...ct, id: 'ct-sc', name: schools, client: 'Consorci d’Educació', records: ct.records.slice(0, 5), sources: ['sheet'] }])) } catch {} }, [clientSeed(lang), T[lang][15]])
}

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
    // Past the fixed blocks, to the first rule and its elements.
    await p.mouse.move(1200, 900); await p.mouse.wheel(0, 300); await p.waitForTimeout(800)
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
  'tender-evidence': { url: '/delivery/?lang=en', seed: seedRegister, run: async (p, lang) => {
    await p.waitForFunction(() => /R-008/.test(document.body.innerText), null, { timeout: 90000 })
    await click(p, p.getByText(T[lang][0]), 1500)
  } },
  // Files: the lightweight CDE with coloured folders, pins, flags and an assignment.
  'cde-files': { url: '/workspace/files?lang=en', seed: seedFiles, run: async (p) => {
    await wsReady(p, /Hospital Comarcal/)
    await click(p, p.getByText('Hospital Comarcal — Ampliación').first(), 1200)
    await click(p, p.getByText('02 Shared').first(), 2500)
  } },
  // Team: the role builder, areas by view / edit / approve and the seat it takes.
  'cde-roles': { url: '/workspace/team?lang=en', seed: previewOn, run: async (p) => {
    await p.waitForTimeout(4000)
    await click(p, p.locator('summary', { hasText: 'Preview' }), 600)
    await p.locator('select').filter({ has: p.locator('option[value="team"]') }).first().selectOption('team')
    await p.keyboard.press('Escape'); await click(p, p.locator('summary', { hasText: 'Preview' }), 600)
    await click(p, p.getByRole('tab', { name: /^Roles/ }).or(p.getByRole('button', { name: /^Roles/ })), 1200)
    await click(p, p.getByRole('button', { name: 'Create a role' }), 1500)
  } },
  // Workflows: a client template opened, with its register, gate, checklist and steps.
  'wf-templates': { url: '/workspace/workflows/clients?lang=en', seed: seedWorkflows, run: async (p, lang) => {
    await p.getByText(T[lang][14]).first().waitFor({ timeout: 90000 }); await p.waitForTimeout(2500)
    await click(p, p.getByRole('button', { name: 'Compare and paste' }), 1800)
  } },
  // Workflows: a run started from a template, with the next action as one button.
  'wf-run': { url: '/workspace/workflows?lang=en', seed: seedWorkflows, run: async (p) => {
    await wsReady(p, /Receive a subcontractor delivery/)
    await click(p, p.getByRole('button', { name: 'Start' }).nth(1), 2500)
  } },
}

;(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true, args: [process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
  for (const id of (shotsArg && shotsArg !== 'all' ? shotsArg.split(',') : Object.keys(SHOTS))) {
    for (const lang of LANGS) {
    const s = SHOTS[id], name = lang === 'en' ? id : `${id}-${lang}`
    const [width, height] = s.vp || [1600, 1000]
    const ctx = await b.newContext({ viewport: { width, height }, locale: lang === 'en' ? 'en-GB' : lang })
    // Keep the capture out of the analytics and skip first-visit notices.
    await ctx.addInitScript(() => { try { localStorage.setItem('i18nextLng', 'en'); localStorage.setItem('ifc.analytics.optout', '1') } catch {} })
    const p = await ctx.newPage()
    try {
      if (s.seed) await s.seed(ctx, lang)
      await p.goto(s.url ? `${BASE}${s.url}` : `${BASE}/?model=${MODEL}&lang=en${s.q}`, { waitUntil: 'domcontentloaded', timeout: 90000 })
      await s.run(p, lang)
      if (lang !== 'en') {
        await p.evaluate(async (l) => { await (await import('/src/i18n/config.ts')).default.changeLanguage(l) }, lang)
        await p.waitForTimeout(2000)
      }
      await p.screenshot({ path: `${out}/${name}.png`, type: 'png' })
      console.log('ok', name)
    } catch (e) {
      await p.screenshot({ path: `${out}/${name}-FAILED.png`, type: 'png' }).catch(() => {})
      console.log('FAIL', name, String(e).slice(0, 300))
    }
    await ctx.close()
    }
  }
  await b.close()
})()
