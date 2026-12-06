// ─── Plan detail captures (Wukang Mansion) ────────────────────────────────────
// Stills and short clips for the /pricing/<plan>/ detail pages, all shot on the
// real app with one real model: the Wukang Mansion reference IFC (LOD 200/300,
// 14.7 MB). Nothing is mocked — every figure on a picture (Health Score, issues,
// clashes, estimated rework) is what the viewer computed in this run, and the
// script logs those figures so the copy can be checked against them.
//
//   npx vite --port 3377
//   node scripts/seo/plan-captures/capture.cjs [--base http://localhost:3377] [--only id,…]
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
const OUT = path.join(ROOT, 'public/screens/plans')
const MAX_BYTES = 220 * 1024
const CHROME = process.env.CHROME_PATH || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const MODEL = '/models/wukang/wukang-mansion.ifc'

const sleep = (page, ms) => page.waitForTimeout(ms)
const waitText = (page, re, timeout = 240000) => page.waitForFunction((s) => new RegExp(s).test(document.body.innerText), re.source, { timeout, polling: 500 })

async function open(page, url) {
  await page.goto(`${BASE}/favicon.svg`, { waitUntil: 'commit' })
  await page.evaluate(() => { localStorage.clear(); sessionStorage.clear(); localStorage.setItem('ifc.analytics.optout', '1') })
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

/** A 3/4 view: the app's own 3D preset, then a short orbit and a little zoom. */
async function threeQuarter(page, dx = -170, dy = 30, zoom = 2) {
  // The viewer's own fit-on-load framing is already a 3/4 view; nudge it.
  dx = Math.round(dx / 3); dy = Math.round(dy / 3); zoom = Math.max(0, zoom - 1)
  const c = await page.locator('canvas').first().boundingBox()
  const x = c.x + c.width * 0.45, y = c.y + c.height * 0.5
  await page.mouse.move(x, y); await page.mouse.down()
  for (let i = 1; i <= 20; i++) await page.mouse.move(x + (dx * i) / 20, y + (dy * i) / 20)
  await page.mouse.up(); await sleep(page, 500)
  for (let i = 0; i < zoom; i++) { await page.mouse.wheel(0, -40); await sleep(page, 150) }
  void zoom
  await page.mouse.move(c.x + 4, c.y + c.height - 4)
  await sleep(page, 1500)
}

async function dark(page) { /* the app opens dark */ void page }
async function light(page) { const t = page.getByRole('button', { name: /^Theme:/ }); await t.first().click(); await sleep(page, 1200) }

async function runClash(page) {
  await click(page, 'Tools')
  await page.getByText('Clash detection').first().click(); await sleep(page, 2500)
  await click(page, 'Run tests')
  await waitText(page, /issues from \d+ clashes/)
  await sleep(page, 1500)
}

const JOBS = {
  // The model itself, 3/4, dark and light: the opening picture of every page.
  'wukang-3d-dark': { url: `/?lang=en&validate=0&model=${MODEL}`, run: async (p) => { await clean(p); await threeQuarter(p) } },
  'wukang-3d-light': { url: `/?lang=en&validate=0&model=${MODEL}`, run: async (p) => { await light(p); await clean(p); await threeQuarter(p) } },
  // Health Score with the "fix first" list (what a one-off report certifies).
  'wukang-health': { url: `/?lang=en&model=${MODEL}`, run: async (p) => {
    await waitText(p, /FIX FIRST|Fix first/i, 120000).catch(() => {})
    await clean(p, { drawer: true }); await threeQuarter(p, -150, 20, 1)
  } },
  // Clash detection: the issue list and one clash walked to in see-through.
  'wukang-clash': { url: `/?lang=en&validate=0&model=${MODEL}`, run: async (p) => {
    await clean(p); await threeQuarter(p, -150, 20, 0); await runClash(p)
    await click(p, 'See-through')
    await p.getByText(/^C-[0-9A-F]{6}/).nth(2).click(); await sleep(p, 1200); await p.getByText(/overlap \d+ mm/).first().click(); await sleep(p, 3000); await p.mouse.move(700, 450); for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, 50); await sleep(p, 250) } await sleep(p, 1200)
    await p.mouse.move(40, 880); await sleep(p, 800)
  } },
  'wukang-clash-light': { url: `/?lang=en&validate=0&model=${MODEL}`, run: async (p) => {
    await light(p); await clean(p); await threeQuarter(p, -150, 20, 0); await runClash(p)
    await click(p, 'See-through')
    await p.getByText(/^C-[0-9A-F]{6}/).nth(2).click(); await sleep(p, 1200); await p.getByText(/overlap \d+ mm/).first().click(); await sleep(p, 3000); await p.mouse.move(700, 450); for (let i = 0; i < 3; i++) { await p.mouse.wheel(0, 50); await sleep(p, 250) } await sleep(p, 1200)
    await p.mouse.move(40, 880); await sleep(p, 800)
  } },
  // Clips.
  'clip-orbit': { url: `/?lang=en&validate=0&model=${MODEL}`, clip: true, width: 1280, height: 800, run: async (p) => { await clean(p); await threeQuarter(p, -120, 20, 1) },
    act: async (p) => {
      const c = await p.locator('canvas').first().boundingBox(); const x = c.x + c.width * 0.5, y = c.y + c.height * 0.5
      await p.mouse.move(x, y); await p.mouse.down()
      for (let i = 1; i <= 160; i++) { await p.mouse.move(x + i * 2.4, y + Math.sin(i / 50) * 12); await sleep(p, 40) }
      await p.mouse.up(); await sleep(p, 600)
    } },
  'clip-clash': { url: `/?lang=en&validate=0&model=${MODEL}`, clip: true, width: 1280, height: 800, run: async (p) => { await clean(p); await threeQuarter(p, -150, 20, 0); await runClash(p); await click(p, 'See-through') },
    act: async (p) => {
      const items = p.getByText(/^C-[0-9A-F]{6}/)
      for (const n of [0, 2, 4, 7]) { await items.nth(n).click(); await sleep(p, 2200) }
    } },
  'clip-health': { url: `/?lang=en&model=${MODEL}`, clip: true, width: 1280, height: 800, run: async (p) => { await waitText(p, /FIX FIRST|Fix first/i, 120000).catch(() => {}); await clean(p, { drawer: true }); await threeQuarter(p, -150, 20, 0) },
    act: async (p) => {
      const show = p.getByRole('button', { name: 'Show in 3D' })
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
    const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] })
    try {
      const ctx = await browser.newContext({ viewport: { width, height }, deviceScaleFactor: 1, acceptDownloads: true })
      const page = await ctx.newPage()
      await open(page, j.url)
      await j.run(page, { tmp })
      const cdp = await ctx.newCDPSession(page)
      const enc = await ctx.newPage()
      if (j.clip) {
        const frames = []
        cdp.on('Page.screencastFrame', (f) => { frames.push({ data: f.data, t: f.metadata.timestamp }); cdp.send('Page.screencastFrameAck', { sessionId: f.sessionId }).catch(() => {}) })
        await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, maxWidth: width, maxHeight: height, everyNthFrame: 2 })
        await j.act(page)
        await cdp.send('Page.stopScreencast')
        const poster = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 1 } })).data, 'base64')
        const webm = await encodeClip(enc, frames, width, height)
        fs.writeFileSync(path.join(OUT, `${id}.webm`), webm)
        const { jpg, webp } = await encode(enc, poster, 1)
        fs.writeFileSync(path.join(OUT, `${id}-poster.jpg`), jpg)
        fs.writeFileSync(path.join(OUT, `${id}-poster.webp`), webp)
        console.log('ok  ', id, `${frames.length} frames`, `webm ${Math.round(webm.length / 1024)} KB`)
      } else {
        const png = Buffer.from((await cdp.send('Page.captureScreenshot', { format: 'png', clip: { x: 0, y: 0, width, height, scale: 2 } })).data, 'base64')
        const { jpg, webp, k, w, h } = await encode(enc, png, 2)
        fs.writeFileSync(path.join(OUT, `${id}.jpg`), jpg)
        fs.writeFileSync(path.join(OUT, `${id}.webp`), webp)
        const figures = (await page.evaluate(() => document.body.innerText).catch(() => '')).match(/\d+ clashes in \d+ groups[^\n]*|Estimated rework[^\n]*|VALIDATION[^\n]*|\b\d+ issues from \d+ clashes/g)
        console.log('ok  ', id, `${w}×${h} @${k}x`, `jpg ${Math.round(jpg.length / 1024)} KB`, '|', [...new Set(figures ?? [])].slice(0, 3).join(' · '))
      }
    } catch (e) { failed++; console.log('FAIL', id, String(e).slice(0, 400)) }
    await browser.close()
  }
  fs.rmSync(tmp, { recursive: true, force: true })
  if (failed) process.exitCode = 1
}

main()
