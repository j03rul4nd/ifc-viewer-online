// Record product demo videos from real screen captures of the app.
//   node scripts/video/record-offer-demos.mjs delivery|report [lang]
// One recording per language (default en). English files keep the plain name,
// the rest end in -<lang>. The moments of each recording go to
// scripts/seo/offer-landings/recorded.json, which the pages read for captions.
// Env: APP_URL (default http://localhost:3373/), CHROME_EXE.
// Needs the app served at APP_URL (vite dev or `vite preview` of a build).
// Writes public/videos/offer/<scene>-demo.webm, -poster.jpg/.webp,
// -step-1..4.jpg and scripts/video/out/<scene>-cues.json.
// THEME=light: only the step stills, as <scene>-step-N-light.jpg (no video, no poster).
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, renameSync, rmSync, writeFileSync, readFileSync, statSync, copyFileSync, existsSync } from 'node:fs'
import { resolve } from 'node:path'

const EXE = process.env.CHROME_EXE || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const FF = process.env.FFMPEG || (process.platform === 'win32' ? 'C:/Users/joelb/AppData/Local/ms-playwright/ffmpeg-1011/ffmpeg-win64.exe' : 'ffmpeg')
const LANG = process.argv[3] || 'en'
const SFX = LANG === 'en' ? '' : `-${LANG}`
const URL = `${process.env.APP_URL || 'http://localhost:3373/'}?lang=${LANG}`
const scene = process.argv[2]
if (!['delivery', 'report'].includes(scene)) { console.error('usage: record-offer-demos.mjs delivery|report'); process.exit(1) }
const W = 1280, H = 720
const OUT = 'scripts/video/out'
const PUB = process.env.OUT_DIR || 'public/videos/offer'
const MODEL = 'public/Ifc2x3_Duplex_Architecture.ifc'
const IDS = 'scripts/video/fixtures/project-requirements.ids'
mkdirSync(OUT, { recursive: true }); mkdirSync(PUB, { recursive: true })
// The app's own words in this language, so the script presses the same buttons.
const dict = Object.fromEntries(['landing', 'common', 'toolbar', 'ids', 'validation'].map((ns) => [ns, JSON.parse(readFileSync(`src/locales/${LANG}/${ns}.json`, 'utf8'))]))
const T = (key) => { const [ns, ...k] = key.split('.'); const v = k.reduce((o, x) => o?.[x], dict[ns]); if (typeof v !== 'string') throw new Error(`no text for ${key} in ${LANG}`); return v.replace(/…$/, '') }
const X = (key, flags = 'i') => new RegExp(T(key).replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'), flags)
const only = (key) => new RegExp(`^\\s*${X(key).source}\\s*$`, 'i')
const LIGHT = process.env.THEME === 'light'
const log = (...a) => console.log(`[${scene}]`, ...a)

const browser = await chromium.launch({ executablePath: EXE, headless: process.env.HEADLESS === '1',
  args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--force-color-profile=srgb', '--disable-features=WebGPU,Vulkan', process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=gl'] })
const ctx = await browser.newContext({
  viewport: { width: W, height: H }, deviceScaleFactor: 1,
  recordVideo: { dir: OUT, size: { width: W, height: H } },
})
const page = await ctx.newPage()
const tVideo = Date.now()           // video timeline origin (approx.)
page.on('pageerror', (e) => log('pageerror', e.message.slice(0, 160)))
page.on('filechooser', async (fc) => { log('filechooser'); await fc.setFiles(nextFile) })
let nextFile = MODEL

await page.addInitScript(({ light, lang }) => {
  try { localStorage.setItem('ifc-locale', lang); localStorage.setItem('ifc.analytics.optout', '1'); localStorage.setItem('ifc-theme', light ? 'light' : 'dark') } catch {}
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
}, { light: LIGHT, lang: LANG })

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
  if (!(await waitSeen(loc, 40000))) throw new Error(`not visible: ${loc}`)
  await loc.scrollIntoViewIfNeeded().catch(() => {})
  const b = await loc.boundingBox()
  if (!b) throw new Error('no box')
  await moveTo(b.x + b.width * dx, b.y + b.height * dy, ms)
  await wait(pause)
  await page.mouse.down(); await wait(80); await page.mouse.up()
}
const btn = (re) => page.getByRole('button', { name: re }).first()
/** Long waits for the machine, cut out of the video: the take shows the product, not a busy recorder. */
const cuts = []
async function until(check, timeout) {
  const t0 = now()
  let ok = false
  while (!ok && now() - t0 < timeout / 1000) { ok = await check().catch(() => false); if (!ok) await wait(400) }
  if (now() - t0 > 3) cuts.push([t0 + 1.2, now() - 0.6])
  return ok
}
const waitFor = (fn, timeout = 60000, arg) => until(() => page.evaluate(fn, arg), timeout)
const waitSeen = (loc, timeout = 180000) => until(() => loc.isVisible(), timeout)

const cues = []
let flowFailed = false
let trim = 0
function cueStart(step) { cues.push({ start: now(), end: null, step }) }
function cueEnd() { const c = cues[cues.length - 1]; if (c && c.end == null) c.end = now() }
function cue(step) { cueEnd(); cueStart(step) }

// ── callouts: the numbered marks over each still, measured on the real element ──
const callouts = []
/** Centre of an element as [x %, y %] of the frame; `side` moves the mark next to it. */
async function at(loc, side = 'right') {
  const b = await loc.filter({ visible: true }).first().boundingBox({ timeout: 15000 }).catch(() => null)
  if (!b) throw new Error(`callout element not on screen: ${loc}`)
  const x = side === 'right' ? Math.min(b.x + b.width + 12, W - 14) : side === 'left' ? Math.max(b.x - 12, 14) : b.x + b.width / 2
  return [+(x / W * 100).toFixed(1), +((b.y + b.height / 2) / H * 100).toFixed(1)]
}
async function mark(a, b) { callouts.push([await at(...a), await at(...b)]) }

async function shot(name) {
  const p = `${PUB}/${scene}-${name}${LIGHT ? '-light' : ''}${SFX}.jpg`
  await page.screenshot({ path: p, type: 'jpeg', quality: 80 })
  log('shot', p)
}

async function openViewerWithModel() {
  await page.goto(URL, { waitUntil: 'domcontentloaded', timeout: 300000 })
  if (!(await waitFor((t) => new RegExp(t, 'i').test(document.body?.innerText ?? ''), 240000, X('landing.actions.openAnIfc').source))) throw new Error('landing never rendered')
  await wait(1200)
  trim = now()                       // the story starts on the landing page
  cueStart(scene === 'delivery' ? 'open' : 'open')
  nextFile = MODEL
  await clickLoc(btn(X('landing.actions.openAnIfc')), { ms: 1100 })
  // Upload dialog: a file input with a drop zone; click it like a user would.
  await wait(1200)
  // Upload dialog: click the drop zone, the file chooser gets the model.
  const zone = page.getByRole('button', { name: X('common.upload.idle.dropAriaLabel') }).first()
  await clickLoc(zone, { ms: 900 }).catch((e) => log('zone', e.message.slice(0, 80)))
  await wait(1500)
  // Review step (if shown): press its primary "Open/Load" button.
  const primary = page.locator('button[autofocus]').last()
  if (await primary.isVisible().catch(() => false) && !(await page.evaluate(() => !!document.querySelector('canvas')))) {
    await clickLoc(primary, { ms: 700 }).catch(() => {})
  }
  const ok = await waitFor(() => !!document.querySelector('canvas') && /Duplex/i.test(document.body.innerText) && !/loading|parsing/i.test(document.querySelector('[role=progressbar]')?.textContent || ''), 240000)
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
    // The check that runs on opening redraws the toolbar and would close the menu.
    await waitSeen(page.locator('[title^="Health Score:"]').filter({ visible: true }).first(), 90000)
    cue('requirements')
    // In Thai the validate button has the same words: take the one that opens a menu.
    await clickLoc(page.locator('button[aria-haspopup]').filter({ hasText: only('toolbar.menu.check') }).first())
    await wait(900)
    const item = page.getByRole('menuitem', { name: X('toolbar.menu.idsCheck') }).or(page.getByText(X('toolbar.menu.idsCheck'))).first()
    const drop = page.locator('label:has(input[accept*=".ids"])').first()
    await clickLoc(item)
    await wait(1400)
    // A busy viewer can swallow the press: try again rather than fail the take.
    for (let i = 0; i < 3 && !(await drop.isVisible().catch(() => false)); i++) { if (await item.isVisible().catch(() => false)) await item.click().catch(() => {}); await wait(2000) }
    nextFile = IDS
    await clickLoc(drop, { ms: 900 })
    await waitFor(() => /project-requirements\.ids/.test(document.body.innerText), 20000)
    await wait(2200)
    await mark([drop], [page.locator('label:has(input[accept*=".ids"]) ~ span')])
    await shot('step-1')
    // 2 · run the check
    cue('run')
    await clickLoc(page.getByRole('button', { name: X('ids.run.run') }).or(page.getByRole('button', { name: only('ids.actions.runShort') })).first())
    await waitFor((t) => new RegExp(t, 'i').test(document.body.innerText), 90000, X('ids.loader.viewResults').source)
    await wait(3200)
    const ring = page.locator('[role=dialog]').getByText('/ 100')
    await mark([ring, 'centre'], [page.locator('[role=dialog]').getByText(/^1\s*\S+/), 'centre'])
    callouts.at(-1)[0][1] = +(callouts.at(-1)[0][1] + 4.2).toFixed(1); callouts.at(-1)[1][1] = +(callouts.at(-1)[1][1] + 4.2).toFixed(1)
    await shot('step-2')
    await clickLoc(btn(X('ids.loader.viewResults')))
    await wait(2500)
    // 3 · failing requirements → highlight + per-element detail
    cue('failures')
    const offer = page.getByRole('button', { name: only('validation.painCard.dismiss') }).first()
    if (await offer.isVisible().catch(() => false)) { await clickLoc(offer, { ms: 600 }); await wait(700) }
    await clickLoc(btn(only('ids.actions.highlight')))
    await wait(3000)
    const failRow = page.locator('button:has(span:text("✗"))').first()
    await clickLoc(failRow).catch((e) => log('failRow', e.message.slice(0, 80)))
    await wait(2500)
    cue('element')
    const elemRow = page.locator('button.pl-8').first()
    await clickLoc(elemRow).catch((e) => log('elemRow', e.message.slice(0, 80)))
    await wait(4500)
    await mark([failRow.locator('span').nth(1)], [elemRow.locator('span.font-mono').last()])
    await shot('step-3')
    await moveTo(W * 0.6, H * 0.3, 1200)
    await wait(2000)
    // 4 · export the result for the main contractor (report / BCF)
    cue('export')
    const idsExport = page.locator(`button:text-is("${T('ids.actions.rerunShort')}") ~ button:has-text("${T('ids.export.label')}"), button:text-is("${T('ids.actions.rerunShort')}") ~ * button:has-text("${T('ids.export.label')}")`).first()
    await clickLoc(idsExport)
    await wait(3500)
    const menu = idsExport.locator('xpath=following-sibling::div//button')
    await mark([menu.nth(2), 'left'], [menu.nth(3), 'left'])
    await shot('step-4')
    await moveTo(mx - 20, my + 50, 1200)
    await wait(4000)
    cueEnd()
  } else {
    // report: health score → issues → export certificate/report
    // The viewer checks a model by itself when it opens; a press during that run cancels it.
    const scored = page.locator('[title^="Health Score:"]').filter({ visible: true }).first()
    await waitSeen(scored, 90000)
    cue('validate')
    const validate = btn(new RegExp(`^\\s*${X('toolbar.validate').source}`, 'i'))
    await clickLoc(validate)
    await wait(1500)
    if (!(await waitSeen(scored, 30000))) await validate.click()
    const pill0 = page.locator('[title^="Health Score:"]').filter({ visible: true }).first()
    await waitSeen(pill0)
    await waitSeen(page.getByText('119', { exact: true }).filter({ visible: true }).first())
    await wait(2500)
    const size = page.getByText(/^2[.,]3\s*(MB|Mo)$/).first()
    await mark([btn(new RegExp(`^\\s*${X('toolbar.validate').source}`, 'i')), 'centre'], [size, 'centre'])
    callouts.at(-1)[0][1] = +(callouts.at(-1)[0][1] + 4.4).toFixed(1); callouts.at(-1)[1][1] = +(callouts.at(-1)[1][1] - 4.4).toFixed(1)
    await shot('step-1')
    cue('score')
    const pill = page.locator('[title^="Health Score:"]').filter({ visible: true }).first()
    if (await pill.isVisible().catch(() => false)) await moveTo(...(await (async () => { const b = await pill.boundingBox(); return [b.x + b.width / 2, b.y + b.height / 2] })()), 1000)
    await wait(3500)
    await mark([pill0, 'centre'], [page.getByText('119', { exact: true })])
    callouts.at(-1)[0][1] = +(callouts.at(-1)[0][1] + 4.4).toFixed(1)
    await shot('step-2')
    cue('issues')
    // expand an issue group, then an element in it
    // The rule with 4 issues (duplicate name), found by its count: the label is translated.
    const group = page.locator('button:has(span.tracking-wider):has(> span:text-is("4"))').first()
    await clickLoc(group).catch((e) => log('group', e.message.slice(0, 80)))
    await wait(3000)
    const fixAll = page.locator('[data-testid="batch-fix-bar"] button').first()
    await mark([group.locator('span.tracking-wider')], [fixAll, 'left'])
    await shot('step-3')
    await moveTo(W * 0.5, H * 0.4, 1200)
    await wait(3000)
    cue('export')
    await clickLoc(page.getByRole('button', { name: only('validation.actions.export') }).last())
    await wait(2500)
    cue('certificate')
    const cert = page.getByText(only('validation.export.fmtCertLabel')).first()
    await clickLoc(cert).catch(() => {})
    await wait(2500)
    const rep = page.getByText(only('validation.export.fmtReportLabel')).first()
    await clickLoc(rep).catch(() => {})
    await wait(3000)
    await mark([cert], [rep])
    await shot('step-4')
    await wait(3000)
    cueEnd()
  }
} catch (e) {
  log('FLOW ERROR', e.message.slice(0, 300)); flowFailed = true
  await page.screenshot({ path: `${OUT}/${scene}${SFX}-error.png` }).catch(() => {})
}

const videoPath = await page.video().path()
await ctx.close()
const raw = `${OUT}/${scene}${SFX}${LIGHT ? "-light" : ""}-raw.webm`
rmSync(raw, { force: true }); renameSync(videoPath, raw)
const RECORDED = 'scripts/seo/offer-landings/recorded.json'
/** Read again at write time: other languages may be recording too. */
function record(patch) {
  const rec = existsSync(RECORDED) ? JSON.parse(readFileSync(RECORDED, 'utf8')) : {}
  rec[scene] = { ...rec[scene], [LANG]: { ...rec[scene]?.[LANG], ...patch } }
  writeFileSync(RECORDED, JSON.stringify(rec) + '\n')
}
if (flowFailed) { await browser.close(); log('flow failed — raw kept, nothing encoded'); process.exit(1) }
if (LIGHT) { rmSync(raw, { force: true }); await browser.close(); record({ calloutsLight: callouts }); log('light stills done'); process.exit(0) }

// ── encode: trim the warm-up, cut the machine's waits, no audio ─────────────
const total = now()
log('encoding…')
const gaps = cuts.filter(([a]) => a > trim).map(([a, b]) => [a - trim, b - trim])
/** A moment of the take on the timeline of the published video. */
const at0 = (t) => { const x = t - trim; return Math.max(0, x - gaps.reduce((s, [a, b]) => s + Math.max(0, Math.min(x, b) - a), 0)) }
const final = `${PUB}/${scene}-demo${SFX}.webm`
const keep = gaps.length ? `select='not(${gaps.map(([a, b]) => `between(t,${a.toFixed(2)},${b.toFixed(2)})`).join('+')})',setpts=N/25/TB,` : ''
const enc = (crf) => execFileSync(FF, ['-y', '-ss', trim.toFixed(2), '-i', raw, '-an', '-vf', `fps=25,${keep}scale=${W}:${H}:flags=lanczos`,
  '-c:v', 'libvpx-vp9', '-crf', String(crf), '-b:v', '480k', '-row-mt', '1', '-threads', '4', '-cpu-used', '4', final], { stdio: 'pipe' })
enc(38)
if (statSync(final).size > 4 * 1024 * 1024) enc(46)
log('video', final, (statSync(final).size / 1048576).toFixed(2), 'MB', 'trim', trim.toFixed(1), 'total', total.toFixed(1), 'cut', gaps.reduce((s, [a, b]) => s + b - a, 0).toFixed(1))

const outCues = cues.map((c) => [Math.round(at0(c.start)), Math.round(at0(c.end ?? total))])
record({ duration: Math.round(at0(total)), cues: outCues, callouts })
log('cues', JSON.stringify(outCues))

// ── poster (+ webp via the browser's own encoder) ────────────────────────────
const posterStep = scene === 'delivery' ? 'step-3' : 'step-2'
copyFileSync(`${PUB}/${scene}-${posterStep}${SFX}.jpg`, `${PUB}/${scene}-poster${SFX}.jpg`)
const p2 = await browser.newPage()
await p2.setContent('<canvas id=c></canvas>')
const b64 = readFileSync(`${PUB}/${scene}-poster${SFX}.jpg`).toString('base64')
const webp = await p2.evaluate(async (src) => {
  const img = new Image(); img.src = src; await img.decode()
  const c = document.getElementById('c'); c.width = img.width; c.height = img.height
  c.getContext('2d').drawImage(img, 0, 0)
  return c.toDataURL('image/webp', 0.8).split(',')[1]
}, 'data:image/jpeg;base64,' + b64)
writeFileSync(`${PUB}/${scene}-poster${SFX}.webp`, Buffer.from(webp, 'base64'))
await browser.close()
log('done', resolve(final))
