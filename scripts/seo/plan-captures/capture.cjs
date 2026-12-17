// ─── Plan detail captures (Wukang Mansion) ────────────────────────────────────
// Stills and short clips for the /pricing/<plan>/ detail pages, all shot on the
// real app with one real model: the Wukang Mansion reference IFC (LOD 200/300,
// 14.7 MB). Nothing is mocked — every figure on a picture (Health Score, issues,
// clashes, estimated rework) is what the viewer computed in this run, and the
// script logs those figures so the copy can be checked against them.
//
//   npx vite --port 3377
//   node scripts/seo/plan-captures/capture.cjs [--base http://localhost:3377] [--only id,…] [--lang en,de,…]
//
// One file per language: every shot is set up in English, then the app's own
// language switch is used and the same view is taken again. English keeps the
// plain name, the rest get -<lang> (src/lib/blog-image-lang.ts).
//
// The model is not in the repo (15 MB): put it at
// public/models/wukang/wukang-mansion.ifc before running (it is git-ignored).
//
// Writes public/screens/plans/<id>.jpg + .webp (stills, 2×, ≤ 220 KB each) and
// <id>.webm + <id>-poster.jpg/.webp (clips: CDP screencast frames re-encoded
// to VP9 by MediaRecorder in the same browser, ≤ ~1.5 MB). Needs a local Chrome.

const fs = require('fs')
const path = require('path')
const { chromium } = require('playwright-core')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = arg('base', 'http://localhost:3377').replace(/\/$/, '')
const ONLY = arg('only', '').split(',').filter(Boolean)
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const OUT = path.resolve(arg('out', path.join(ROOT, 'public/screens/plans')))
// The light 3D view with its grid needs more than the old 220 KB to stay sharp at 2×.
const MAX_BYTES = 420 * 1024
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const GPU = process.platform === 'win32' ? ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] : ['--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist']
const suffix = (lang) => (lang === 'en' ? '' : `-${lang}`)
async function setLang(page, lang) {
  await page.evaluate(async (l) => { await (await import('/src/i18n/config.ts')).default.changeLanguage(l) }, lang)
  await page.waitForTimeout(1500)
}
const MODEL = '/models/wukang/wukang-mansion.ifc'

const sleep = (page, ms) => page.waitForTimeout(ms)
const waitText = (page, re, timeout = 240000) => page.waitForFunction((s) => new RegExp(s).test(document.body?.innerText ?? ''), re.source, { timeout, polling: 500 })

async function open(page, url) {
  await page.goto(`${BASE}/favicon.svg`, { waitUntil: 'commit' })
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ifc.analytics.optout', '1')
    // Light theme whatever the machine prefers, and the app as a Pro customer sees it: no upsell over the results.
    localStorage.setItem('ifc-theme', 'light'); localStorage.setItem('lp-theme', 'light')
    sessionStorage.setItem('ifc:preview-pricing', '1'); sessionStorage.setItem('ifc:preview-plan', 'pro') })
  await page.goto(BASE + url, { waitUntil: 'load', timeout: 180000 })
  await waitText(page, /All models loaded/).catch(() => {})
  await page.waitForSelector('canvas')
  await sleep(page, 5000)
}

const click = async (page, name) => { const b = page.getByRole('button', { name, exact: true }); if (await b.count()) { await b.first().click(); await sleep(page, 700); return true } return false }

/** Room for the model: tree folded, side panel away, drawer down, banners shut. */
async function clean(page, { drawer = false } = {}) {
  await click(page, 'Spatial Tree').catch(() => {})
  await page.evaluate(() => {
    const b = [...document.querySelectorAll('button')].find((x) => { const r = x.getBoundingClientRect(); return r.y < 80 && r.y > 50 && r.x > 150 && r.x < 260 })
    b?.click()
  })
  await sleep(page, 600)
  const hide = page.getByRole('button', { name: 'Hide panel', exact: true })
  for (let i = 0; i < (await hide.count()); i++) { if (await hide.nth(i).isVisible()) { await hide.nth(i).click(); await sleep(page, 500); break } }
  if (!drawer) await click(page, 'Collapse panel')
  // The "fix automatically" promo strip under the drawer.
  await page.evaluate(() => { const s = [...document.querySelectorAll('*')].find((e) => e.textContent?.trim().startsWith('Fix these issues automatically') && e.children.length < 6); s?.parentElement?.querySelector('button[aria-label*="ismiss"],button:last-child')?.click() })
  await sleep(page, 500)
}

/**
 * The viewer's own fit-on-load framing is the picture we want: the curved
 * corner of the Wukang Mansion seen from slightly below, the whole building in
 * frame. No orbit, so every shot shares one camera (v2: the nudged and zoomed
 * views of v1 came out cropped, or far too close).
 */
async function corner(page, out = 0) {
  // With the side panel open the fit is tighter: one step back gives the building room.
  await page.mouse.move(520, 500)
  for (let i = 0; i < out; i++) { await page.mouse.wheel(0, 40); await sleep(page, 900) }
  await page.mouse.move(960, 26); await sleep(page, 1200)
}

/** Transient chrome off the picture: the cache badge and any toast. */
async function tidy(page) {
  await page.evaluate(() => {
    for (const e of document.querySelectorAll('button,div,span')) {
      const s = e.textContent?.trim() ?? ''
      if (/^\d+ cached$/.test(s) && e.children.length <= 2) e.style.visibility = 'hidden'
    }
    for (const e of document.querySelectorAll('*')) {
      if (e.children.length < 8 && /^Fix these issues automatically/.test(e.textContent?.trim() ?? '')) { const x = [...(e.parentElement?.querySelectorAll('button') ?? [])].find((b) => /^[×✕x]$/.test(b.textContent.trim()) || /close|dismiss/i.test(b.getAttribute('aria-label') ?? '')); if (x) { x.click(); break } }
    }
    // The founder offer shows cut off under the drawer: the page around the picture already says it.
    for (const e of document.querySelectorAll('[data-testid="founder-card"]')) e.style.display = 'none'
    for (const t of document.querySelectorAll('[role="status"],[data-sonner-toast],[class*="toast"]')) t.style.visibility = 'hidden'
  })
  await page.mouse.move(960, 26)
  await sleep(page, 400)
}

async function runClash(page) {
  await click(page, 'Tools')
  await page.getByText('Clash detection').first().click(); await sleep(page, 2500)
  await click(page, 'Run tests')
  await waitText(page, /issues from \d+ clashes/)
  await sleep(page, 1500)
}

/**
 * One clash shown in context: the model ghosted (see-through), the two
 * clashing elements in the highlight colour with their box, the camera back on
 * the whole building (the 3D preset), then two steps closer.
 */
async function clashInContext(page, group = 2) {
  await page.getByText(/^C-[0-9A-F]{6}/).nth(group).click(); await sleep(page, 1200)
  await page.getByText(/\d+ (mm|มม\.?|毫米)/).first().click(); await sleep(page, 5000)
  await page.keyboard.press('Digit5'); await sleep(page, 4500)
  await page.mouse.move(740, 470)
  for (let i = 0; i < 2; i++) { await page.mouse.wheel(0, -60); await sleep(page, 900) }
  await sleep(page, 800)
}

const CLASH_URL = `/?lang=en&validate=0&preview=pricing&model=${MODEL}`
const HEALTH_URL = `/?lang=en&preview=pricing&model=${MODEL}`
const healthReady = (p) => waitText(p, /FIX FIRST|Fix first/i, 120000).catch(() => {})

// Every shot is light theme and the same corner camera (v2).
const JOBS = {
  // Pro hero: the building and the clash summary beside it.
  'wukang-hero': { url: CLASH_URL, run: async (p) => { await clean(p); await runClash(p); await corner(p, 1) } },
  // The model alone (free card, Pro cloud section).
  'wukang-3d-light': { url: CLASH_URL, run: async (p) => { await clean(p); await corner(p) } },
  // Health Score with the "fix first" list (report hero and sections).
  'wukang-health': { url: HEALTH_URL, run: async (p) => { await healthReady(p); await clean(p, { drawer: true }); await corner(p) } },
  // Clash detection: one clash highlighted on the ghosted building.
  'wukang-clash': { url: CLASH_URL, run: async (p) => {
    await clean(p); await corner(p); await runClash(p)
    await click(p, 'See-through'); await clashInContext(p, 2)
  } },
  // Clips.
  'clip-clash': { url: CLASH_URL, clip: true, width: 1280, height: 800, run: async (p) => { await clean(p); await corner(p); await runClash(p); await click(p, 'See-through'); await tidy(p) },
    act: async (p) => { for (const g of [0, 4]) { await clashInContext(p, g); await tidy(p); await sleep(p, 1000) } } },
  'clip-health': { url: HEALTH_URL, clip: true, width: 1280, height: 800, run: async (p) => { await healthReady(p); await clean(p, { drawer: true }); await corner(p); await tidy(p) },
    act: async (p) => {
      const show = p.getByRole('button', { name: await p.evaluate(async () => (await import('/src/i18n/config.ts')).default.t('validation:summary.show3d')) })
      for (const n of [0, 1]) { if (await show.nth(n).count()) { await show.nth(n).click(); await sleep(p, 3200) } }
    } },
}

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
    for (const k of [1, 0.75, 0.6]) {
      const jpg = fit('image/jpeg', k), webp = fit('image/webp', k)
      if (jpg && webp) return { jpg, webp, k: scale * k, w: Math.round(bmp.width * k), h: Math.round(bmp.height * k) }
    }
    throw new Error('does not fit in the size budget')
  }, { b64: png.toString('base64'), scale, max: MAX_BYTES })
  return { ...out, jpg: Buffer.from(out.jpg, 'base64'), webp: Buffer.from(out.webp, 'base64') }
}

/** Screencast frames → VP9 WebM, replayed at their own timing on a canvas. */
async function encodeClip(enc, frames, w, h) {
  const b64 = await enc.evaluate(async ({ frames, w, h }) => {
    const imgs = await Promise.all(frames.map(async (f) => ({ t: f.t, bmp: await createImageBitmap(await (await fetch(`data:image/jpeg;base64,${f.data}`)).blob()) })))
    const c = document.createElement('canvas'); c.width = w; c.height = h
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'
    g.drawImage(imgs[0].bmp, 0, 0, w, h)
    const stream = c.captureStream(30)
    const rec = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp9', videoBitsPerSecond: 1100000 })
    const parts = []; rec.ondataavailable = (e) => parts.push(e.data)
    const done = new Promise((r) => { rec.onstop = r })
    rec.start()
    const t0 = performance.now(), base = imgs[0].t
    for (const f of imgs) {
      const due = (f.t - base) * 1000 - (performance.now() - t0)
      if (due > 0) await new Promise((r) => setTimeout(r, due))
      g.drawImage(f.bmp, 0, 0, w, h)
    }
    await new Promise((r) => setTimeout(r, 400))
    rec.stop(); await done
    const buf = await new Blob(parts, { type: 'video/webm' }).arrayBuffer()
    let s = ''; const u = new Uint8Array(buf); for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000))
    return btoa(s)
  }, { frames, w, h })
  return Buffer.from(b64, 'base64')
}

async function main() {
  fs.mkdirSync(OUT, { recursive: true })
  const tmp = fs.mkdtempSync(path.join(require('os').tmpdir(), 'plans-'))
  const todo = Object.entries(JOBS).filter(([id]) => !ONLY.length || ONLY.includes(id))
  let failed = 0
  for (const [id, j] of todo) {
    const width = j.width ?? 1440, height = j.height ?? 900
    const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: GPU })
    try {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: j.clip ? 1 : 2, acceptDownloads: true })
      const enc = await ctx.newPage()
      let page, cdp
      const start = async () => {
        if (page) await page.close()
        page = await ctx.newPage()
        await open(page, j.url)
        await j.run(page, { tmp })
        await tidy(page)
        cdp = await ctx.newCDPSession(page)
      }
      // A clip moves the model, so each language starts from a fresh page.
      if (!j.clip) await start()
      for (const lang of LANGS) {
        if (j.clip) await start()
        await page.bringToFront()
        await setLang(page, lang)
        await tidy(page)
        const name = id + suffix(lang)
        if (j.clip) {
          const frames = []
          cdp.on('Page.screencastFrame', (f) => { frames.push({ data: f.data, t: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
          await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: width, maxHeight: height, everyNthFrame: 3 })
          await j.act(page)
          await cdp.send('Page.stopScreencast')
          const poster = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })).data, 'base64')
          await enc.bringToFront()
          const webm = await encodeClip(enc, frames, width, height)
          fs.writeFileSync(path.join(OUT, `${id}${suffix(lang)}.webm`), webm)
          const { jpg, webp } = await encode(enc, poster, 1)
          fs.writeFileSync(path.join(OUT, `${id}-poster${suffix(lang)}.jpg`), jpg)
          fs.writeFileSync(path.join(OUT, `${id}-poster${suffix(lang)}.webp`), webp)
          console.log('ok  ', name, `${frames.length} frames`, `webm ${Math.round(webm.length / 1024)} KB`)
        } else {
          const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 2 } })).data, 'base64')
          const { jpg, webp, k, w, h } = await encode(enc, png, 2)
          fs.writeFileSync(path.join(OUT, `${name}.jpg`), jpg)
          fs.writeFileSync(path.join(OUT, `${name}.webp`), webp)
          const figures = lang === 'en' ? (await page.evaluate(() => document.body.innerText).catch(() => '')).match(/\d+ clashes in \d+ groups[^\n]*|Estimated rework[^\n]*|VALIDATION[^\n]*|\b\d+ issues from \d+ clashes/g) : []
          console.log('ok  ', name, `${w}×${h} @${k}x`, `jpg ${Math.round(jpg.length / 1024)} KB`, '|', [...new Set(figures ?? [])].slice(0, 3).join(' · '))
        }
      }
    } catch (e) { failed++; console.log('FAIL', id, String(e).slice(0, 400)) }
    await browser.close()
  }
  fs.rmSync(tmp, { recursive: true, force: true })
  if (failed) process.exitCode = 1
}

main()
