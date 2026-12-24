// Product close-ups for the blog: the real app in the light theme, cropped to the
// panel that matters, next to the elements it talks about, on the warm paper of the
// explainer figures (explainer-figures.mjs).
//
//   node scripts/blog/product-closeups.mjs --base http://localhost:5240            # every figure, ten languages
//   node scripts/blog/product-closeups.mjs ifc-health-score-fix-first --langs=en,de --base …
//   node scripts/blog/product-closeups.mjs --words                                 # reuse the captures, redo the cards
//
// 1. The app opens the model, runs its own check or measurement and is cropped at
//    3x in each language (its own language switch). Panels are taken in the phone
//    layout, where the text is large for its width. Nothing is redrawn: a crop is
//    only cut and placed, two crops never touch.
// 2. The 3D view is the app's own snapshot on the paper colour, without the grid.
// 3. Every number in a pill is read from the app in this run (facts.json) and
//    compared with `expect`; a difference stops the figure.
//
//   public/blog/images/<slug>[-lang].jpg|.webp   1600x900
//   public/blog/images/<slug>[-lang]-800.webp     800x450
//
// Captures and the downloaded bridge stay in a temp folder (CLOSEUPS_CACHE).
import { createRequire } from 'node:module'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
import { FIGURES } from './closeups/figures.mjs'
import { card, encode, layout } from './closeups/card.mjs'

const { chromium } = createRequire(join(process.cwd(), 'package.json'))('playwright-core')
const CHROME = process.env.CHROME_EXE ?? (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const CACHE = resolve(process.env.CLOSEUPS_CACHE ?? join(tmpdir(), 'ifc-closeups'))
const OUT = resolve('public/blog/images')
const args = process.argv.slice(2)
const opt = (n) => { const i = args.indexOf(`--${n}`); return i >= 0 ? args[i + 1] : args.find((a) => a.startsWith(`--${n}=`))?.slice(n.length + 3) }
const BASE = opt('base') ?? 'http://localhost:5240'
const langs = (opt('langs') ?? 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--base' && args[i - 1] !== '--langs')
const figures = FIGURES.filter((f) => !only.length || only.includes(f.slug))
if (!figures.length) throw new Error(`no such figure: ${only}`)
const log = (...a) => console.log('[closeups]', ...a)
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

/** Third-party model, kept out of the repo: (C) buildingSMART International, CC BY 4.0. */
const BRIDGE = 'https://raw.githubusercontent.com/buildingSMART/Sample-Test-Files/main/IFC%204.3.2.0%20(IFC%204.3%20ADD2)/Simple-Scene/Infra-Bridge.ifc'
async function bridgeFile() {
  const file = join(CACHE, 'models', 'Infra-Bridge.ifc')
  if (!existsSync(file)) {
    const r = await fetch(BRIDGE)
    if (!r.ok) throw new Error(`${BRIDGE}: ${r.status}`)
    mkdirSync(join(CACHE, 'models'), { recursive: true }); writeFileSync(file, Buffer.from(await r.arrayBuffer()))
  }
  return file
}

/** Opens the app on a model. `phone` gives the sheet layout; `width`/`height` are CSS pixels. */
async function openApp(browser, { url, phone = false, dpr = phone ? 3 : 1, width = 1440, height = 900 }) {
  const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, colorScheme: 'light', acceptDownloads: true, serviceWorkers: 'block' })
  await ctx.addInitScript(() => { for (const [k, v] of [['i18nextLng', 'en'], ['ifc.analytics.optout', '1'], ['lp-theme', 'light'], ['ifc-theme', 'light']]) localStorage.setItem(k, v) })
  await ctx.route((u) => u.pathname === '/sample/Infra-Bridge.ifc', async (r) => r.fulfill({ path: await bridgeFile(), contentType: 'application/octet-stream' }))
  // No hot updates of the dev server in the middle of a capture.
  await ctx.routeWebSocket((u) => u.searchParams.has('token'), () => {})
  const page = await ctx.newPage()
  await page.goto(BASE + url, { waitUntil: 'load', timeout: 240000 })
  return page
}

/** What a figure's `capture` works with. */
const kit = {
  sleep,
  /** The check has finished: its result as the app stores it. */
  async result(page) {
    const read = () => page.evaluate(async () => {
      const r = (await import('/src/stores/validationStore.ts')).useValidationStore.getState().result
      if (!r) return null
      const by = {}
      for (const i of r.issues) (by[i.ruleId] ??= []).push(i.expressId)
      const n = (s) => r.issues.filter((i) => i.severity === s).length
      return { score: r.qualityScore, errors: n('error'), warnings: n('warning'), infos: n('info'), by }
    })
    for (let i = 0; i < 90; i++) { const r = await read(); if (r) { await sleep(3500); return r } await sleep(2000) }
    throw new Error('the check did not finish')
  },
  /** Everything in the scene loaded and still. */
  async loaded(page, n) {
    await page.waitForFunction((k) => globalThis.__ifcViewer?.getLoadedModelIds().length === k, n, { timeout: 240000 })
    await sleep(9000)
  },
  async setLang(page, lang) {
    await page.evaluate(async (l) => { await (await import('/src/i18n/config.ts')).default.changeLanguage(l) }, lang)
    await sleep(2200)
  },
  /** The checker sheet of the phone layout. */
  async openSheet(page) {
    const v = page.viewportSize()
    await page.touchscreen.tap(v.width / 2, v.height - 42); await sleep(3000)
  },
  /** Paper behind the model, no grid, the studio light of the app's cover tool. */
  async paper(page) {
    await page.evaluate(() => {
      const v = globalThis.__ifcViewer
      v.setBackground({ preset: 'custom', mode: 'solid', top: '#f5ebdd', bottom: '#f5ebdd' }); v.setGridVisible(false)
      v.setLighting({ sky: '#ffffff', ground: '#e9dccb', ambient: 2.1, key: '#fff6e8', keyIntensity: 2.2, azimuth: 35, elevation: 48, fill: '#ffffff', fillIntensity: 0.7 })
    })
  },
  /** Fold the drawer and the tree so the view is as large as the window. */
  async wide(page) {
    await page.evaluate(() => {
      const d = document.querySelector('[data-bottom-drawer="validation"]')
      if (d && d.getBoundingClientRect().height > 60) {
        const top = d.getBoundingClientRect().top
        const head = [...d.querySelectorAll('button')].filter((b) => { const r = b.getBoundingClientRect(); return r.width && r.top - top < 45 })
        head.sort((a, b) => b.getBoundingClientRect().right - a.getBoundingClientRect().right)[0]?.click()
      }
    })
    await sleep(1500)
  },
  async look(page, from, to) {
    await page.evaluate(([f, t]) => globalThis.__ifcViewer.setCameraLookAt({ x: f[0], y: f[1], z: f[2] }, { x: t[0], y: t[1], z: t[2] }, false), [from, to])
    await sleep(3000)
  },
  /** The app's own snapshot cut to what is on the paper, and where some 3D points fall on it (0..1). */
  async snapshot(page, points = {}, scale = 2.4, pad = 14) {
    const r = await page.evaluate(async ([pts, scale, pad]) => {
      const v = globalThis.__ifcViewer, c = v.getCanvas().getBoundingClientRect()
      const at = v.projectToScreen(Object.values(pts).map(([x, y, z]) => ({ x, y, z })))
      const img = new Image(); img.src = v.takeSnapshot(scale, { annotations: true }); await img.decode()
      const w = img.width, h = img.height, k = w / c.width, cv = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = cv.getContext('2d', { willReadFrequently: true })
      g.drawImage(img, 0, 0)
      const d = g.getImageData(0, 0, w, h).data
      let x0 = w, y0 = h, x1 = 0, y1 = 0
      for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const i = (y * w + x) * 4; if (Math.abs(d[i] - 245) + Math.abs(d[i + 1] - 235) + Math.abs(d[i + 2] - 221) > 14) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y } }
      // Something at the very edge of the frame is something cut off.
      const cut = x0 <= 1 || y0 <= 1 || x1 >= w - 3 || y1 >= h - 3
      x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad); x1 = Math.min(w, x1 + pad); y1 = Math.min(h, y1 + pad)
      const out = Object.assign(document.createElement('canvas'), { width: x1 - x0, height: y1 - y0 }); out.getContext('2d').drawImage(cv, -x0, -y0)
      return { png: out.toDataURL('image/png'), css: [x1 - x0, y1 - y0], cut, anchors: Object.fromEntries(Object.keys(pts).map((n, i) => [n, [(at[i].x * k - x0) / (x1 - x0), (at[i].y * k - y0) / (y1 - y0)]])) }
    }, [points, scale, pad])
    if (r.cut) log('warning: the model touches the edge of the view')
    return { ...r, png: Buffer.from(r.png.split(',')[1], 'base64') }
  },
  /** A piece of the page. `find` runs in the page and returns { box, anchors } in CSS pixels. */
  async crop(page, find, arg, fullPage = false) {
    const r = await page.evaluate(find, arg)
    if (!r) throw new Error('nothing to crop')
    const { box } = r
    const png = await page.screenshot({ type: 'png', clip: box, fullPage, animations: 'disabled' })
    const anchors = Object.fromEntries(Object.entries(r.anchors ?? {}).map(([k, [x, y]]) => [k, [(x - box.x) / box.width, (y - box.y) / box.height]]))
    return { png, anchors, css: [box.width, box.height], minFont: r.minFont, radius: r.radius, clipped: r.clipped }
  },
  open: openApp,
  fileUrl: (f) => pathToFileURL(f).href,
}

async function capture(browser, fig) {
  const dir = join(CACHE, fig.slug)
  mkdirSync(dir, { recursive: true })
  const save = (lang, name, c) => { writeFileSync(join(dir, `${lang}-${name}.png`), c.png); const { png, ...meta } = c; void png; return meta }
  const metas = Object.fromEntries(langs.map((l) => [l, {}]))
  const put = (lang, name, c) => { metas[lang][name] = save(lang, name, c) }
  const facts = await fig.capture({ ...kit, browser, langs, dir, put })
  for (const [k, v] of Object.entries(fig.expect)) if (JSON.stringify(facts[k]) !== JSON.stringify(v)) throw new Error(`${fig.slug}: ${k} is ${JSON.stringify(facts[k])} in the app, the text says ${JSON.stringify(v)}`)
  for (const l of langs) writeFileSync(join(dir, `${l}.json`), JSON.stringify({ facts, crops: metas[l] }))
  log(fig.slug, 'facts', JSON.stringify(facts))
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--ignore-gpu-blocklist', '--use-angle=d3d11', '--enable-gpu', '--force-color-profile=srgb', '--hide-scrollbars'] })
try {
  for (const fig of figures) {
    if (!args.includes('--words')) try { await capture(browser, fig) } catch (e) {
      process.exitCode = 1; log(`FAILED ${fig.slug}: ${String(e).slice(0, 400)}`)
      for (const c of browser.contexts()) await c.close()
      continue
    }
    for (const lang of langs) {
      const dir = join(CACHE, fig.slug), { facts, crops } = JSON.parse(readFileSync(join(dir, `${lang}.json`), 'utf8'))
      for (const [n, c] of Object.entries(crops)) c.src = `data:image/png;base64,${readFileSync(join(dir, `${lang}-${n}.png`)).toString('base64')}`
      const page = await browser.newPage({ viewport: { width: 1600, height: 900 }, deviceScaleFactor: 2 })
      await page.setContent(card(fig, lang, facts, crops))
      await page.evaluate(async () => { await document.fonts.ready; await Promise.all([...document.images].map((i) => i.decode())) })
      const bad = await page.evaluate(layout)
      const files = await encode(browser, await page.screenshot({ type: 'png' }))
      await page.close()
      const name = `${fig.slug}${lang === 'en' ? '' : `-${lang}`}`
      for (const [ext, buf] of Object.entries(files)) {
        if (buf.length > 200 * 1024) bad.push(`${ext} is ${(buf.length / 1024) | 0} KB`)
        writeFileSync(join(OUT, name + ext), buf)
      }
      if (bad.length) process.exitCode = 1
      log(`${bad.length ? 'REJECT' : 'ok'} ${name} ${Object.values(files).map((b) => `${(b.length / 1024) | 0}`).join('/')} KB${bad.map((b) => `\n    ${b}`).join('')}`)
    }
  }
} finally {
  await browser.close()
}
