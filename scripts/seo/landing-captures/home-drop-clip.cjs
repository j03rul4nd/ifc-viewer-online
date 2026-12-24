// ─── Home page: from dropping a file to reading a property, in one take ───────
// Records the viewer itself in each language: the file is dropped on the home,
// the model appears, a wall is clicked and its properties are on screen, with a
// clock that starts at the drop. Nothing is cut or sped up between the drop and
// the end; only the wait before the drop is trimmed. Writes
//   public/media/film/<lang>/drop.mp4 and drop.webp (the last frame), 1280x720
//   public/media/film/<lang>/drop-tall.mp4 and .webp, 780x1040: the phone
//     layout of the viewer in a 390x520 window, for screens under 640 px
//
//   node scripts/seo/landing-captures/home-drop-clip.cjs --file <a copy of the Vienna model with another header date>
//        [--base https://www.ifcvieweronline.eu] [--langs en,es] [--raw <dir>] [--only wide,tall]
//
// The copy matters: the original is a file we ship, and shipped files may have
// geometry prepared in advance. Needs a local Chrome with a GPU. Watch every clip.

const fs = require('fs')
const os = require('os')
const path = require('path')
const { execFileSync } = require('child_process')
const { chromium } = require('playwright-core')
const FFMPEG = require('ffmpeg-static')

const ROOT = path.resolve(__dirname, '../../..')
const arg = (name, fallback) => { const i = process.argv.indexOf(`--${name}`); return i > 0 ? process.argv[i + 1] : fallback }
const BASE = arg('base', 'https://www.ifcvieweronline.eu').replace(/\/$/, '')
const FILE = arg('file', '')
const LANGS = arg('langs', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const RAW = arg('raw', path.join(os.tmpdir(), 'home-drop'))
// `click` is a wall of the model as it first appears. The list of issues is folded as soon as it opens, with its own button.
const VIEWS = {
  wide: { name: 'drop', w: 1600, h: 900, dpr: 1, out: [1280, 720], click: [1125, 662], clock: 64, crf: '26' },
  tall: { name: 'drop-tall', w: 390, h: 520, dpr: 2, out: [780, 1040], click: [262, 318], clock: 13, crf: '27' },
}
const ONLY = arg('only', 'wide,tall').split(',')
for (const v of Object.keys(VIEWS)) if (arg(`click-${v}`)) VIEWS[v].click = arg(`click-${v}`).split(',').map(Number)

/** The name of the phone's properties tab. */
const tab = (lang) => JSON.parse(fs.readFileSync(path.join(ROOT, `src/locales/${lang}/toolbar.json`), 'utf8')).navProps

const CLOCK = (top) => {
  const c = document.createElement('div')
  c.style.cssText = `position:fixed;left:50%;top:${top}px;transform:translateX(-50%);z-index:2147483647;pointer-events:none;background:var(--text,#16191d);color:var(--bg,#f6f5f1);border-radius:10px;padding:6px 14px;font:600 22px/1.2 Geist,system-ui,sans-serif;font-variant-numeric:tabular-nums`
  c.textContent = `${(0).toFixed(1)} s`
  document.documentElement.appendChild(c)
  const t0 = performance.now()
  const tick = () => { if (window.__stopClock) return; c.textContent = `${((performance.now() - t0) / 1000).toFixed(1)} s`; requestAnimationFrame(tick) }
  tick()
}

/** Presses the fold button of the issues drawer the moment it appears. */
const FOLD = () => {
  const fold = () => {
    const d = document.querySelector('[data-bottom-drawer="validation"]'); if (!d) return
    const top = d.getBoundingClientRect().top
    const b = [...d.querySelectorAll('button')].map((el) => ({ el, r: el.getBoundingClientRect() })).filter(({ r }) => r.width > 0 && r.top - top < 50).sort((a, b) => b.r.x - a.r.x)[0]
    if (b) { b.el.click(); watch.disconnect() }
  }
  const watch = new MutationObserver(fold); watch.observe(document.documentElement, { childList: true, subtree: true })
}

async function take(browser, lang, view) {
  const { w: W, h: H, dpr, click: CLICK } = view
  const phone = W < 640
  const dir = path.join(RAW, `${view.name}-${lang}`); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(dir, { recursive: true })
  const ctx = await browser.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: dpr, isMobile: phone, hasTouch: phone, colorScheme: 'light', locale: lang })
  await ctx.addInitScript(() => { try { localStorage.setItem('ifc.analytics.optout', '1') } catch { /* private */ } })
  await ctx.addInitScript({ path: path.join(ROOT, 'scripts/video/overlay.js') })
  const page = await ctx.newPage()
  await page.goto(`${BASE}/${lang === 'en' ? '' : `${lang}/`}?validate=0`)
  await page.waitForSelector('#compare'); await page.waitForTimeout(5000)
  await page.evaluate(() => { const i = document.createElement('input'); i.type = 'file'; i.id = '__f'; i.style.display = 'none'; document.body.append(i) })
  if (!phone) await page.evaluate(`(${FOLD})()`)
  await page.setInputFiles('#__f', FILE)
  const cdp = await ctx.newCDPSession(page)
  const frames = []
  cdp.on('Page.screencastFrame', (e) => {
    const file = path.join(dir, `f${String(frames.length).padStart(5, '0')}.jpg`)
    fs.writeFileSync(file, Buffer.from(e.data, 'base64')); frames.push({ file, t: e.metadata.timestamp })
    void cdp.send('Page.screencastFrameAck', { sessionId: e.sessionId }).catch(() => {})
  })
  await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 92, maxWidth: W * dpr, maxHeight: H * dpr, everyNthFrame: 1 })
  await page.mouse.move(W - 40, H - 40)
  await page.evaluate((n) => window.__lv.ghost(n), path.basename(FILE))
  const from = Date.now() / 1000
  await page.mouse.move(W / 2, H * 0.55, { steps: 28 })
  await page.waitForTimeout(250)
  await page.evaluate(`(${CLOCK})(${view.clock})`)
  await page.evaluate(() => {
    window.__lv.ghost(null); if (innerWidth < 640) window.__lv.cursor(false)
    const dt = new DataTransfer(); dt.items.add(document.querySelector('#__f').files[0])
    const el = document.querySelector('.landing-scroll') ?? document.body
    for (const t of ['dragenter', 'dragover', 'drop']) el.dispatchEvent(new DragEvent(t, { bubbles: true, cancelable: true, dataTransfer: dt }))
  })
  // The load card has come and gone.
  await page.waitForFunction(() => /vienna-apartment/.test(document.body.innerText) && document.querySelector('canvas') && !document.querySelector('[role="progressbar"]'), null, { timeout: 90000 })
  await page.waitForTimeout(900)
  if (phone) {
    await page.touchscreen.tap(CLICK[0], CLICK[1]); await page.waitForTimeout(700)
    await page.getByRole('button', { name: tab(lang), exact: true }).last().tap()
  } else {
    await page.mouse.move(CLICK[0], CLICK[1], { steps: 18 })
    await page.mouse.click(CLICK[0], CLICK[1])
  }
  await page.waitForFunction(() => /GlobalId/i.test(document.body.innerText), null, { timeout: 8000 })
  await page.waitForTimeout(700)
  await page.evaluate(() => { window.__stopClock = true })
  await page.waitForTimeout(2500)
  const to = Date.now() / 1000
  await cdp.send('Page.stopScreencast'); await page.screenshot({ path: path.join(dir, 'end.png') }); await ctx.close()
  return { dir, frames, from, to }
}

function encode({ dir, frames, from, to }, lang, view) {
  const size = `scale=${view.out.join(':')}:flags=lanczos`
  let i = 0
  while (i + 1 < frames.length && frames[i + 1].t <= from) i++
  const list = ['ffconcat version 1.0']; let last = ''
  for (let t = from; i < frames.length && t < to; i++) {
    const end = Math.min(to, Math.max(t, frames[i + 1]?.t ?? to))
    if (end <= t) continue
    last = frames[i].file.replace(/\\/g, '/'); list.push(`file '${last}'`, `duration ${(end - t).toFixed(4)}`); t = end
  }
  list.push(`file '${last}'`); fs.writeFileSync(path.join(dir, 'list.txt'), list.join('\n'))
  const out = path.join(ROOT, 'public/media/film', lang); fs.mkdirSync(out, { recursive: true })
  const ff = (args) => execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' })
  ff(['-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', `fps=30,${size},setsar=1`, '-t', (to - from).toFixed(3), '-c:v', 'libx264', '-preset', 'slow', '-crf', view.crf, '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-g', '120', '-movflags', '+faststart', '-an', path.join(out, `${view.name}.mp4`)])
  ff(['-i', path.join(dir, 'end.png'), '-vf', size, '-c:v', 'libwebp', '-quality', '80', path.join(out, `${view.name}.webp`)])
}

async function main() {
  if (!FILE) throw new Error('--file is needed')
  const browser = await chromium.launch({ channel: 'chrome', args: ['--ignore-gpu-blocklist', '--use-angle=d3d11'] })
  for (const lang of LANGS) for (const view of ONLY.map((v) => VIEWS[v])) {
    try { const t = await take(browser, lang, view); encode(t, lang, view); console.log('ok', view.name, lang, (t.to - t.from).toFixed(1), 's', t.frames.length, 'frames') } catch (e) { console.log('FAIL', view.name, lang, String(e).slice(0, 300)); process.exitCode = 1 }
  }
  await browser.close()
}
main()
