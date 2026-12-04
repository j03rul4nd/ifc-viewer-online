// Record product demo videos from real screen captures of the app.
//   node scripts/video/record-offer-demos.mjs delivery|report
// Env: APP_URL (default http://localhost:3373/), CHROME_EXE.
// Needs the app served at APP_URL (vite dev or `vite preview` of a build).
// Writes public/videos/offer/<scene>-demo.webm, -poster.jpg/.webp,
// -step-1..4.jpg and scripts/video/out/<scene>-cues.json.
// THEME=light: only the step stills, as <scene>-step-N-light.jpg (no video, no poster).
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync, writeFileSync, readFileSync, statSync, copyFileSync } from 'node:fs'
import { resolve } from 'node:path'

const EXE = process.env.CHROME_EXE || 'C:/Program Files/Google/Chrome/Application/chrome.exe'
const FF = process.env.FFMPEG || 'C:/Users/joelb/AppData/Local/ms-playwright/ffmpeg-1011/ffmpeg-win64.exe'
const URL = process.env.APP_URL || 'http://localhost:3373/'
const scene = process.argv[2]
if (!['delivery', 'report'].includes(scene)) { console.error('usage: record-offer-demos.mjs delivery|report'); process.exit(1) }
const W = 1280, H = 720
const OUT = 'scripts/video/out'
const PUB = 'public/videos/offer'
const MODEL = 'public/Ifc2x3_Duplex_Architecture.ifc'
const IDS = 'scripts/video/fixtures/project-requirements.ids'
mkdirSync(OUT, { recursive: true }); mkdirSync(PUB, { recursive: true })
const LIGHT = process.env.THEME === 'light'
const log = (...a) => console.log(`[${scene}]`, ...a)

const browser = await chromium.launch({ executablePath: EXE, headless: process.env.HEADLESS === '1',
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-features=WebGPU,Vulkan', '--use-angle=d3d11'] })
const ctx = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: 1,
  recordVideo: { dir: OUT, size: { width: W, height: H } },
})
const page = await ctx.newPage()
const tVideo = Date.now()           // video timeline origin (approx.)
page.on('pageerror', (e) => log('pageerror', e.message.slice(0, 160)))
page.on('filechooser', async (fc) => { log('filechooser'); await fc.setFiles(nextFile) })
let nextFile = MODEL

await page.addInitScript((light) => {
  try { localStorage.setItem('ifc-locale', 'en'); if (light) localStorage.setItem('ifc-theme', 'light') } catch {}
  // Visible cursor: headless captures have none.
  const add = () => {
    if (document.getElementById('__rec_cursor')) return
    const c = document.createElement('div'); c.id = '__rec_cursor'
    c.style.cssText = 'position:fixed;left:0;top:0;width:22px;height:22px;z-index:2147483647;pointer-events:none;transform:translate(-100px,-100px);transition:none'
    c.innerHTML = '<svg width="22" height="22" viewBox="0 0 22 22"><path d="M3 2l14 9-6 1.4L8 19z" fill="#111" stroke="#fff" stroke-width="1.6" stroke-linejoin="round"/></svg>'
    document.documentElement.appendChild(c)
    addEventListener('mousemove', (e) => { c.style.transform = `translate(${e.clientX - 3}px,${e.clientY - 2}px)` }, true)
    addEventListener('mousedown', () => { c.style.scale = '0.85' }, true)
    addEventListener('mouseup', () => { c.style.scale = '1' }, true)
  }
  if (document.readyState === 'loading') addEventListener('DOMContentLoaded', add); else add()
}, LIGHT)

// ── helpers ───────────────────────────────────────────────────────────────────
const now = () => (Date.now() - tVideo) / 1000
const wait = (ms) => page.waitForTimeout(ms)
let mx = W / 2, my = H / 2
async function moveTo(x, y, ms = 900) {
  const steps = Math.max(12, Math.round(ms / 16))
  const sx = mx, sy = my
  for (let i = 1; i <= steps; i++) {
    const t = i / steps, e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2
    await page.mouse.move(sx + (x - sx) * e, sy + (y - sy) * e)
    await wait(ms / steps)
  }
  mx = x; my = y
}
async function clickLoc(loc, { pause = 350, ms = 900, dx = 0.5, dy = 0.5 } = {}) {
  await loc.waitFor({ state: 'visible', timeout: 20000 })
  await loc.scrollIntoViewIfNeeded().catch(() => {})
  const b = await loc.boundingBox()
  if (!b) throw new Error('no box')
  await moveTo(b.x + b.width * dx, b.y + b.height * dy, ms)
  await wait(pause)
  await page.mouse.down(); await wait(80); await page.mouse.up()
}
const btn = (re) => page.getByRole('button', { name: re }).first()
async function waitFor(fn, timeout = 60000, arg) {
  const t0 = Date.now()
  while (Date.now() - t0 < timeout) {
    if (await page.evaluate(fn, arg).catch(() => false)) return true
    await wait(400)
  }
  return false
}

const cues = []
let flowFailed = false
let trim = 0
function cueStart(step) { cues.push({ start: now(), end: null, step }) }
function cueEnd() { const c = cues[cues.length - 1]; if (c && c.end == null) c.end = now() }
function cue(step) { cueEnd(); cueStart(step) }

async function shot(name) {
  const p = `${PUB}/${scene}-${name}${LIGHT ? '-light' : ''}.jpg`
  await page.screenshot({ path: p, type: 'jpeg', quality: 80 })
  log('shot', p)
}

async function openViewerWithModel() {
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 300000 })
  if (!(await waitFor(() => /open an ifc file/i.test(document.body.innerText), 240000))) throw new Error('landing never rendered')
  await wait(1200)
  trim = now()                       // the story starts on the landing page
  cueStart(scene === 'delivery' ? 'open' : 'open')
  nextFile = MODEL
  await clickLoc(btn(/open an ifc file/i), { ms: 1100 })
  // Upload dialog: a file input with a drop zone; click it like a user would.
  await wait(1200)
  // Upload dialog: click the drop zone, the file chooser gets the model.
  const zone = page.locator('div[role=button][tabindex="0"]:has-text("browse")').first()
  await clickLoc(zone, { ms: 900 }).catch((e) => log('zone', e.message.slice(0, 80)))
  await wait(1500)
  // Review step (if shown): press its primary "Open/Load" button.
  const primary = page.locator('button[autofocus], button:text-matches("^(open|load)", "i")').last()
  if (await primary.isVisible().catch(() => false) && !(await page.evaluate(() => !!document.querySelector('canvas')))) {
    await clickLoc(primary, { ms: 700 }).catch(() => {})
  }
  const ok = await waitFor(() => !!document.querySelector('canvas') && /Duplex/i.test(document.body.innerText) && !/loading|parsing/i.test(document.querySelector('[role=progressbar]')?.textContent || ''), 120000)
  log('model loaded', ok)
  await wait(3500)
}

async function zoomOut(ticks) {
  const b = await page.locator('canvas').first().boundingBox()
  if (!b) return
  await moveTo(b.x + b.width * 0.45, b.y + b.height * 0.35, 700)
  for (let i = 0; i < ticks; i++) { await page.mouse.wheel(0, 260); await wait(280) }
}
async function closeTopDialog() {
  await page.keyboard.press('Escape'); await wait(600)
}

// ── scenes ────────────────────────────────────────────────────────────────────
try {
  await openViewerWithModel()
  await moveTo(W * 0.55, H * 0.45, 1200)
  await wait(1500)

  if (scene === 'delivery') {
    // 1 · load the project's requirements (IDS)
    cue('requirements')
    await clickLoc(btn(/^check$/i))
    await wait(900)
    await clickLoc(page.getByRole('menuitem', { name: /check against ids/i }).or(page.getByText(/check against ids/i)).first())
    await wait(1400)
    nextFile = IDS
    await clickLoc(page.locator('label:has(input[accept*=".ids"])').first(), { ms: 900 })
    await waitFor(() => /project-requirements\.ids/.test(document.body.innerText), 20000)
    await wait(2200)
    await shot('step-1')
    // 2 · run the check
    cue('run')
    await clickLoc(btn(/^run|^check/i).and(page.locator('button.bg-\\[var\\(--accent\\)\\]')).first().or(btn(/^run/i)))
    await waitFor(() => /view results/i.test(document.body.innerText), 90000)
    await wait(3200)
    await shot('step-2')
    await clickLoc(btn(/view results/i))
    await wait(2500)
    // 3 · failing requirements → highlight + per-element detail
    cue('failures')
    await clickLoc(btn(/^highlight$/i))
    await wait(3000)
    const failRow = page.locator('button:has(span:text("✗"))').first()
    await clickLoc(failRow).catch((e) => log('failRow', e.message.slice(0, 80)))
    await wait(2500)
    cue('element')
    const elemRow = page.locator('button.pl-8').first()
    await clickLoc(elemRow).catch((e) => log('elemRow', e.message.slice(0, 80)))
    await wait(4500)
    await shot('step-3')
    await moveTo(W * 0.6, H * 0.3, 1200)
    await wait(2000)
    // 4 · export the result for the main contractor (report / BCF)
    cue('export')
    const idsExport = page.locator('button:text-is("Re-run") ~ button:has-text("Export"), button:text-is("Re-run") ~ * button:has-text("Export")').first()
    await clickLoc(idsExport)
    await wait(3500)
    await shot('step-4')
    await moveTo(mx - 20, my + 50, 1200)
    await wait(4000)
    cueEnd()
  } else {
    // report: health score → issues → export certificate/report
    cue('validate')
    await clickLoc(btn(/^validate/i))
    await waitFor(() => /health score/i.test(document.body.innerText) || document.querySelector('[title^="Health Score"]'), 60000)
    await wait(2500)
    await shot('step-1')
    cue('score')
    const pill = page.locator('[title^="Health Score"]').first()
    if (await pill.isVisible().catch(() => false)) await moveTo(...(await (async () => { const b = await pill.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] })()), 1000)
    await wait(3500)
    await shot('step-2')
    cue('issues')
    // expand an issue group, then an element in it
    const group = page.locator('[data-issue], button:has-text("GUID"), button:has-text("name"), button:has-text("Name")').first()
    await clickLoc(group).catch((e) => log('group', e.message.slice(0, 80)))
    await wait(3000)
    await shot('step-3')
    await moveTo(W * 0.5, H * 0.4, 1200)
    await wait(3000)
    cue('export')
    await clickLoc(btn(/^export$/i).last())
    await wait(2500)
    cue('certificate')
    const cert = page.getByText(/^certificate$/i).first()
    await clickLoc(cert).catch(() => {})
    await wait(2500)
    const rep = page.getByText(/^delivery report$/i).first()
    await clickLoc(rep).catch(() => {})
    await wait(3000)
    await shot('step-4')
    await wait(3000)
    cueEnd()
  }
} catch (e) {
  log('FLOW ERROR', e.message.slice(0, 300)); flowFailed = true
  await page.screenshot({ path: `${OUT}/${scene}-error.png` }).catch(() => {})
}

const videoPath = await page.video().path()
await ctx.close()
const raw = `${OUT}/${scene}-raw.webm`
rmSync(raw, { force: true }); renameSync(videoPath, raw)
if (flowFailed) { await browser.close(); log('flow failed — raw kept, nothing encoded'); process.exit(1) }
if (LIGHT) { rmSync(raw, { force: true }); await browser.close(); log('light stills done'); process.exit(0) }

// ── encode: trim the warm-up, drop audio, VP8 at a modest bitrate ────────────
const total = now()
log('encoding…')
const final = `${PUB}/${scene}-demo.webm`
const enc = (kbps, scale) => execFileSync(FF, ['-y', '-ss', trim.toFixed(2), '-i', raw, '-an',
  '-vf', `scale=${scale}:flags=lanczos`, '-c:v', 'libvpx', '-b:v', `${kbps}k`, '-maxrate', `${Math.round(kbps * 1.5)}k`,
  '-bufsize', `${kbps * 2}k`, '-qmin', '4', '-qmax', '50', '-deadline', 'good', '-cpu-used', '4', '-auto-alt-ref', '1', '-lag-in-frames', '16', final], { stdio: 'pipe' })
enc(420, '1280:720')
if (statSync(final).size > 4 * 1024 * 1024) enc(300, '960:540')
log('video', final, (statSync(final).size / 1048576).toFixed(2), 'MB', 'trim', trim.toFixed(2), 'total', total.toFixed(1))

const outCues = cues.map((c) => ({ start: +(c.start - trim).toFixed(2), end: +((c.end ?? total) - trim).toFixed(2), step: c.step }))
writeFileSync(`${OUT}/${scene}-cues.json`, JSON.stringify(outCues, null, 2) + '\n')
log('cues', JSON.stringify(outCues))

// ── poster (+ webp via the browser's own encoder) ────────────────────────────
const posterStep = scene === 'delivery' ? 'step-3' : 'step-2'
copyFileSync(`${PUB}/${scene}-${posterStep}.jpg`, `${PUB}/${scene}-poster.jpg`)
const p2 = await browser.newPage()
await p2.setContent('<canvas id=c></canvas>')
const b64 = readFileSync(`${PUB}/${scene}-poster.jpg`).toString('base64')
const webp = await p2.evaluate(async (src) => {
  const img = new Image(); img.src = src; await img.decode()
  const c = document.getElementById('c'); c.width = img.width; c.height = img.height
  c.getContext('2d').drawImage(img, 0, 0)
  return c.toDataURL('image/webp', 0.8).split(',')[1]
}, 'data:image/jpeg;base64,' + b64)
writeFileSync(`${PUB}/${scene}-poster.webp`, Buffer.from(webp, 'base64'))
await browser.close()
log('done', resolve(final))
