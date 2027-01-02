// ─── Proof captures ───────────────────────────────────────────────────────────
// The pictures that back the paid offers on /pricing/, the offer pages and the
// home: the product itself, with the numbers it actually computed. Nothing is
// mocked or retouched — every figure on these pictures (deliveries accepted,
// clashes, issues, FPS) is what the app printed in this run, and the script
// logs those figures so the alt texts can be checked against them.
//
//   npx vite --port 3341
//   (with VITE_FEATURE_GIS, _POINTCLOUD, _SOLAR and _VIDEO=true, as in production: without them the Map button and others are missing)
//   node scripts/seo/proof-captures/capture.cjs [--base http://localhost:3341] [--only clash-isolated,…] [--lang en,de,…] [--raw <dir>]
//
// One file per language: the screen is set up in English, then the app's own
// language switch is used and the same view is taken again. English keeps the
// plain name, the rest get -<lang> (src/lib/blog-image-lang.ts).
//
// Writes public/screens/proof/<id>.jpg and <id>.webp at 2× (1.5× when a 2×
// picture does not fit in 200 KB). JPEG and WebP are encoded by a canvas in the
// same browser (no sharp here). Needs a local Chrome (CHROME_PATH).
//
// The heavy-model notice is measured, not staged: the Shanghai Tower IFC
// (90 MB) is opened in a browser without a GPU (software rendering, like a
// low-end laptop) and orbited until the viewer's own FPS monitor reports it.

const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = arg('base', 'http://localhost:3341').replace(/\/$/, '')
const ONLY = arg('only', '').split(',').filter(Boolean)
const RAW = arg('raw', '')
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const OUT = path.resolve(arg('out', path.join(ROOT, 'public/screens/proof')))
const MAX_BYTES = 200 * 1024
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const GPU = [process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
/** The cut-off founder offer, out of the picture. */
const noOffer = (page) => page.addStyleTag({ content: '[data-testid="pain-card"]{display:none!important}' })

async function setLang(page, lang) {
  await page.evaluate(async (l) => { await (await import('/src/i18n/config.ts')).default.changeLanguage(l) }, lang)
  await page.waitForTimeout(1800)
}

const VELA = '/models/hotel-vela/BCN-IVO-ZZ-XX-M3'
const HOTEL = `${VELA}-A-0002.ifc,${VELA}-S-0002.ifc,${VELA}-M-0002.ifc`
const TOWER = '/models/shanghai-tower/SHA-IVO-SHANGHAI-TOWER-A-0001.ifc'
const DRAWER = '[data-bottom-drawer="validation"]'
const FAIL_MODEL = '/src/lib/ids/ids-fixtures/attribute/fail-attributes_with_empty_strings_always_fail.ifc'

/** Top-left 560×350 (16:10) of the validation drawer, below its resize strip: readable in a /pricing/ card. */
async function drawerClip(page) {
  const b = await page.locator(DRAWER).first().boundingBox()
  return { x: b.x, y: b.y + 21, width: 560, height: Math.min(b.height - 21, 350) }
}

const sleep = (page, ms) => page.waitForTimeout(ms)
const text = (page) => page.evaluate(() => document.body.innerText)
const waitText = (page, re, timeout = 180000) => page.waitForFunction((s) => new RegExp(s).test(document.body?.innerText ?? ''), re.source, { timeout, polling: 500 })

/** Open a route with a clean profile: no remembered panels, no analytics. */
async function open(page, url, { theme, plan } = {}) {
  await page.goto(`${BASE}/favicon.svg`, { waitUntil: 'commit' })
  await page.evaluate(({ theme, plan }) => {
    localStorage.clear(); sessionStorage.clear()
    localStorage.setItem('ifc.analytics.optout', '1')
    if (theme) { localStorage.setItem('lp-theme', theme); localStorage.setItem('ifc-theme', theme) }
    if (plan) { sessionStorage.setItem('ifc:preview-pricing', '1'); sessionStorage.setItem('ifc:preview-plan', plan) }
  }, { theme, plan })
  await page.goto(BASE + url, { waitUntil: 'load', timeout: 180000 })
}

/** Viewer: wait until every model is in and the load card is gone. */
async function viewerReady(page) {
  await waitText(page, /All models loaded|Health Score|Model ready to validate/, 240000).catch(() => {})
  await page.waitForSelector('canvas', { timeout: 240000 })
  await sleep(page, 4000)
}

/** Put the left tree away so the 3D view gets the room. */
async function hideTree(page) {
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => { const r = x.getBoundingClientRect(); return r.y < 80 && r.y > 50 && r.x > 150 && r.x < 260 })
    b?.click()
  })
  await sleep(page, 800)
}

async function collapseDrawer(page) {
  const c = page.locator(DRAWER).getByRole('button', { name: 'Collapse panel' })
  if (await c.count()) { await c.first().click(); await sleep(page, 900) }
}

async function openClash(page) {
  await page.getByRole('button', { name: 'Tools', exact: true }).first().click(); await sleep(page, 800)
  await page.getByText('Clash detection').first().click(); await sleep(page, 2500)
  await page.getByRole('button', { name: 'Run tests' }).first().click()
  await waitText(page, /issues from \d+ clashes/)
  await sleep(page, 1500)
}

/** Open or close the ignore rules; a language switch closes them. */
async function toggleRules(page, open) {
  const shown = async () => (await page.locator('input[type=checkbox]:visible').count()) > 4
  await sleep(page, 2500) // the switch reloads the panel: wait until it settles
  for (let i = 0; i < 4 && (await shown()) !== open; i++) {
    const name = await page.evaluate(async () => (await import('/src/lib/clash/i18n.ts')).clashText((await import('/src/i18n/config.ts')).default.resolvedLanguage, 'rules'))
    await page.locator('button').filter({ hasText: name }).first().click(); await sleep(page, 1200)
  }
  if ((await shown()) !== open) throw new Error('the ignore rules did not ' + (open ? 'open' : 'close'))
}

/** Delivery demo: all four checked, decided as the checks say. */
async function deliveryDecided(page) {
  await waitText(page, /\d of 4 meet the requirements/, 240000)
  await sleep(page, 1500)
  const rows = page.locator('tr, [role=row], li').filter({ has: page.getByRole('button', { name: 'Accept', exact: true }) })
  const names = ['A-0001', 'S-0001', 'M-0001', 'HelloWorld']
  for (const n of names) {
    const row = page.locator('div, tr').filter({ hasText: n }).filter({ has: page.getByRole('button', { name: 'Reject', exact: true }) }).last()
    const meets = n === 'A-0001'
    await row.getByRole('button', { name: meets ? 'Accept' : 'Reject', exact: true }).first().click()
    await sleep(page, 300)
  }
  void rows
  await waitText(page, /1 of 4 deliveries accepted/, 10000)
  await page.mouse.move(5, 5)
  await sleep(page, 800)
}

/** From the "N of 4 meet" line to the end of the submissions table. Marked while the page is in English, measured in any language. */
async function markDelivery(page) {
  await page.evaluate(() => {
    const h = [...document.querySelectorAll('h1,h2,h3,p,div')].find((e) => /^\d of 4 meet the requirements$/.test(e.textContent.trim()))
    const fixes = [...document.querySelectorAll('*')].filter((e) => /^Fix: Rename the file/.test(e.textContent.trim()))
    h.dataset.capTop = '1'; fixes[fixes.length - 1].dataset.capEnd = '1'
  })
}
async function deliveryClip(page) {
  return page.evaluate(() => {
    const box = document.querySelector('[data-cap-top]').getBoundingClientRect(), end = document.querySelector('[data-cap-end]').getBoundingClientRect()
    const top = box.top + window.scrollY - 18
    return { x: 120, y: top, width: 1040, height: end.bottom + window.scrollY + 34 - top }
  })
}
const deliveryMarked = async (page) => { await deliveryDecided(page); await markDelivery(page) }

/** The passing file's details open, its report button marked for any language. */
async function reportReady(page) {
  await deliveryDecided(page)
  await page.getByRole('button', { name: 'Details' }).first().click(); await sleep(page, 800)
  await page.getByRole('button', { name: 'Report', exact: true }).first().evaluate((b) => { b.dataset.capReport = '1' })
}
/** Download the report in the page's language and open it in its own tab. */
async function openReport(page, { tmp, context }) {
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.locator('[data-cap-report]').click()])
  const file = path.join(tmp, `${Date.now()}-${dl.suggestedFilename()}`); await dl.saveAs(file)
  const doc = await context.newPage()
  await doc.setViewportSize({ width: 1280, height: 900 })
  await doc.goto('file://' + (file.startsWith('/') ? '' : '/') + file.replace(/\\/g, '/')); await sleep(doc, 1200)
  return doc
}

/** A piece of the report that starts at its title, wherever the layout puts it. */
async function fromTitle(doc, width, height) {
  const r = await doc.evaluate(() => { const b = (document.querySelector('h1') || document.body).getBoundingClientRect(); return { x: b.x, y: b.y } })
  return { x: Math.max(0, r.x - 20), y: Math.max(0, r.y - 20), width, height }
}

/** The size and place of the solution pages' pictures, seen with the Project plan. */
const SOLUTION = { width: 1280, height: 786, plan: 'reception', out: 'public/images/solutions', webp: [800, 1600] }

/** Figures of the clash article (public/blog/images): same frame, every figure in the language of the page. */
const ARTICLE = { ...SOLUTION, out: 'public/blog/images', blog: true }

/**
 * The viewer and its checker in the comparison posts, the fix hub and the lead mails.
 * Each job is driven in English and then shown in every language.
 */
const CHECKER = { ...ARTICLE, width: 1440, height: 810, theme: 'light', url: `/?lang=en&view=iso&model=${VELA}-A-0002.ifc` }
const POBLENOU = ['A', 'S', 'M'].map((d) => `/models/poblenou/BCN-IVO-ZZ-XX-M3-${d}-0001.ifc`).join(',')
const isoView = async (page, fill = 0.8) => { await page.evaluate((f) => globalThis.__ifcViewer.setCameraPreset('iso', { fill: f, animate: false }), fill); await sleep(page, 2200) }
async function checked(page) {
  await page.locator('[data-testid="show-3d-chip"]').first().waitFor({ timeout: 240000 }); await sleep(page, 3000)
  await isoView(page); await page.mouse.move(700, 3)
}
/** Show the nth ranked issue in 3D and step to one of its elements. */
async function showIssue(page, nth, steps) {
  await checked(page)
  await page.locator('[data-testid="show-3d-chip"]').nth(nth).click(); await sleep(page, 1500)
  for (let i = 0; i < steps; i++) { await page.getByTitle('Next issue').first().click(); await sleep(page, 700) }
  await sleep(page, 1200); await isoView(page); await page.mouse.move(700, 3)
}
/** The drawer at full height, with the group of one rule open. */
async function issueList(page, rule) {
  await checked(page)
  await page.getByRole('button', { name: 'Maximize panel' }).click(); await sleep(page, 1200)
  if (rule) {
    const head = page.locator('[data-bottom-drawer] button').filter({ hasText: rule }).last()
    await head.click(); await sleep(page, 1200)
    // A model with few rules opens its groups already: a second click opens it again.
    if (await head.evaluate((el) => !el.nextElementSibling && !el.parentElement.nextElementSibling?.innerText.includes('HOW TO FIX'))) { await head.click(); await sleep(page, 1200) }
    await head.evaluate((el) => { el.style.scrollMarginTop = '84px'; el.scrollIntoView({ block: 'start' }) }); await sleep(page, 800)
  }
  await page.mouse.move(700, 3)
}
async function idsSample(page, sample) {
  await checked(page)
  await page.getByRole('button', { name: 'Check', exact: true }).first().click(); await sleep(page, 800)
  await page.getByText('Check against IDS…').click(); await sleep(page, 1500)
  await page.getByText(sample, { exact: true }).click()
  await page.getByRole('button', { name: 'Run check' }).click()
  await page.waitForFunction(() => /\d+ Validated/.test(document.querySelector('[role=dialog]')?.innerText ?? ''), null, { timeout: 180000 }); await sleep(page, 1000)
}
/** Three models of one building, with the element under a point of the view selected. */
async function federated(page, x, y) {
  await page.waitForFunction(() => document.querySelectorAll('[data-testid="model-thumb"]').length >= 3, null, { timeout: 240000 }); await sleep(page, 9000)
  await foldDrawer(page); await sleep(page, 1200); await isoView(page, 0.75)
  await page.mouse.click(x, y); await sleep(page, 2500); await page.mouse.move(700, 3)
}

// Models we may show: the TU Wien apartment building (CC BY 4.0, public/models/tuwien-vienna) and our Hotel Vela.
const VIENNA = '/?lang=en&validate=0&model=/models/tuwien-vienna/vienna-apartment-building.ifc'
const VELA_MAP = `/?lang=en&validate=0&model=${VELA}-A-0002.ifc,${VELA}-S-0002.ifc`
// As the alt text of each version of the article quotes it.
const HIDE_WINDOWS = { en: 'hide the windows', es: 'oculta las ventanas', de: 'Fenster ausblenden', fr: 'masquer les fenêtres', pt: 'ocultar as janelas', it: 'nascondi le finestre', ca: 'amaga les finestres', zh: '隐藏窗户', ja: '窓を非表示', th: 'ซ่อนหน้าต่าง' }
const modelsReady = (n) => async (page) => {
  await page.waitForFunction((k) => document.querySelectorAll('[data-testid="model-thumb"]').length >= k, n, { timeout: 240000 }); await sleep(page, 15000)
}
/** The Map panel in advanced mode, on the official Catalan aerial photo under the Barcelona hotel. */
async function mapPanel(page) {
  await page.getByTestId('toolbar-map').click(); await sleep(page, 1500)
  await page.getByText('Advanced', { exact: true }).first().click(); await sleep(page, 1200)
  await page.getByRole('button', { name: 'Show on map', exact: true }).first().click(); await sleep(page, 12000)
  // The offer of the official LiDAR tile, closed: the picture is about the basemaps.
  await page.evaluate(() => {
    let el = [...document.querySelectorAll('*')].find((e) => e.childElementCount === 0 && e.textContent.trim() === 'Official LiDAR of this area')
    for (let i = 0; el && i < 6; i++, el = el.parentElement) { const x = [...el.querySelectorAll('button')].find((b) => b.textContent.trim() === '×'); if (x) { x.click(); break } }
  }); await sleep(page, 800)
  await foldDrawer(page); await sleep(page, 1500)
  await page.getByRole('button', { name: /ICGC · ortofoto/ }).first().click(); await sleep(page, 15000)
  await page.mouse.move(700, 3)
}

/** Figures of the delivery articles: the page's own demo, from one line of the page to another. */
const DELIVERY = { ...ARTICLE, width: 1280, height: 1700, url: '/delivery/?demo=1', theme: 'light' }
const MODELS = path.join(ROOT, 'public/models/poblenou/BCN-IVO-ZZ-XX-M3-')
const deliveryTab = async (page, n) => { await page.locator('[data-cap-tab], [role=tab]').nth(n).click(); await sleep(page, 900) }
const dropIfc = (page, files) => page.locator('input[type=file][accept*=".ifc"]').setInputFiles(files)
/** The column of the page (1040 px with its margin), from `top` to `bottom`: selectors measured in any language. */
const column = (top, bottom, max = 760) => (page) => page.evaluate(([a, b, m]) => {
  const y = (s, edge) => document.querySelector(s).getBoundingClientRect()[edge] + window.scrollY
  const from = Math.max(0, y(a, 'top') - 22)
  return { x: 110, y: from, width: 1060, height: Math.min(m, (b ? y(b, 'bottom') + 22 : 1e9) - from) }
}, [top, bottom, max])
const decide = async (page, file, answer) => {
  const row = page.locator('div, tr').filter({ hasText: file }).filter({ has: page.getByRole('button', { name: 'Reject', exact: true }) }).last()
  await row.getByRole('button', { name: answer, exact: true }).first().click(); await sleep(page, 400)
}
/** Save one of the files a row offers (report, JSON…) and return its path. */
async function saveRow(page, file, button, tmp) {
  const row = page.locator('div, tr').filter({ hasText: file }).filter({ has: page.getByRole('button', { name: 'Details' }) }).last()
  await row.getByRole('button', { name: 'Details' }).first().click(); await sleep(page, 900)
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 60000 }), page.getByRole('button', { name: button, exact: true }).first().click()])
  const to = path.join(tmp, dl.suggestedFilename()); await dl.saveAs(to)
  return to
}

/**
 * The LiDAR replays and the video surface of the spatial articles. These panels
 * are behind build flags: start Vite with VITE_FEATURE_POINTCLOUD=true
 * VITE_FEATURE_VIDEO=true. A replay takes its name in the language it was
 * started in, so the model is opened again in each one.
 */
const store = (page, file, name, calls) => page.evaluate(async ([file, name, calls]) => {
  const s = (await import(`/src/stores/${file}.ts`))[name].getState()
  for (const [fn, value] of calls) s[fn](value)
}, [file, name, calls])
const DRAWINGS_DEMO = 'validate=0&model=/models/poblenou/BCN-IVO-ZZ-XX-M3-A-0001.ifc&scan=/models/poblenou/poblenou-site-scan.las&drawings=plan'
const drawingsJob = (query, then) => ({ ...ARTICLE, ownPages: true, width: 1600, height: 900, theme: 'light', url: '/tracking-globe/index.html', run: async () => {}, each: async (page, { context, lang }) => {
  const view = await context.newPage()
  await open(view, `/?lang=${lang}&${query}`, { theme: 'light' }); await noOffer(view)
  const dock = view.locator('body'), t = require(path.join(ROOT, 'src/locales', lang, 'drawings.json'))
  await view.waitForFunction((x) => [...document.querySelectorAll('button')].some((b) => b.textContent.trim() === x), t.tabs.create, { timeout: 240000 })
  await sleep(view, 25000); await foldDrawer(view); await sleep(view, 1500)
  // The demo scan is white: by height, so it stands out from the light background.
  if (query === DRAWINGS_DEMO) await store(view, 'pointCloudStore', 'usePointCloudStore', [['setDisplay', { colorMode: 'elevation' }]])
  await isoView(view, 0.75)
  if (query === DRAWINGS_DEMO) { await view.mouse.move(490, 470); await view.mouse.wheel(0, -120); await sleep(view, 2500) }
  await then(view, { t, dock, tab: async (k) => { await view.getByRole('tab', { name: t.tabs[k], exact: true }).or(view.getByRole('button', { name: t.tabs[k], exact: true })).last().click(); await sleep(view, 1200) } })
  await view.mouse.move(700, 3); await sleep(view, 800)
  return view
} })
/** Step back and move the model out from under the panel on the right. */
async function frameLeft(page, back, dx) {
  const c = await page.locator('canvas').first().boundingBox()
  const x = c.x + c.width * 0.35, y = c.y + c.height * 0.5
  await page.mouse.move(x, y)
  if (back) { await page.mouse.wheel(0, back); await sleep(page, 900) }
  if (dx) { await page.mouse.down({ button: 'right' }); for (let i = 1; i <= 10; i++) await page.mouse.move(x - (dx * i) / 10, y); await page.mouse.up({ button: 'right' }) }
  await page.mouse.move(5, 5)
  await sleep(page, 1200)
}
/** Fold the validation drawer by its last header button: the label is in the page's language. */
async function foldDrawer(page) {
  await page.locator(DRAWER).first().evaluate((d) => {
    const top = d.getBoundingClientRect().top
    const head = [...d.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.top - top < 45 })
    head.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0]?.click()
  })
  await sleep(page, 900)
}
const openModel = async (page) => { await viewerReady(page); await sleep(page, 4000); await collapseDrawer(page); await hideTree(page); await sleep(page, 1500) }
const replayJob = (model, showcase, { back = 45, dx = 170, hold = 5000 } = {}) => ({ ...ARTICLE, url: `/?lang=en&validate=0&model=${model}`, theme: 'light', run: openModel, each: async (page, { lang }) => {
  await open(page, `/?lang=${lang}&validate=0&model=${model}`, { theme: 'light', plan: ARTICLE.plan }); await noOffer(page)
  await page.waitForSelector('[data-testid="model-thumb"]', { timeout: 120000 }); await sleep(page, 7000); await foldDrawer(page); await hideTree(page); await sleep(page, 1500)
  const panel = page.locator('[data-testid="point-cloud-panel"]'), pick = page.locator(`[data-testid="lidar-showcase-${showcase}"]`)
  await store(page, 'pointCloudStore', 'usePointCloudStore', [['setPanelOpen', true], ['setSamplesOpen', true]])
  await panel.waitFor(); await sleep(page, 1500)
  if (!(await pick.count())) { for (const b of await panel.locator('button[aria-expanded="false"]').all()) await b.click().catch(() => {}); await sleep(page, 800) }
  await pick.click(); await sleep(page, 600)
  const start = page.locator('[data-testid="lidar-replay-start"]')
  if (await start.count()) await start.click()
  await sleep(page, 2500)
  await store(page, 'pointCloudStore', 'usePointCloudStore', [['setSamplesOpen', false]])
  await frameLeft(page, back, dx)
  await panel.evaluate((e) => { for (const d of [e, ...e.querySelectorAll('div')]) d.scrollTop = 0 })
  await sleep(page, hold)
  return page
} })

const FEDERATION = `/?lang=en&validate=0&preview=pricing&model=${HOTEL}`
/** The federation with its clash run; the panel keeps its place when the language changes. */
async function federationRun(page) {
  await viewerReady(page); await collapseDrawer(page); await hideTree(page)
  await sleep(page, 6000)
  await openClash(page)
}
/** Two more runs at other tolerances: the trend is what the panel computed. */
async function threeRuns(page) {
  const matrix = page.getByRole('button', { name: /^Test matrix/ }).first()
  for (const mm of [150, 400]) {
    await matrix.click(); await sleep(page, 900)
    const fields = page.locator('[data-testid="clash-matrix"] input[type=number]')
    if (await fields.count() < 4) throw new Error('the matrix started before the three disciplines were loaded')
    for (let k = 0; k < await fields.count(); k++) await fields.nth(k).fill(String(mm))
    await sleep(page, 400)
    await matrix.click(); await sleep(page, 600)
    await page.locator('[data-testid="clash-run"]').click(); await sleep(page, 2500)
    await waitText(page, /issues from \d+ clashes/); await sleep(page, 1500)
  }
  await page.locator('[data-testid="clash-sort"]').selectOption('cost')
  await sleep(page, 1500)
}
/** The report button saves an HTML file: open it as its reader would. */
async function openClashReport(page, { tmp, context }) {
  // With pop-ups blocked the app hands over the same report as a file.
  await page.evaluate(() => { window.open = () => null })
  const [dl] = await Promise.all([page.waitForEvent('download', { timeout: 240000 }), page.locator('[data-testid="clash-report"]').click()])
  const file = path.join(tmp, `${Date.now()}-clash.html`); await dl.saveAs(file)
  const doc = await context.newPage()
  await doc.setViewportSize({ width: 1280, height: 786 })
  await doc.goto('file://' + file); await sleep(doc, 1500)
  return doc
}

const JOBS = {
  // The article's tower: every result, before any rule hides one.
  'clash-detection-4827-clashes-94mb-tower': { ...ARTICLE, url: `/?lang=en&validate=0&preview=pricing&model=${TOWER}`, theme: 'light', run: async (page) => {
    await viewerReady(page); await collapseDrawer(page); await hideTree(page)
    await openClash(page)
    await toggleRules(page, true)
    const on = page.locator('[data-testid="clash-rules"] input[type=checkbox]:checked, [data-testid="clash-ignore"] input[type=checkbox]:checked')
    for (let i = 0; i < 20 && await on.count(); i++) { await on.first().click(); await sleep(page, 500) }
    await toggleRules(page, false).catch(() => {})
    await page.locator('[data-testid="clash-run"]').click(); await sleep(page, 3000)
    await waitText(page, /issues from \d+ clashes/); await sleep(page, 2000)
    const by = page.locator('[data-testid="clash-workspace"] select').filter({ has: page.locator('option[value="element"]') })
    await by.first().selectOption('element'); await sleep(page, 1500)
  } },
  'clash-detection-test-matrix': { ...ARTICLE, url: FEDERATION, theme: 'dark', run: federationRun, each: async (page) => {
    if (!(await page.locator('[data-testid="clash-matrix"]').count())) { await page.locator('[data-testid="clash-run"] + button').click(); await sleep(page, 1200) }
    return page
  } },
  'clash-detection-trend-cost-detail': { ...ARTICLE, height: 1020, url: FEDERATION, theme: 'dark', run: async (page) => {
    await federationRun(page); await threeRuns(page)
    await page.getByRole('button', { name: 'Isolate', exact: true }).first().click(); await sleep(page, 500)
  }, each: async (page) => {
    if (!(await page.locator('[data-testid="clash-detail"]').count())) { await page.locator('[data-testid="clash-list"] button').first().click(); await sleep(page, 3500) }
    return page
  } },
  'clash-detection-coordination-report': { ...ARTICLE, url: FEDERATION, theme: 'light', run: async (page) => { await federationRun(page); await threeRuns(page) }, each: openClashReport },
  // The same panel on a phone: it opens as a sheet over the model.
  // The lead mail about clashes: the same run, grouped by storey as its caption says.
  'clash-groups-by-storey': { ...ARTICLE, url: FEDERATION, theme: 'light', run: async (page) => {
    await federationRun(page)
    await page.locator('select:has(option[value="storey"])').selectOption('storey'); await sleep(page, 1500)
  } },
  'clash-detection-phone': { ...ARTICLE, width: 390, height: 844, phone: true, url: FEDERATION, theme: 'dark', run: async (page) => {
    await viewerReady(page); await sleep(page, 6000)
    await page.evaluate(async () => { (await import('/src/stores/clashStore.ts')).useClashStore.getState().setOpen(true) }); await sleep(page, 2500)
    for (const mm of [0, 150, 400]) {
      if (mm) {
        const matrix = page.locator('[data-testid="clash-run"] + button')
        await matrix.click(); await sleep(page, 900)
        const fields = page.locator('[data-testid="clash-matrix"] input[type=number]')
        for (let k = 0; k < await fields.count(); k++) await fields.nth(k).fill(String(mm))
        await matrix.click(); await sleep(page, 600)
      }
      await page.locator('[data-testid="clash-run"]').click(); await sleep(page, 2500)
      await waitText(page, /issues from \d+ clashes/); await sleep(page, 1500)
    }
    await page.locator('[data-testid="clash-sort"]').selectOption('cost'); await sleep(page, 1000)
  }, each: async (page) => {
    // Pull the sheet up and bring the list into it.
    const grip = await page.locator('[data-testid="clash-workspace"]').boundingBox()
    if (grip && grip.y > 250) { await page.mouse.move(195, grip.y - 75); await page.mouse.down(); await page.mouse.move(195, 60, { steps: 12 }); await page.mouse.up(); await sleep(page, 1200) }
    await page.locator('[data-testid="clash-trend"]').evaluate((e) => e.scrollIntoView({ block: 'start' })); await sleep(page, 800)
    return page
  } },
  // 1. Delivery control: the demo decided — one accepted, three rejected with the reason.
  'delivery-result-light': { width: 1280, height: 1100, url: '/delivery/?demo=1', theme: 'light', run: deliveryMarked, clip: deliveryClip },
  'delivery-result-dark': { width: 1280, height: 1100, url: '/delivery/?demo=1', theme: 'dark', run: deliveryMarked, clip: deliveryClip },
  // The same on a phone, down to the second file: the words of the wide one are too small there.
  'delivery-result-phone': { width: 390, height: 2600, url: '/delivery/?demo=1', theme: 'light', run: deliveryMarked, clip: async (page) => {
    // A change of language puts the bars back: the top of the page, every time, with none of them floating.
    await page.evaluate(() => {
      for (const e of document.querySelectorAll('*')) { if (/sticky|fixed/.test(getComputedStyle(e).position)) e.style.setProperty('position', 'static', 'important'); if (e.scrollTop) e.scrollTop = 0 }
      window.scrollTo(0, 0)
    }); await sleep(page, 700)
    return { ...(await deliveryClip(page)), x: 0, width: 390, height: 620 }
  } },
  // 1b. The IDS editor of the same page: the requirement the deliveries were checked against.
  'ids-editor': { width: 1280, height: 860, url: '/delivery/?demo=1', theme: 'light', run: async (page) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000)
    await page.getByRole('tab', { name: /Requirements/ }).or(page.getByRole('button', { name: /^Requirements/ })).first().click()
    await sleep(page, 1500)
    await page.getByRole('button', { name: 'Edit requirements', exact: true }).click()
    await sleep(page, 2500)
    await waitText(page, /Checking…/, 5000).catch(() => {})
    await page.waitForFunction(() => !/Checking…/.test(document.body?.innerText ?? ''), null, { timeout: 120000 }).catch(() => {})
    await page.getByText('IDS the model must pass').first().evaluate((e) => { e.dataset.capHead = '1' })
  }, each: async (page) => {
    // The sticky tab bar covers the first 48 px: the heading stays below it in every language.
    await page.evaluate(() => { const e = document.querySelector('[data-cap-head]'); window.scrollBy(0, e.getBoundingClientRect().top - 60) })
    await sleep(page, 900)
    return page
  } },
  'delivery-control-requirements-package': { ...DELIVERY, run: async (page) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000)
    await deliveryTab(page, 0)
    await page.getByRole('heading', { name: 'Requirements package' }).evaluate((h) => { h.dataset.capTop = '1' })
  }, clip: column('[data-cap-top]', null, 840) },
  'delivery-control-receiver-summary': { ...DELIVERY, run: async (page) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000); await sleep(page, 1500)
    await decide(page, 'A-0001', 'Accept'); await decide(page, 'S-0001', 'Reject')
    await page.mouse.move(5, 5)
  }, clip: column('[role=tablist]', null, 716) },
  'ifc-model-checker-open-ifc-file-health-score': { ...CHECKER, run: checked },
  'ifc-model-checker-health-score-issue-in-3d': { ...CHECKER, run: (page) => showIssue(page, 0, 3) },
  'ifc-model-checker-spaces-missing-floor-area': { ...CHECKER, run: (page) => showIssue(page, 0, 2) },
  // Hotel Vela has no element without a material: the TU Wien apartment building (CC BY 4.0) has, ranked second.
  'ifc-model-checker-missing-material-selected': { ...CHECKER, url: '/?lang=en&view=iso&model=/models/tuwien-vienna/vienna-apartment-building.ifc', run: (page) => showIssue(page, 1, 2) },
  // Figures of the MCP article: what the links of the server open.
  'ifc-mcp-server-3d-viewer-health-score': { ...CHECKER, run: checked },
  'ifc-mcp-server-drawings-floor-plan': { ...CHECKER, url: `${CHECKER.url}&drawings=plan`, run: async (page) => {
    await page.locator('[data-testid="show-3d-chip"]').first().waitFor({ timeout: 240000 }); await sleep(page, 9000); await page.mouse.move(700, 3)
  } },
  // The drawings articles: each language opens the scene afresh, because sheets keep the name they were made with.
  'drawings-plan-beside-ifc-model': drawingsJob(DRAWINGS_DEMO, async (page, w) => { await w.tab('create') }),
  'ifc-point-cloud-plan-one-scene': drawingsJob(DRAWINGS_DEMO, async () => {} /* opens on the Scene tab */),
  // Our Poblenou site scan, whose frame points are sampled on the structural model it is checked against.
  'scan-slice-against-ifc-plan': drawingsJob('validate=0&model=/models/poblenou/BCN-IVO-ZZ-XX-M3-S-0001.ifc&scan=/models/poblenou/poblenou-site-scan.las&drawings=plan', async (page, w) => {
    await w.tab('create')
    await page.getByText(w.t.create.scan.title, { exact: true }).first().click(); await sleep(page, 800)
    for (const [label, v] of [[w.t.generate.height, '1.2'], [w.t.create.scan.thickness, '0.3'], [w.t.create.scan.cell, '0.05'], [w.t.create.scan.tolerance, '0.03']]) {
      const f = w.dock.getByRole('spinbutton', { name: label, exact: true }).or(w.dock.getByRole('textbox', { name: label, exact: true })).first()
      await f.fill(v); await f.press('Enter'); await sleep(page, 300)
    }
    await w.dock.getByRole('button', { name: w.t.generate.run, exact: true }).click()
    await page.waitForFunction((x) => document.body.innerText.includes(x), w.t.create.scanName.split('{{')[0].trim(), { timeout: 240000 }); await sleep(page, 6000)
    await w.dock.getByRole('button', { name: w.t.fit, exact: true }).first().click(); await sleep(page, 2500)
  }),
  // The search box over the TU Wien apartment building (its windows), asked in the reader's language.
  'ifc-viewer-smart-search-hide-windows': { ...CHECKER, width: 1600, height: 900, url: VIENNA, run: modelsReady(1), each: async (page, { lang }) => {
    await page.keyboard.press('Escape'); await sleep(page, 500)
    await page.keyboard.press('Control+k'); await sleep(page, 900)
    await page.keyboard.type(HIDE_WINDOWS[lang], { delay: 25 }); await sleep(page, 1800)
    return page
  } },
  'ifc-viewer-official-map-providers': { ...CHECKER, width: 1600, height: 900, mapConsent: true, url: VELA_MAP, run: async (page) => { await modelsReady(2)(page); await mapPanel(page) } },
  'ifc-validation-errors-by-rule': { ...CHECKER, out: 'public/images/fix', run: (page) => issueList(page) },
  'ifc-validation-errors-how-to-fix-per-tool': { ...CHECKER, run: (page) => issueList(page, 'MISSING TYPE') },
  'ifc-validation-errors-list-fix-guide': { ...CHECKER, run: (page) => issueList(page, 'SPACE MISSING FLOOR AREA') },
  'ifc-validation-report-export-formats': { ...CHECKER, run: async (page) => {
    await checked(page); await page.locator('[data-bottom-drawer] button').filter({ hasText: 'Export' }).first().click(); await sleep(page, 1800)
  } },
  'ifc-ids-check-sample-result': { ...CHECKER, run: (page) => idsSample(page, 'Doors named & rated') },
  'ifc-ids-check-walls-fire-rating-result': { ...CHECKER, run: (page) => idsSample(page, 'Walls fire rating') },
  'ifc-viewer-online-federated-models-properties': { ...CHECKER, url: `/?lang=en&validate=0&view=iso&model=${POBLENOU}`, run: (page) => federated(page, 700, 390) },
  'ifc-viewer-online-model-tree-quantities': { ...CHECKER, url: `/?lang=en&validate=0&view=iso&model=${POBLENOU}`, run: async (page) => {
    await federated(page, 800, 470)
    await page.getByText(/^Qto_/).first().click({ timeout: 8000 }); await sleep(page, 1200)
    await page.getByText(/^Qto_/).first().evaluate((el) => el.scrollIntoView({ block: 'center' })); await sleep(page, 600)
  } },
  // The link a subcontractor receives, opened as they would, with one model checked.
  'delivery-control-supplier-link': { ...DELIVERY, run: async (page) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000)
    await deliveryTab(page, 0)
    await page.evaluate(() => { navigator.clipboard.writeText = async (x) => { window.capLink = x } })
    await page.getByRole('button', { name: 'Copy subcontractor link' }).click(); await sleep(page, 900)
    const link = await page.evaluate(() => window.capLink)
    await page.goto('about:blank'); await page.goto(BASE + link.replace(/^https?:\/\/[^/]+/, '')); await sleep(page, 2500)
    await dropIfc(page, [`${MODELS}A-0001.ifc`]); await waitText(page, /1 of 1 meet/, 120000); await sleep(page, 800)
  }, clip: column('h1', null, 364) },
  // The sample IDS of the article on the four demo models.
  'delivery-control-ids-sample-results': { ...DELIVERY, url: '/delivery/?lang=en', run: async (page) => {
    await page.locator('input[type=file][accept^=".json"]').setInputFiles(path.join(ROOT, 'public/samples/ids/subcontractor-delivery-baseline.ids')); await sleep(page, 1500)
    await deliveryTab(page, 1)
    await dropIfc(page, [...['A', 'S', 'M'].map((d) => `${MODELS}${d}-0001.ifc`), path.join(ROOT, 'public/HelloWorld.ifc')])
    await waitText(page, /\d of 4 meet the requirements/, 240000); await sleep(page, 1500)
  }, clip: column('[role=tablist]', null, 536) },
  // The report of a model that fails, as its sender gets it.
  'delivery-control-report-html': { ...DELIVERY, run: async (page) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000); await sleep(page, 1500)
    const row = page.locator('div, tr').filter({ hasText: 'S-0001' }).filter({ has: page.getByRole('button', { name: 'Details' }) }).last()
    await row.getByRole('button', { name: 'Details' }).first().click(); await sleep(page, 900)
    await page.getByRole('button', { name: 'Report', exact: true }).first().evaluate((b) => { b.dataset.capReport = '1' })
  }, each: openReport, clip: (doc) => fromTitle(doc, 808, 620) },
  // The same report and its IFC dropped by whoever receives them.
  'delivery-control-report-verified': { ...DELIVERY, run: async (page, { tmp }) => {
    await waitText(page, /\d of 4 meet the requirements/, 240000); await sleep(page, 1500)
    const report = await saveRow(page, 'S-0001', 'Report', tmp)
    await page.getByRole('button', { name: 'Clear list' }).click(); await sleep(page, 800)
    await dropIfc(page, [report, `${MODELS}S-0001.ifc`]); await waitText(page, /\d of 2 meet/, 120000); await sleep(page, 1200)
  }, clip: column('[role=tablist]', null, 560) },
  // 3. The delivery report of the passing file: fingerprint and how to verify it.
  'delivery-report': { width: 1280, height: 900, url: '/delivery/?demo=1', theme: 'light', run: reportReady, each: openReport,
    clip: (doc) => fromTitle(doc, 808, 536) },
  // 3b. The same real report, cropped to 560×350 (16:10) and zoomed so the title,
  // the verdict and the first checks read in a /pricing/ card. Only CSS zoom; no edits.
  'certificate-crop': { width: 1280, height: 900, url: '/delivery/?demo=1', theme: 'light', run: reportReady, each: async (page, ctx) => {
    const doc = await openReport(page, ctx)
    await doc.evaluate(() => { document.documentElement.style.zoom = '1.06' }); await sleep(doc, 500)
    return doc
  }, clip: (doc) => fromTitle(doc, 560, 350) },
  // 2. Clash detection on the Hotel Vela federation: the issue list and one clash isolated in a section box.
  'clash-isolated': { width: 1440, height: 900, url: `/?lang=en&validate=0&model=${HOTEL}`, run: async (page) => {
    await viewerReady(page)
    await openClash(page)
    await collapseDrawer(page)
    await hideTree(page)
    await page.getByRole('button', { name: 'See-through', exact: true }).click(); await sleep(page, 400)
    await page.getByRole('button', { name: 'Section box', exact: true }).click(); await sleep(page, 400)
    await page.getByText('C-4C4B37', { exact: false }).first().click(); await sleep(page, 1200)
    await page.getByText('Raking Sail Edge Frame - Level 05', { exact: false }).first().click(); await sleep(page, 1500)
    await page.getByRole('button', { name: 'Show', exact: true }).last().click(); await sleep(page, 4000)
  } },
  // Solution pages (public/images/solutions): the clash panel with the Project plan, sorted by
  // cost with its trend between runs, and the ignore rules on the 90 MB tower.
  'clash-trend-estimated-cost': { ...SOLUTION, url: `/?lang=en&validate=0&preview=pricing&model=${HOTEL}`, theme: 'dark', run: async (page) => {
    await viewerReady(page); await collapseDrawer(page); await hideTree(page)
    await sleep(page, 6000)
    await openClash(page)
    await threeRuns(page)
  } },
  'clash-ignore-rules-tower': { ...SOLUTION, url: `/?lang=en&validate=0&preview=pricing&model=${TOWER}`, theme: 'light', run: async (page) => {
    await viewerReady(page); await collapseDrawer(page); await hideTree(page)
    await openClash(page)
    await sleep(page, 2500)
  }, each: async (page) => { await toggleRules(page, true); return page } },
  // 4. A heavy model on a device without a GPU: the notice with the FPS the viewer measured.
  'heavy-model-notice': { width: 1440, height: 900, url: `/?lang=en&validate=0&model=${TOWER}`, noGpu: true, run: async (page) => {
    await viewerReady(page)
    const c = await page.locator('canvas').first().boundingBox()
    const cx = c.x + c.width / 2, cy = c.y + c.height / 2
    const t0 = Date.now()
    while (Date.now() - t0 < 120000 && !(await page.locator('[data-testid="perf-struggle-notice"]').count())) {
      await page.mouse.move(cx, cy); await page.mouse.down()
      for (let i = 0; i < 20; i++) await page.mouse.move(cx + Math.sin(i / 3) * 200, cy + Math.cos(i / 4) * 60)
      await page.mouse.up()
    }
    await page.waitForSelector('[data-testid="perf-struggle-notice"]', { timeout: 5000 })
    await sleep(page, 1500)
  } },
  // The spatial articles: an IFC with its simulated LiDAR replay, and with a video surface.
  'ifc-lidar-temporal-replay-real-viewer': replayJob('/models/video-demo/IVO-Operations-Pavilion.ifc', 'operations-pavilion'),
  'warehouse-ifc-moving-lidar-real-viewer': replayJob('/models/realtime-lidar/IVO-Warehouse-Operations.ifc', 'warehouse-operations'),
  'construction-progress-ifc-lidar-real-viewer': replayJob('/models/realtime-lidar/IVO-Construction-Progress.ifc', 'construction-progress', { hold: 9000 }) /* the shifted column is scanned from second 12 */,
  'utility-tunnel-ifc-lidar-real-viewer': replayJob('/models/realtime-lidar/IVO-Utility-Tunnel.ifc', 'utility-tunnel'),
  'ifc-video-3d-placement-controls-real-viewer': { ...ARTICLE, width: 1440, height: 900, url: '/?lang=en&validate=0&model=/models/video-demo/IVO-Operations-Pavilion.ifc', theme: 'light', run: async (page) => {
    await openModel(page)
    await store(page, 'videoStore', 'useVideoStore', [['setPanelOpen', true]])
    await page.locator('[data-testid="video-panel"] section button').first().click(); await sleep(page, 5000)
    await page.locator('[data-testid="video-panel"]').getByRole('button', { name: 'Billboard', exact: true }).click(); await sleep(page, 1500)
    await frameLeft(page, 20, 190)
  }, each: async (page) => {
    // The same moment of the clip in every language, with the building finished.
    const panel = page.locator('[data-testid="video-panel"]')
    const clock = panel.locator('input[type=range]').first()
    if (!(await page.evaluate(() => globalThis.__videoPaused))) {
      await clock.locator('xpath=preceding::button[1]').click()
      await page.evaluate(() => { globalThis.__videoPaused = true })
    }
    await clock.evaluate((e) => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value').set.call(e, '5.2')
      e.dispatchEvent(new Event('input', { bubbles: true }))
    })
    await sleep(page, 1500)
    // From the surface presets down to the placement buttons, which the article points at. Moved by
    // a margin, not scrolled: the double-size screenshot resizes the page and would lose the scroll.
    // A style rule rather than an inline style, so it also holds when the panel is mounted again.
    const up = await page.evaluate(async () => {
      const rule = document.getElementById('panel-up') ?? document.head.appendChild(Object.assign(document.createElement('style'), { id: 'panel-up' }))
      rule.textContent = ''
      const wait = () => new Promise((r) => setTimeout(r, 400))
      let over = 0
      for (let i = 0; i < 20 && over < 20; i++) { await wait(); const e = document.querySelector('[data-testid="video-panel"]'); e.scrollTop = 0; over = e.scrollHeight - e.clientHeight }
      rule.textContent = `[data-testid="video-panel"] > :first-child { margin-top: ${-over}px !important }`
      await wait()
      return over
    })
    if (up < 20) throw new Error(`the video panel has nothing below the fold (${up}px)`)
    return page
  } },
  // The tracking widget of the shipment article, with its own simulated shipments.
  'tracking-globe-shipments': { ...ARTICLE, width: 1200, height: 630, url: '/tracking-globe/index.html', run: async () => {}, each: async (page, { context, lang }) => {
    // The widget follows the browser's language on the English page: give it one per figure.
    const own = await context.browser().newContext({ viewport: { width: 1200, height: 630 }, locale: lang })
    const view = await own.newPage()
    await view.goto(`${BASE}/${lang === 'en' ? '' : `${lang}/`}tracking-globe/index.html`, { waitUntil: 'load' })
    // The page's own preview, at the size of the figure.
    await view.addStyleTag({ content: '#tg-preview{position:fixed!important;inset:0!important;z-index:99999;height:630px!important;width:1200px!important;background:#0b1220}' })
    await view.locator('#tg-preview').scrollIntoViewIfNeeded()
    await sleep(view, 9000)
    return view
  } },
  // 5a. Validation drawer on the federation.
  'viewer-validation': { width: 1440, height: 900, theme: 'dark', url: `/?lang=en&model=${HOTEL}`, run: async (page) => {
    await viewerReady(page)
    await page.locator(DRAWER).waitFor()
    await waitText(page, /FIX FIRST|Fix first/i, 120000).catch(() => {})
    await hideTree(page)
    await sleep(page, 2500)
  } },
  // 5c. Validation panel cropped to the Health Score and the issues (pricing scene 1).
  'validation-crop': { width: 1440, height: 1100, url: `/?lang=en&model=${HOTEL}`, run: async (page) => {
    await viewerReady(page)
    await page.locator(DRAWER).waitFor()
    await waitText(page, /FIX FIRST|Fix first/i, 120000).catch(() => {})
    await sleep(page, 2500)
  }, clip: drawerClip },
  // 5d. A model with errors validated: the fix-everything offer over the issue list (pricing scene 2).
  'auto-fix': { width: 1440, height: 1100, url: `/?lang=en&model=${FAIL_MODEL}`, run: async (page) => {
    await viewerReady(page)
    await page.locator(DRAWER).waitFor()
    await page.waitForSelector('[data-testid="auto-fix-offer"]', { timeout: 120000 })
    await page.mouse.move(5, 5)
    await sleep(page, 2500)
  }, clip: drawerClip },
  // 5b. Federation coordination check in the Scene panel.
  // The three models of the Hotel Vela together, in the light viewer: what Pro opens with.
  'federation-light': { width: 1280, height: 720, url: `/?lang=en&validate=0&model=${HOTEL}`, theme: 'light', run: async (page) => {
    await viewerReady(page); await collapseDrawer(page); await hideTree(page)
    await page.getByRole('button', { name: 'Scene', exact: true }).first().click(); await sleep(page, 2500); await page.mouse.move(5, 5); await sleep(page, 1500)
  } },
  'viewer-federation-check': { width: 1440, height: 900, url: `/?lang=en&validate=0&model=${HOTEL}`, run: async (page) => {
    await viewerReady(page)
    await collapseDrawer(page)
    await hideTree(page)
    await page.getByRole('button', { name: 'Scene', exact: true }).first().click(); await sleep(page, 2000)
    await page.getByRole('button', { name: 'Coordination check', exact: true }).first().click(); await sleep(page, 1500)
    await page.getByRole('button', { name: 'Check alignment', exact: true }).click(); await sleep(page, 8000)
    const q = page.getByRole('button', { name: 'Quick clash check', exact: true }); if (await q.count()) { await q.click(); await sleep(page, 15000) }
  } },
}

// The paid workspace on a local backend: only when asked for by name.
if (ONLY.some((id) => id.startsWith('live-'))) { process.env.CAPTURE_BASE = BASE; Object.assign(JOBS, require('./workspace-jobs.cjs')({ ARTICLE, FEDERATION, federationRun })) }

async function encode(enc, png, scale) {
  const out = await enc.evaluate(async ({ b64, scale, max }) => {
    const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
    const draw = (k, type, q) => {
      const c = document.createElement('canvas')
      c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k)
      const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height)
      return c.toDataURL(type, q).split(',')[1]
    }
    const fit = (type, k) => { for (let q = 0.86; q >= 0.5; q -= 0.06) { const d = draw(k, type, q); if (d.length * 0.75 <= max) return d } return null }
    for (const k of [1, 0.75]) {
      const jpg = fit('image/jpeg', k), webp = fit('image/webp', k)
      if (jpg && webp) return { jpg, webp, k: scale * k, w: Math.round(bmp.width * k), h: Math.round(bmp.height * k) }
    }
    throw new Error('does not fit in the size budget')
  }, { b64: png.toString('base64'), scale, max: MAX_BYTES })
  return { ...out, jpg: Buffer.from(out.jpg, 'base64'), webp: Buffer.from(out.webp, 'base64') }
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  if (RAW) fs.mkdirSync(RAW, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'proof-'))
  // In the order asked for: the workspace pictures change the data of the next ones.
  const todo = ONLY.length ? ONLY.filter((id) => JOBS[id]).map((id) => [id, JOBS[id]]) : Object.entries(JOBS)
  let failed = 0
  for (const [id, j] of todo) {
    const browser = await chromium.launch({
      executablePath: CHROME, headless: true,
      args: j.noGpu ? ['--disable-gpu', '--enable-unsafe-swiftshader'] : GPU,
    })
    try {
      const ctx = await browser.newContext({ viewport: { width: j.width, height: j.height }, deviceScaleFactor: 1, acceptDownloads: true, isMobile: !!j.phone, hasTouch: !!j.phone })
      // The map asks before it contacts a tile server: these pictures are taken after saying yes.
      if (j.mapConsent) await ctx.addInitScript(() => localStorage.setItem('ifc-geo-consent:v1', '1'))
      const page = await ctx.newPage()
      await open(page, j.url, j)
      await noOffer(page)
      await j.run(page, { tmp })
      const enc = await ctx.newPage()
      for (const lang of LANGS) {
        await page.bringToFront()
        if (!j.ownPages) await setLang(page, lang)
        const view = j.each ? await j.each(page, { tmp, context: ctx, lang, base: BASE }) : page
        await view.bringToFront()
        const clip = j.clip ? await j.clip(view) : { x: 0, y: 0, width: j.width, height: j.height }
        const cdp = await view.context().newCDPSession(view)
        const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { ...clip, scale: 2 }, captureBeyondViewport: true })).data, 'base64')
        const name = lang === 'en' ? id : `${id}-${lang}`
        if (RAW) fs.writeFileSync(path.join(RAW, `${name}.png`), png)
        if (j.webp) {
          // One .jpg and a .webp per width, as the solution pages link them.
          const dir = arg('out', '') ? OUT : path.join(ROOT, j.out), src = path.join(tmp, 'shot.png')
          fs.mkdirSync(dir, { recursive: true }); fs.writeFileSync(src, png)
          const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', src, ...a])
          const full = j.full ?? (j.phone ? 780 : 1600)
          ff('-vf', `scale=${full}:-2:flags=lanczos`, '-q:v', '3', path.join(dir, `${name}.jpg`))
          for (const w of j.phone ? [full] : j.webp) ff('-vf', `scale=${w}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', path.join(dir, `${name}${j.blog && w === full ? '' : `-${w}`}.webp`))
          if (view !== page) await view.close()
          console.log('ok  ', name, lang === 'en' ? ((await text(page)).match(/[^\n]*clashes in[^\n]*|Estimated rework[^\n]*|\d+ resolved since[^\n]*/g) ?? []).join(' · ') : '')
          continue
        }
        const { jpg, webp, k, w, h } = await encode(enc, png, 2)
        fs.writeFileSync(path.join(OUT, `${name}.jpg`), jpg)
        fs.writeFileSync(path.join(OUT, `${name}.webp`), webp)
        const figures = lang === 'en' ? (await text(page).catch(() => '')).match(/\d+ of 4 deliveries accepted|\d+ issues from \d+ clashes|\d+ clashes in \d+ groups|\d+ FPS[^\n]*|[^\n]*\bfps\b[^\n]*/gi) : []
        console.log('ok  ', name, `${w}×${h} @${k}x`, `jpg ${Math.round(jpg.length / 1024)} KB`, `webp ${Math.round(webp.length / 1024)} KB`, '|', [...new Set(figures ?? [])].slice(0, 4).join(' · '))
        if (view !== page) await view.close()
      }
    } catch (e) { failed++; console.log('FAIL', id, String(e).slice(0, 400)) }
    await browser.close()
  }
  if (failed) process.exitCode = 1
}

main()
