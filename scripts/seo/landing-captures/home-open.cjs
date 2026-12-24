// ─── Home page: the captures of the «open an IFC» sections ───────
// Each one is the viewer running in a browser tab, in the page's language:
//   section     Vienna apartment building, cut by a level plane
//   properties  a terrace door of the same building, with its properties
//   measure     two distances on the same building
//   together    the three Hotel Vela files with their tree
// Phones get a part of the same picture (CROPS), `<file>-phone.webp`: the whole
// window at 358 px is too small to read. The clip is home-drop-clip.cjs.
//
//   npm run dev -- --port 5240
//   node scripts/seo/landing-captures/home-open.cjs [--base http://localhost:5240] [--only section,measure] [--langs en,es] [--raw <dir>]
//   npx tsx scripts/seo/landing-captures/stamp-home-open.ts      (rights metadata in the .jpg)
//
// Needs a local Chrome with a GPU. Look at every picture before committing it.

const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = arg('base', 'http://localhost:5240').replace(/\/$/, '')
const ONLY = arg('only', 'section,properties,measure,together').split(',')
const LANGS = arg('langs', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const RAW = arg('raw', path.join(require('os').tmpdir(), 'home-open'))
const IMG = path.join(ROOT, 'public/images/home')
const VELA = ['A', 'S', 'M'].map((d) => `/models/hotel-vela/BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`).join(',')
const FILES = { section: 'ifc-section-plane-apartment-building', properties: 'ifc-door-properties-apartment-building', measure: 'ifc-measure-distances-apartment-building', together: 'three-ifc-files-open-together-hotel' }
/** What a phone sees, in css px of the 1072x778 window; always 3:2. */
const CROPS = { section: [238, 280, 474, 316], properties: [562, 153, 450, 300], measure: [238, 226, 483, 322], together: [300, 200, 690, 460] }
const DOOR = arg('door', '630,374').split(',').map(Number)

const label = (lang, ns, key) => key.split('.').reduce((o, k) => o[k], JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${lang}/${ns}.json`), 'utf8')))

async function openModel(ctx, lang, models) {
  const page = await ctx.newPage()
  await page.goto(`${BASE}/favicon.svg`)
  await page.evaluate(() => { localStorage.clear(); localStorage.setItem('ifc.analytics.optout', '1') })
  await page.goto(`${BASE}/?lang=${lang}&ui=full&validate=0&bg=sky&model=${models}`)
  const n = models.split(',').length
  await page.waitForFunction((n) => window.__ifcViewer?.getLoadedModelIds().length === n, n, { timeout: 180000 })
  await page.waitForFunction(() => [...document.querySelectorAll('span')].some((e) => e.textContent.trim() === 'BLD'), null, { timeout: 60000 }) // the tree
  await page.waitForTimeout(9000)
  return page
}
/** A three-quarter view of everything loaded, `k` half-diagonals away. */
const fit = (page, k, dir, up = 0, side = 0) => page.evaluate(([k, dir, up, side]) => {
  const v = window.__ifcViewer, lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], X = ['x', 'y', 'z']
  for (const id of v.getLoadedModelIds()) { const b = v.getModelBounds(id); X.forEach((a, i) => { lo[i] = Math.min(lo[i], b.center[a] - b.size[a] / 2); hi[i] = Math.max(hi[i], b.center[a] + b.size[a] / 2) }) }
  const c = lo.map((x, i) => (x + hi[i]) / 2), r = Math.hypot(...hi.map((x, i) => x - lo[i])) / 2, n = Math.hypot(...dir)
  // `side` moves the model left, clear of the open panel; `up` moves it down.
  const h = Math.hypot(dir[0], dir[2])
  c[0] += dir[2] / h * side * r; c[1] += up * r; c[2] -= dir[0] / h * side * r
  v.setCameraLookAt({ x: c[0] + dir[0] / n * r * k, y: c[1] + dir[1] / n * r * k, z: c[2] + dir[2] / n * r * k }, { x: c[0], y: c[1], z: c[2] }, false)
  return { lo, hi }
}, [k, dir, up, side])

/** The list of issues, put away: its last title button. */
async function foldDrawer(page) {
  const at = await page.evaluate(() => {
    const d = document.querySelector('[data-bottom-drawer="validation"]'); if (!d) return null
    const top = d.getBoundingClientRect().top
    const r = [...d.querySelectorAll('button')].map((b) => b.getBoundingClientRect()).filter((r) => r.width > 0 && r.top - top < 50).sort((a, b) => b.x - a.x)[0]
    return r ? [r.x + r.width / 2, r.y + r.height / 2] : null
  })
  if (at) { await page.mouse.click(...at); await page.waitForTimeout(900) }
}
const icon = (page, lang, key) => page.getByRole('button', { name: label(lang, 'toolbar', key) }).last()
const VIENNA_URL = '/models/tuwien-vienna/vienna-apartment-building.ifc'

const SHOTS = {
  // Cut 1.2 m above the first floor, seen from above.
  async section(page, lang) {
    await page.evaluate(() => {
      const s = window.__ifcViewer.getSections(); const id = s.addAxisPlane('z'); s.select(id); return id
    })
    await icon(page, lang, 'section').click(); await page.waitForTimeout(800)
    await fit(page, 1.5, [0.55, 0.95, 0.75], -0.05, 0.3)
  },
  // A terrace door, close enough to the panel for both to fit on a phone.
  async properties(page) {
    await fit(page, ...JSON.parse(arg('door-view', '[0.8,[-0.2,0.2,0.98],-0.14,0.3]'))); await page.waitForTimeout(1500)
    if (DOOR.length > 1) await page.mouse.click(...DOOR)
    await page.waitForTimeout(1500)
  },
  async measure(page, lang) {
    await fit(page, 1.2, [0.35, 0.12, 0.9], 0, 0.3)
    await icon(page, lang, 'measure').click(); await page.waitForTimeout(1200)
    for (const [x, y] of POINTS) { await page.mouse.move(x, y, { steps: 6 }); await page.waitForTimeout(500); await page.mouse.click(x, y); await page.waitForTimeout(500) }
  },
  async together(page, lang) {
    await page.getByRole('button', { name: label(lang, 'sidebar', 'actions.hidePanel') }).first().click(); await page.waitForTimeout(700)
    await fit(page, 1.75, [0.62, 0.34, 0.71])
  },
}
const POINTS = arg('points', '686,306;686,480;326,506;413,501').split(';').filter(Boolean).map((p) => p.split(',').map(Number))

/** PNG to JPEG and WebP, by a canvas in the browser. */
const encode = (page, png, crop) => page.evaluate(async ([b64, crop]) => {
  const bmp = await createImageBitmap(await (await fetch(`data:image/png;base64,${b64}`)).blob())
  const draw = (w, type, q) => {
    const c = document.createElement('canvas'); c.width = w; c.height = w === 1600 ? 1162 : 581
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(bmp, 0, 0, c.width, c.height)
    return c.toDataURL(type, q).split(',')[1]
  }
  const phone = () => {
    const c = document.createElement('canvas'); c.width = 900; c.height = 600
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
    const [x, y, w, h] = crop.map((n) => n * 2); g.drawImage(bmp, x, y, w, h, 0, 0, 900, 600)
    return c.toDataURL('image/webp', 0.8).split(',')[1]
  }
  return { phone: phone(), jpg: draw(1600, 'image/jpeg', 0.84), 1600: draw(1600, 'image/webp', 0.8), 800: draw(800, 'image/webp', 0.8) }
}, [png.toString('base64'), crop])

async function main() {
  fs.mkdirSync(RAW, { recursive: true })
  const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  for (const lang of LANGS) for (const id of ONLY) {
    const ctx = await browser.newContext({ viewport: { width: 1072, height: 778 }, deviceScaleFactor: 2, colorScheme: 'light', locale: lang })
    try {
      const page = await openModel(ctx, lang, id === 'together' ? VELA : VIENNA_URL)
      await foldDrawer(page)
      await SHOTS[id](page, lang)
      await page.mouse.move(400, 20); await page.waitForTimeout(3500)
      const png = await page.screenshot({ path: path.join(RAW, `${id}-${lang}.png`) })
      const out = await encode(page, png, CROPS[id])
      const file = path.join(IMG, FILES[id] + (lang === 'en' ? '' : `-${lang}`))
      fs.writeFileSync(`${file}.jpg`, Buffer.from(out.jpg, 'base64'))
      for (const w of [800, 1600, 'phone']) fs.writeFileSync(`${file}-${w}.webp`, Buffer.from(out[w], 'base64'))
      console.log('ok', id, lang)
    } catch (e) { console.log('FAIL', id, lang, String(e).slice(0, 300)); process.exitCode = 1; for (const p of ctx.pages()) await p.screenshot({ path: path.join(RAW, `${id}-${lang}-FAILED.png`) }).catch(() => {}) }
    await ctx.close()
  }
  await browser.close()
}
main()
