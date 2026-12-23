// Looking around in the real viewer: the eye stays where it is and the view
// turns, by Ctrl + drag, by the eye button and by a finger; B looks behind; and
// a borrowed mouse style orbits with its own button.
//   VITE_FEATURE_GIS=true npx vite --port 5394 &  node scripts/e2e/look-around.mjs <outDir> [baseUrl] [model|phone|map]
// Needs the DEV build: it reads the camera through window.__measure.
import { chromium } from 'playwright-core'

const OUT = process.argv[2] ?? '.'
const BASE = process.argv[3] ?? 'http://localhost:5394'
const MODEL = `${BASE}/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc`
const browser = await chromium.launch({
  executablePath: process.env.CHROME ?? '/usr/bin/google-chrome', headless: true,
  args: ['--ignore-gpu-blocklist', '--enable-gpu', `--use-angle=${process.env.ANGLE ?? 'gl-egl'}`],
})
let failed = false
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const check = (name, ok, detail) => { failed ||= !ok; console.log(ok ? 'ok  ' : 'FAIL', name, detail ?? '') }
const wrap = (a) => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)))

async function open(tag, query, opts) {
  const ctx = await browser.newContext({ locale: 'es-ES', ...opts })
  const page = await ctx.newPage()
  page.on('pageerror', (e) => { failed = true; console.log(tag, 'PAGE ERROR', e.message) })
  await page.addInitScript(() => localStorage.setItem('ifc-geo-consent:v1', '1'))
  await page.goto(`${BASE}/?lang=es&model=${MODEL}&validate=0${query}`, { waitUntil: 'domcontentloaded', timeout: 150_000 })
  await page.waitForFunction(() => window.__measure?.camera && document.querySelector('[data-testid="look-around"]'), null, { timeout: 150_000 })
  if (query) await page.waitForFunction(() => window.__measure.travelGroundAt(0, 0) !== null, null, { timeout: 120_000, polling: 500 })
  await sleep(9000)
  // The offer of official LiDAR covers a phone's lower half.
  await page.getByRole('button', { name: 'No para este proyecto' }).first().click({ timeout: 3000 }).catch(() => {})
  const r = await page.evaluate(() => { const b = document.querySelector('canvas').getBoundingClientRect(); return [b.left, b.top, b.width, b.height] })
  page.setDefaultTimeout(8000)
  const at = (fx, fy) => [r[0] + r[2] * fx, r[1] + r[3] * fy]
  const pose = () => page.evaluate(() => {
    const cam = window.__measure.camera()
    const d = cam.getWorldDirection(cam.position.clone())
    return { p: cam.position.toArray(), az: Math.atan2(d.x, d.z), pitch: Math.asin(d.y) }
  })
  const drag = async (dx, dy, button = 'left') => {
    const [x, y] = at(0.4, 0.5)
    await page.mouse.move(x, y)
    await page.mouse.down({ button })
    for (let i = 1; i <= 10; i++) { await page.mouse.move(x + (dx * i) / 10, y + (dy * i) / 10); await sleep(16) }
    await sleep(120)
    await page.mouse.up({ button })
    await sleep(700)
  }
  const compare = async (name, act, { turns, moves }) => {
    const a = await pose()
    await act()
    const b = await pose()
    const moved = Math.hypot(...a.p.map((v, i) => v - b.p[i]))
    const turned = wrap(b.az - a.az)
    check(`${tag}: ${name}`, turns(turned) && moves(moved), `turned ${turned.toFixed(3)} rad, moved ${moved.toFixed(4)} m`)
    return { a, b }
  }
  return { page, at, pose, drag, compare }
}
const still = (m) => m < 0.001
const away = (m) => m > 1

async function desktop(tag, query) {
  const { page, drag, compare } = await open(tag, query, { viewport: { width: 1440, height: 900 } })
  const ctrl = async (dx, dy) => { await page.keyboard.down('Control'); await drag(dx, dy); await page.keyboard.up('Control') }
  await page.screenshot({ path: `${OUT}/${tag}-1-start.png` })
  const covered = await page.evaluate(() => [...document.querySelectorAll('[data-testid="look-around"], [data-testid="map-compass"] button')]
    .filter((b) => { const r = b.getBoundingClientRect(); return !b.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) }).length)
  check(`${tag}: nothing covers the buttons on the right edge`, covered === 0)
  await compare('Ctrl + drag turns the head', () => ctrl(200, 0), { turns: (t) => Math.abs(t - 0.64) < 0.02, moves: still })
  const up = await compare('and looks up', () => ctrl(0, -150), { turns: (t) => t < 0.01, moves: still })
  check(`${tag}: up is up`, Math.abs(up.b.pitch - up.a.pitch - 0.48) < 0.02, (up.b.pitch - up.a.pitch).toFixed(3))
  await ctrl(0, 150)
  await compare('B looks behind', async () => { await page.keyboard.press('b'); await sleep(1200) }, { turns: (t) => Math.abs(t - Math.PI) < 0.01, moves: still })
  await page.screenshot({ path: `${OUT}/${tag}-2-behind.png` })
  await page.keyboard.press('b'); await sleep(1200)
  await page.getByTestId('look-around').click()
  await compare('the mode needs no key', () => drag(200, 0), { turns: (t) => Math.abs(t - 0.64) < 0.02, moves: still })
  await page.screenshot({ path: `${OUT}/${tag}-3-mode.png` })
  await drag(-200, 0)
  await compare('W still moves in it', async () => { await page.keyboard.down('w'); await sleep(700); await page.keyboard.up('w'); await sleep(400) }, { turns: (t) => t < 0.01, moves: (m) => m > 0.5 })
  await page.keyboard.press('Escape')
  check(`${tag}: Escape leaves it`, await page.getByTestId('look-around').getAttribute('aria-pressed') === 'false')
  await page.evaluate(() => window.__measure.frame()); await sleep(1500)
  // On the map this press is on the ground, and takes hold of it.
  await compare(query ? 'a plain drag holds the map again' : 'a plain drag orbits again', () => drag(150, 0),
    { turns: (t) => (query ? t < 0.01 : t > 0.2), moves: away })
  await compare('numpad 6 steps around', async () => { await page.keyboard.press('Numpad6'); await sleep(1500) }, { turns: (t) => Math.abs(t - Math.PI / 12) < 0.02, moves: away })
  await compare('numpad 9 goes to the other side', async () => { await page.keyboard.press('Numpad9'); await sleep(2000) }, { turns: (t) => Math.abs(t - Math.PI) < 0.03, moves: away })
  await compare('Home keeps the angle', async () => { await page.keyboard.press('Home'); await sleep(1500) }, { turns: (t) => t < 0.01, moves: () => true })
  await page.screenshot({ path: `${OUT}/${tag}-4-home.png` })
  await page.locator('button[aria-haspopup="true"][aria-expanded="false"]').last().click()
  await page.getByTestId('nav-style').first().selectOption('blender')
  await page.screenshot({ path: `${OUT}/${tag}-5-popover.png` })
  await page.keyboard.press('Escape')
  await compare('as Blender: the middle button orbits', () => drag(150, 0, 'middle'), { turns: (t) => t > 0.2, moves: away })
  await page.keyboard.down('Shift')
  await compare('as Blender: Shift + middle pans', () => drag(150, 0, 'middle'), { turns: (t) => t < 0.01, moves: away })
  await page.keyboard.up('Shift')
  await page.keyboard.down('Control')
  await compare('as Blender: Ctrl + middle zooms', () => drag(0, 120, 'middle'), { turns: (t) => t < 0.01, moves: away })
  await page.keyboard.up('Control')
  await page.keyboard.press('?'); await sleep(600)
  const help = page.getByRole('dialog').filter({ hasText: 'Mirar alrededor sin moverte' })
  check(`${tag}: ? opens the help`, await help.count() === 1)
  await page.screenshot({ path: `${OUT}/${tag}-6-help.png` })
  await page.keyboard.press('?'); await sleep(600)
  check(`${tag}: and closes it`, await help.count() === 0)
  await page.context().close()
}

async function phone() {
  const { page, at, compare } = await open('phone', '', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true })
  await page.screenshot({ path: `${OUT}/phone-0.png` })
  console.log('phone: over the eye:', await page.evaluate(() => {
    const b = document.querySelector('[data-testid="look-around"]').getBoundingClientRect()
    return document.elementFromPoint(b.left + b.width / 2, b.top + b.height / 2)?.outerHTML.slice(0, 160)
  }))
  await page.getByTestId('look-around').tap()
  const cdp = await page.context().newCDPSession(page)
  const [x, y] = at(0.3, 0.3)
  const touch = (type, points) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: points })
  await compare('one finger looks around', async () => {
    await touch('touchStart', [{ x, y }])
    for (let i = 1; i <= 10; i++) { await touch('touchMove', [{ x: x + i * 10, y }]); await sleep(16) }
    await touch('touchEnd', [])
    await sleep(700)
  }, { turns: (t) => t > 0.25, moves: still })
  await page.screenshot({ path: `${OUT}/phone.png` })
  await page.context().close()
}

const run = async (name, f) => { try { await f() } catch (e) { failed = true; console.log('FAIL', name, String(e.message).slice(0, 300)) } }
try {
  const only = process.argv[4]
  await Promise.all([['model', () => desktop('model', '')], ['phone', phone]].filter(([n]) => !only || only === n).map(([n, f]) => run(n, f)))
  if (!only || only === 'map') await run('map', () => desktop('map', '&map=terrain,buildings'))
} finally { await browser.close() }
process.exit(failed ? 1 : 0)
