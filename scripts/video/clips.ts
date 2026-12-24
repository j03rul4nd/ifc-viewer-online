// The launch clips. Each one is a short, honest walk through a real screen of
// the workspace preview (/workspace with the pricing preview on) or the free
// delivery tools. Captions live in copy/<lang>.json under clips.<id>.beats.
import type { Page } from 'playwright-core'
import type { Clip, Copy, Point3 } from './types.ts'

// A tender requirement register as a BIM manager keeps it: clauses from an
// EIR, how each is verified, evidence from checked models. Same data as the
// landing captures (scripts/seo/core-landings/capture.cjs), translated by copy/<lang>.json under tender.
export const tender = (tr: Record<string, string> = {}) => {
  const T = (en: string) => tr[en] ?? en
  const at = '2026-12-09T10:00:00.000Z'
  const gid = (i: number) => ('2O2Fr$t4X7Zf8NOew3FL' + 'ABCDEFGHIJ'[i] + 'k').slice(0, 22)
  const ids = (id: string, entity: string, property: string, pset?: string) => ({ kind: 'ids', rule: { id, type: 'requiredProperty', entity, property, ...(pset ? { pset } : {}), severity: 'error' } })
  const ev = (passed: boolean, detail: string, extra = {}) => [{ at, kind: 'ids', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed, detail, ...extra }]
  return {
    format: 'ifc-requirement-register', version: 1, id: 'hn-eir', title: T('Hospital Norte: EIR rev C'),
    sources: [{ id: 'eir', name: 'EIR_Hospital_Norte_revC.pdf' }], updatedAt: at,
    records: [
      { id: 'R-001', ref: '4.2.1', source: { doc: 'eir', page: 12, quote: T('All walls shall carry a fire rating in Pset_WallCommon.') }, text: T('Walls carry a fire rating (Pset_WallCommon.FireRating)'), category: 'model_data', method: ids('w', 'IfcWall', 'FireRating', 'Pset_WallCommon'), owner: T('Architecture'), due: '2026-12-20', status: 'not_met', evidence: ev(false, T('9 of 57 walls fail'), { failing: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(gid) }) },
      { id: 'R-002', ref: '4.2.3', source: { doc: 'eir', page: 12 }, text: T('Doors carry a fire rating'), category: 'model_data', method: ids('d', 'IfcDoor', 'FireRating', 'Pset_DoorCommon'), owner: T('Architecture'), status: 'met', evidence: ev(true, T('14 of 14 doors pass')) },
      { id: 'R-003', ref: '4.3.2', source: { doc: 'eir', page: 13 }, text: T('Every space has a name and a number'), category: 'model_data', method: ids('s', 'IfcSpace', 'Name'), owner: T('Architecture'), status: 'met', evidence: ev(true, T('21 of 21 spaces pass')) },
      { id: 'R-004', ref: '5.1', source: { doc: 'eir', page: 15 }, text: T('File names follow ISO 19650-2 (project-originator-volume-level-type-role-number)'), category: 'naming', method: { kind: 'naming' }, owner: T('All disciplines'), status: 'met', evidence: [{ at, kind: 'naming', fileName: 'HN-ARC-ZZ-XX-M3-A-0001.ifc', passed: true }] },
      { id: 'R-005', ref: '6.2', source: { doc: 'eir', page: 18 }, text: T('Models are delivered in IFC 4 Reference View'), category: 'delivery', method: { kind: 'manual' }, owner: 'BIM manager', status: 'met', evidence: [{ at, kind: 'signoff', passed: true, by: 'L. Méndez' }] },
      { id: 'R-006', ref: '6.4', source: { doc: 'eir', page: 19 }, text: T('No duplicate GlobalIds in any model'), category: 'quality', method: { kind: 'manual' }, owner: T('All disciplines'), due: '2026-12-15', status: 'open', evidence: [] },
      { id: 'R-007', ref: '7.1', source: { doc: 'eir', page: 22 }, text: T('A BIM execution plan is submitted within 30 days of award'), category: 'document', method: { kind: 'document' }, owner: T('Contractor'), due: '2027-01-15', status: 'open', evidence: [] },
      { id: 'R-008', ref: '7.3', source: { doc: 'eir', page: 23 }, text: T('COBie handover for maintainable assets'), category: 'delivery', method: { kind: 'manual' }, owner: T('Contractor'), status: 'not_applicable', override: { status: 'not_applicable', reason: T('Stage 3 delivery: COBie is due at handover'), by: 'L. Méndez', at }, evidence: [] },
    ],
  }
}

const CDE_FRESH = { 'ifc:workspace-cde:v1': null }

export const CLIPS: Clip[] = [
  {
    id: 'files',
    film: ['drop', 'unpacked', 'assign', 'preview'],
    url: '/workspace/files',
    ready: 'Hospital Comarcal',
    local: CDE_FRESH,
    steps: [
      { do: 'drop', target: { css: '[data-testid="cde-dropzone"]' }, file: 'zip', say: 'drop', hold: 200 },
      { do: 'waitText', text: 'HCA_Delivery_R4', timeout: 20000, hold: 300 },
      { do: 'spot', target: { css: 'tr', has: 'HCA_Delivery_R4' }, ms: 1300, hold: 200 },
      { do: 'click', target: { css: 'tr', has: 'HCA_Delivery_R4' }, hold: 1, only: 'v' },
      { do: 'click', target: { css: 'tr:has-text("HCA_Delivery_R4") button[aria-label="Colour and icon"]' }, say: 'colour', only: 'h', hold: 400 },
      { do: 'click', target: { role: ['radio', 'Blue'] }, only: 'h', hold: 300 },
      { do: 'click', target: { css: '[role="dialog"] button', has: 'Save', nth: 'last' }, only: 'h', hold: 500 },
      { do: 'click', target: { text: 'HCA_Delivery_R4' }, say: 'unpacked', hold: 900 },
      { do: 'click', target: { css: 'tr:has-text("A-0004") button[aria-label="Pin to top"]' }, say: 'pin', hold: 800 },
      { do: 'click', target: { css: 'tr:has-text("A-0004") button[aria-label="Assign"]' }, say: 'assign', hold: 400 },
      { do: 'select', target: { css: '[role="dialog"] select' }, value: 'm4', hold: 200 },
      { do: 'type', target: { css: '[role="dialog"] textarea' }, input: '@assignNote', hold: 300 },
      { do: 'click', target: { css: '[role="dialog"] button', has: 'Assign', nth: 'last' }, hold: 900 },
      { do: 'click', target: { text: 'HCA-NOR-ZZ-XX-M3-A-0004.ifc' }, say: 'preview', hold: 100 },
      { do: 'waitText', text: 'Schema', timeout: 60000, hold: 2600 },
    ],
  },
  {
    id: 'workflow',
    film: ['files', 'propose', 'proposed', 'saved'],
    url: '/workspace/workflows/clients',
    ready: 'Client templates',
    local: { 'ifc-ws-client-templates': [] },
    steps: [
      { do: 'click', target: { role: ['button', 'New client template'] }, say: 'bring', hold: 500 },
      { do: 'type', target: { css: '[role="dialog"] input:not([type=file])' }, input: '@client', hold: 400 },
      { do: 'upload', css: '[role="dialog"] input[type=file]', files: ['ids', 'csv'], say: 'files', hold: 1200 },
      { do: 'click', target: { role: ['button', 'Propose'] }, say: 'propose', hold: 400 },
      { do: 'waitText', text: 'Proposed workflow', timeout: 30000 },
      { do: 'spot', target: { css: '[role="dialog"]', has: 'Proposed workflow' }, say: 'proposed', ms: 2600, hold: 300 },
      { do: 'click', target: { role: ['button', 'Save template'] }, say: 'saved', hold: 1200 },
      { do: 'spot', target: { role: ['button', 'Start a project'] }, say: 'start', ms: 1800 },
    ],
  },
  {
    id: 'tender',
    film: ['register', 'evidence', 'bcf'],
    url: '/delivery/',
    ready: 'R-008',
    density: 2.2,
    local: (copy) => ({ 'ifc-tender-register': tender(copy.tender) }),
    steps: [
      { do: 'spot', target: { text: '8 requirements' }, say: 'register', ms: 2200 },
      { do: 'click', target: { text: 'Walls carry a fire rating' }, say: 'evidence', hold: 600 },
      { do: 'scroll', target: { text: '9 of 57 walls fail' }, hold: 300 },
      { do: 'spot', target: { text: '9 of 57 walls fail' }, ms: 2000 },
      { do: 'scroll', target: { text: '8 requirements' }, hold: 200 },
      { do: 'hover', target: { role: ['button', 'Matrix (Excel)'] }, say: 'matrix', hold: 300 },
      { do: 'spot', target: { role: ['button', 'Matrix (Excel)'] }, ms: 1500, hold: 300 },
      { do: 'hover', target: { role: ['button', 'BCF'] }, say: 'bcf', hold: 300 },
      { do: 'spot', target: { role: ['button', 'BCF'] }, ms: 1800 },
    ],
  },
  {
    id: 'gate',
    film: ['every', 'minimum', 'audit'],
    url: '/workspace/quality',
    plan: 'team',
    ready: 'Model versions',
    steps: [
      { do: 'spot', target: { css: 'table', has: 'HCA_ARQ_v6.ifc' }, say: 'every', ms: 2200, only: 'h' },
      { do: 'spot', target: { text: 'HCA_ARQ_v6.ifc' }, say: 'every', ms: 2200, only: 'v' },
      { do: 'spot', target: { text: 'Minimum Health Score to publish' }, say: 'minimum', ms: 2000 },
      { do: 'spot', target: { text: 'A reviewer must approve' }, say: 'reviewer', ms: 1800 },
      { do: 'spot', target: { css: 'tr', has: 'Blocked HCA_EST_v4.ifc: score 71 below 80' }, say: 'audit', ms: 2400, only: 'h' },
      { do: 'spot', target: { text: 'Blocked HCA_EST_v4.ifc: score 71 below 80' }, say: 'audit', ms: 2400, only: 'v' },
    ],
  },
  {
    id: 'search',
    film: ['open', 'files', 'jump'],
    url: '/workspace',
    plan: 'team',
    ready: 'Overview',
    steps: [
      { do: 'press', keys: 'Control+k', badge: ['Ctrl', 'K'], say: 'open', hold: 500, only: 'h' },
      { do: 'click', target: { css: '[data-testid="ws-search-button"]' }, say: 'open', hold: 500, only: 'v' },
      { do: 'type', input: 'hca', say: 'files', hold: 1600 },
      { do: 'press', keys: 'Control+a', hold: 100 },
      { do: 'type', input: '@searchPerson', say: 'people', hold: 1500 },
      { do: 'press', keys: 'Control+a', hold: 100 },
      { do: 'type', input: '@searchFeature', say: 'features', hold: 900 },
      { do: 'hover', target: { css: '[role="dialog"] input' }, hold: 200 },
      { do: 'press', keys: 'Enter', hold: 2200, say: 'jump' },
    ],
  },
  {
    id: 'brand',
    film: ['logo', 'colour', 'preview'],
    url: '/workspace/settings',
    plan: 'team',
    ready: 'Helps us order the tools you see first.',
    steps: [
      { do: 'click', target: { role: ['tab', 'Brand'] }, say: 'once', hold: 900, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'brand', say: 'once', hold: 900, only: 'v' },
      { do: 'type', target: { label: 'Company name' }, input: 'Estudio Norte BIM', hold: 400 },
      { do: 'upload', css: 'input[type=file]', files: ['logo'], say: 'logo', hold: 900 },
      { do: 'fill', target: { css: 'input[type=color]' }, value: '#1d4ed8', say: 'colour', hold: 900 },
      { do: 'zoom', target: { css: 'img[alt="Your logo"]' }, scale: 1.8, say: 'preview', ms: 2400 },
      { do: 'click', target: { role: ['button', 'Save'] }, say: 'everywhere', hold: 1600 },
    ],
  },
  {
    id: 'roles',
    film: ['create', 'free', 'toggle'],
    url: '/workspace/team',
    density: 1.5, // the role builder needs the room in longer languages
    plan: 'team',
    ready: 'Paid seats',
    steps: [
      { do: 'click', target: { role: ['tab', 'Roles'] }, say: 'roles', hold: 1400, only: 'h' },
      { do: 'select', target: { css: 'select[data-tour="tabs"]' }, value: 'roles', say: 'roles', hold: 1400, only: 'v' },
      { do: 'click', target: { role: ['button', 'Create a role'] }, say: 'create', hold: 700 },
      { do: 'type', target: { css: '[role="dialog"] input' }, input: '@roleName', hold: 400 },
      { do: 'select', target: { css: '[role="dialog"] select' }, value: 'reviewer', say: 'free', hold: 900 },
      { do: 'spot', target: { css: '[role="dialog"] aside' }, say: 'plain', ms: 2400 },
      { do: 'click', target: { role: ['switch', 'Files: Can edit'] }, say: 'toggle', hold: 1800 },
    ],
  },
]

/** Clip order in the launch film. */
export const FILM = ['files', 'workflow', 'tender', 'gate', 'search', 'brand', 'roles']

// ── Clips of the blog articles (--set articles) ──────────────────────────────
// One action each, on our own reference models. The models ship with the site.

const POBLENOU = '/models/poblenou/BCN-IVO-ZZ-XX-M3'

/** The models are in; the view is wide, on warm paper, without the grid, the tree or the offers. */
const stage = (models: number, from: Point3, look: Point3, keepDrawer = false) => async (page: Page, copy: Copy) => {
  await page.waitForFunction((n) => (globalThis as any).__ifcViewer?.getLoadedModelIds().length === n, models, { timeout: 240000 })
  await page.waitForTimeout(9000)
  // Every text of the interface in the clip's language before anything is recorded.
  await page.evaluate(async (lang) => {
    const m = '/src/i18n/config.ts', i18n = (await import(m)).default
    await i18n.changeLanguage(lang); await i18n.loadNamespaces(Object.keys(i18n.getDataByLanguage('en') ?? {}))
  }, copy.lang)
  await page.waitForFunction(([en, own]) => en === own || !document.body.innerText.includes(en), ['SPATIAL TREE', copy.lang === 'en' ? 'SPATIAL TREE' : ''] as const, { timeout: 30000 })
  await page.addStyleTag({ content: '[data-testid="founder-card"],[data-testid="lidar-offer"],[data-testid="lidar-offer-pill"],.fixed.left-4.z-50.select-none{display:none!important}' })
  await page.evaluate((keep) => {
    const shown = (e: Element) => e.getBoundingClientRect().width > 0
    const d = document.querySelector('[data-bottom-drawer="validation"]')
    if (!keep && d && d.getBoundingClientRect().height > 60) {
      const top = d.getBoundingClientRect().top
      ;[...d.querySelectorAll('button')].filter((b) => shown(b) && b.getBoundingClientRect().top - top < 45).sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0]?.click()
    }
    ;[...document.querySelectorAll('button')].find((b) => { const r = b.getBoundingClientRect(); return r.width && (b.textContent?.trim().length ?? 0) < 3 && r.y < 80 && r.y > 50 && r.x > 130 && r.x < 260 })?.click()
  }, keepDrawer)
  // The selection column is empty here, and the file badge says nothing to the viewer of the clip.
  await page.evaluate(async () => {
    const m = '/src/stores/'
    ;(await import(`${m}uiStore.ts`)).useUIStore.getState().setSidebarExpanded(false)
    ;(await import(`${m}dualScreenStore.ts`)).useDualScreenStore.getState().setPref('off')
    let e = [...document.querySelectorAll<HTMLElement>('body *')].find((x) => !x.children.length && /^Web(GPU|GL2?)$/.test(x.textContent?.trim() ?? '')) as HTMLElement | null | undefined
    while (e && getComputedStyle(e).position !== 'absolute' && getComputedStyle(e).position !== 'fixed') e = e.parentElement
    if (e && e.getBoundingClientRect().height < 80) e.style.display = 'none'
  })
  await page.waitForTimeout(1500)
  await page.evaluate(([from, look]) => {
    const v = (globalThis as any).__ifcViewer
    v.setBackground({ preset: 'custom', mode: 'solid', top: '#f5ebdd', bottom: '#f5ebdd' }); v.setGridVisible(false)
    v.setLighting({ sky: '#ffffff', ground: '#e9dccb', ambient: 2.1, key: '#fff6e8', keyIntensity: 2.2, azimuth: 35, elevation: 48, fill: '#ffffff', fillIntensity: 0.7 })
    v.setCameraLookAt({ x: from[0], y: from[1], z: from[2] }, { x: look[0], y: look[1], z: look[2] }, false)
  }, [from, look] as const)
  await page.waitForTimeout(2000)
}

/** The ground storey of Poblenou between two bays, cut open; the duct in the app's highlight red. */
const openGroundStorey = async (page: Page) => {
  await page.evaluate(async () => {
    const v = (globalThis as any).__ifcViewer, [duct] = await v.findElements({ name: 'Supply Duct Spine - Ground' }), keep: object[] = []
    for (const c of ['IFCSLAB', 'IFCBEAM', 'IFCCOLUMN', 'IFCDUCTSEGMENT']) for (const e of await v.findElements({ ifcClass: c })) {
      const b = await v.getElementsBox([e.expressId], e.modelId)
      if (b && b.min.y < 3.95 && b.max.y < 4.3) keep.push({ expressId: e.expressId, modelId: e.modelId })
    }
    v.isolateElements(keep, true)
    await v.setPresentationLook({ base: 'clay', baseColor: '#D8D0C4', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true, overrides: [{ modelId: duct.modelId, ids: [duct.expressId], color: '#d6402b' }] })
    const s = v.getSections(); await s.enableBox('model'); s.setGizmosVisible(false); s.setPocheColor('#b9ad9a')
    s.setBoxRange('x', { min: 5.6, max: 30.4 }, true); s.setBoxRange('y', { min: 9.5, max: 23 }, true)
  })
  await page.waitForTimeout(2500)
}

/** The empty selection column is closed, or the take stops: it must never be in the frame. */
const noSelectionPanel = async (page: Page) => {
  const open = () => page.evaluate(() => [...document.querySelectorAll('[data-properties-panel]')].some((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.left < innerWidth - 40 && getComputedStyle(e).visibility !== 'hidden' && getComputedStyle(e).opacity !== '0' }))
  for (let i = 0; i < 3 && await open(); i++) {
    await page.evaluate(async () => { const m = '/src/stores/uiStore.ts'; (await import(m)).useUIStore.getState().setSidebarExpanded(false) })
    await page.waitForTimeout(1200)
    // A hot-updated page has its own copy of the store: Escape reaches the panel itself.
    if (await open()) { await page.keyboard.press('Escape'); await page.waitForTimeout(900) }
  }
  if (await open()) throw new Error('the selection column is open')
}

/** Move the camera back and sideways until the whole hall projects into the free area left of the table; the take stops if it cannot. */
const fitLeftOfTable = async (page: Page) => {
  const seen = await page.evaluate(async () => {
    const v = (globalThis as any).__ifcViewer, id = v.getLoadedModelIds()[0], ids: number[] = []
    for (const c of ['IFCBEAM', 'IFCCOLUMN', 'IFCMEMBER', 'IFCPLATE']) for (const e of await v.findElements({ ifcClass: c })) ids.push(e.expressId)
    const b = await v.getElementsBox(ids, id), P = (a: number[]) => ({ x: a[0], y: a[1], z: a[2] })
    const corners = [b.min.x, b.max.x].flatMap((x) => [b.min.y, b.max.y].flatMap((y) => [b.min.z, b.max.z].map((z) => ({ x, y, z }))))
    const c = v.getCanvas().getBoundingClientRect(), table = document.querySelector('[data-tour="steel-table"]')!
    let card: Element = table; while (card.parentElement && card.parentElement.getBoundingClientRect().width < innerWidth * 0.6) card = card.parentElement
    const free = { x0: c.left + 34, x1: card.getBoundingClientRect().left - 28, y0: 84, y1: innerHeight * 0.7 }
    const dir = [0.62, -0.42, -0.66], n = Math.hypot(...dir), d = dir.map((q) => q / n), h = Math.hypot(d[0], d[2]), right = [-d[2] / h, 0, d[0] / h], up = [right[1] * d[2] - right[2] * d[1], right[2] * d[0] - right[0] * d[2], right[0] * d[1] - right[1] * d[0]]
    let target = [(b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2], dist = 60, box = { x0: 0, x1: 0, y0: 0, y1: 0 }
    for (let i = 0; i < 14; i++) {
      v.setCameraLookAt(P(target.map((q, k) => q - d[k] * dist)), P(target), false)
      await new Promise((f) => setTimeout(f, 350))
      const p = v.projectToScreen(corners).map((q: { x: number; y: number }) => [q.x + c.left, q.y + c.top])
      box = { x0: Math.min(...p.map((q: number[]) => q[0])), x1: Math.max(...p.map((q: number[]) => q[0])), y0: Math.min(...p.map((q: number[]) => q[1])), y1: Math.max(...p.map((q: number[]) => q[1])) }
      const k = Math.max((box.x1 - box.x0) / (free.x1 - free.x0), (box.y1 - box.y0) / (free.y1 - free.y0)) * 1.02
      // Metres per pixel at the hall, from its own size on screen.
      const perPx = (2 * dist * Math.tan((v.getCameraViewpoint().fovDeg * Math.PI) / 360)) / c.height
      const dx = ((box.x0 + box.x1) / 2 - (free.x0 + free.x1) / 2) * perPx, dy = ((box.y0 + box.y1) / 2 - (free.y0 + free.y1) / 2) * perPx
      target = target.map((q, j) => q + right[j] * dx - up[j] * dy); dist *= 1 + (k - 1) * 0.8
    }
    v.setCameraLookAt(P(target.map((q, k) => q - d[k] * dist)), P(target), false)
    return { box, free }
  })
  const { box, free } = seen, off = 6
  if (box.x0 < free.x0 - off || box.x1 > free.x1 + off || box.y0 < free.y0 - off || box.y1 > free.y1 + off) throw new Error(`the hall does not fit: ${JSON.stringify(seen)}`)
  console.log('    hall on screen', JSON.stringify(seen))
}

/** The steel takeoff, calculated, beside the whole hall. */
const steelTable = async (page: Page) => {
  // Darker than the paper: the thin members read at a glance.
  await page.evaluate(() => (globalThis as any).__ifcViewer.setPresentationLook({ base: 'clay', baseColor: '#3f5f86', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true }))
  await page.evaluate(async () => { const m = '/src/stores/steelStore.ts'; (await import(m)).useSteelStore.getState().setOpen(true) })
  await page.locator('[data-tour="steel-bar"] button').first().click()
  await page.waitForFunction(() => /32[.,\s\u202f\u00a0]?763[.,]8/.test(document.querySelector('[data-tour="steel-table"] tfoot')?.textContent ?? ''), null, { timeout: 60000 })
  await noSelectionPanel(page)
  await page.waitForTimeout(1200)
  await fitLeftOfTable(page)
}

/** Structure in clay and the duct of the issue in the highlight red. */
const clayWithDuct = async (page: Page) => {
  await page.evaluate(async () => {
    const v = (globalThis as any).__ifcViewer, [duct] = await v.findElements({ name: 'Supply Duct Spine - Ground' })
    if (!duct) throw new Error('duct not found')
    await v.setPresentationLook({ base: 'clay', baseColor: '#d3cabc', baseOpacity: 1, focusTypes: [], focusColor: null, hideGrid: true, overrides: [{ modelId: duct.modelId, ids: [duct.expressId], color: '#d6402b' }] })
  })
  await page.waitForTimeout(1500)
}

/** Poblenou from the street, and the saved view under its duct. */
const STREET: { from: Point3; look: Point3 } = { from: [-13, 12, 27], look: [6, 5, -9] }
const DUCT_VIEW: { from: Point3; look: Point3 } = { from: [9.5, 1.8, -3], look: [14.6, 3, -14.4] }
/** The clear height under the duct (2.65 m, as the Clear height tool measures it) kept as one BCF issue with its view, as "Capture view" stores it. */
const ductIssue = async (page: Page, copy: Copy) => {
  await page.evaluate(async ([title, text, who, view]) => {
    const v = (globalThis as any).__ifcViewer, src = '/src/'
    const at = (p: readonly number[]) => ({ x: p[0], y: p[1], z: p[2] })
    // The value comes from the model: top of the slab to the underside of the duct.
    const [duct] = await v.findElements({ name: 'Supply Duct Spine - Ground' }), under = (await v.getElementsBox([duct.expressId], duct.modelId)).min.y
    if (Math.abs(under - 2.65) > 0.0005) throw new Error(`the duct is at ${under} m`)
    v.setCameraLookAt(at(view.from), at(view.look), false)
    v.getMeasure().restore([{ kind: 'distance', name: null, visible: true, source: 'headroom', points: [{ x: 12.4, y: 0, z: -14.4 }, { x: 12.4, y: under, z: -14.4 }] }])
    await new Promise((r) => setTimeout(r, 2500))
    const { useBcfStore } = await import(`${src}stores/bcfStore.ts`), { measureAnnotations } = await import(`${src}lib/measure/bcf-measure.ts`)
    const m = v.getMeasure().getSnapshot(), a = measureAnnotations(m.items, m.settings, () => 'Clear height'), cam = v.getCameraViewpoint()
    useBcfStore.getState().setTopics([{
      guid: crypto.randomUUID(), title, description: text, status: 'Open', topicType: 'Issue', priority: 'High', assignedTo: who, creationDate: new Date().toISOString(), creationAuthor: 'BIM', comments: [], source: 'generated',
      viewpoints: [{ guid: crypto.randomUUID(), snapshotBase64: v.takeSnapshot(), cameraPosition: cam.position, cameraDirection: cam.direction, cameraUp: cam.up, fieldOfView: cam.fovDeg, aspectRatio: cam.aspect, lines: a.lines, measurements: a.measurements }],
    }])
    v.clearMeasurements()
  }, [copy.inputs.issueTitle, copy.inputs.issueText, copy.inputs.issueTo, DUCT_VIEW] as const)
}

/** One view from edge to edge: no split screen, no tree, no selection column. */
const oneView = (drawer = false) => ({ 'ifc-dual-screen:v1': { pref: 'off' }, 'ifc-ui-columns:v1': { tree: false, sidebar: false, validation: drawer } })

export const ARTICLE_CLIPS: Clip[] = [
  {
    // check-clearances-ifc-model, "Clear height in one click"
    id: 'ifc-clear-height-under-duct', orients: ['h'], local: oneView(), hookFirst: true, hookMs: 1700, endMs: 1500,
    url: `/?validate=0&view=iso&model=${POBLENOU}-S-0001.ifc,${POBLENOU}-M-0001.ifc`,
    ready: 'Home',
    before: [
      { do: 'call', run: stage(2, [12, 3.2, 3.5], [21, 1, -14.4]) },
      { do: 'click', target: { role: ['button', 'Measure'], exact: true }, hold: 900 },
      { do: 'click', target: { role: ['radio', 'Clear height'] }, hold: 900 },
      // After the tool is on: the look also clears the hover tint the pointer left on the slab.
      { do: 'call', run: openGroundStorey },
    ],
    steps: [
      { do: 'tap3d', at: [12.5, 0, -14.4], hold: 400 },
      { do: 'push', at3d: [12.8, 1.4, -14.4], scale: 2, ms: 750, say: 'under', hold: 1100 },
      { do: 'push', ms: 650 },
      { do: 'tap3d', at: [15.5, 0, -11.2], hold: 400 },
      { do: 'push', at3d: [15.2, 1.8, -11.2], scale: 2, ms: 750, say: 'beside', hold: 1100 },
      { do: 'push', ms: 750, say: 'rule', sayLeft: true, hold: 1300 },
    ],
  },
  {
    // steel-tonnage-from-ifc-model, "Get the list in the browser"
    id: 'ifc-steel-profile-row-to-pieces', orients: ['h'], local: oneView(), hookFirst: true, hookMs: 2000, endMs: 1500, density: 1.5, captionLeft: true,
    url: '/?validate=0&view=iso&model=/models/steel-demo/steel-hall.ifc',
    ready: 'Home',
    before: [
      { do: 'call', run: stage(1, [-9, 15.3, 23.5], [24.4, -3.6, -3.4]) },
      { do: 'call', run: steelTable },
    ],
    steps: [
      // No zoom: the row and all its pieces stay in the frame together.
      { do: 'click', target: { css: '[data-tour="steel-table"] tbody tr', has: 'HEA300' }, hold: 200 },
      { do: 'wait', ms: 50, say: 'columns', hold: 2600 },
      { do: 'click', target: { css: '[data-tour="steel-table"] tbody tr', has: 'IPE400' }, hold: 200 },
      { do: 'wait', ms: 50, say: 'rafters', hold: 2600 },
    ],
  },
  {
    // shared-bcf-issues-small-teams, "What you can already do for free"
    id: 'ifc-bcf-issue-back-to-view', orients: ['h'], local: oneView(true), hookFirst: true, hookMs: 2000, endMs: 1500, captionTop: 'left',
    url: `/?validate=0&view=iso&model=${POBLENOU}-S-0001.ifc,${POBLENOU}-M-0001.ifc`,
    ready: 'Home',
    before: [
      { do: 'call', run: stage(2, STREET.from, STREET.look, true) },
      { do: 'call', run: clayWithDuct },
      { do: 'call', run: ductIssue },
      { do: 'click', target: { css: '[data-bottom-drawer="validation"] button', has: 'BCF' }, hold: 600 },
      { do: 'hover', target: { css: '[data-bottom-drawer] img' }, hold: 500 },
      { do: 'call', run: stage(2, STREET.from, STREET.look, true) },
      { do: 'call', run: clayWithDuct },
    ],
    steps: [
      { do: 'click', target: { css: '[data-bottom-drawer] button[title="Go to viewpoint"]' }, hold: 1500 },
      { do: 'push', at3d: [13.6, 2, -14.4], scale: 1.5, say: 'view', hold: 1700 },
      { do: 'push', ms: 800, say: 'works', hold: 1500 },
    ],
  },
]
