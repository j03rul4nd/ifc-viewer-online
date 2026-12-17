// Captures of the split layout, for the foldable article.
//
// The running viewer in headless Chrome with the larger bundled models. The two
// display segments are EMULATED by overriding window.viewport.segments before
// the app starts, the path the real API takes; the captions say so. No retouching.
//
// Usage:
//   node scripts/og/capture-foldable-shots.mjs [--url http://localhost:3297/] [--lang es] [name…]
//
// Output: scripts/og/foldable-raw/<name>[-<lang>].jpg (build-foldable-mockups.mjs frames them)

import { chromium } from 'playwright-core'
import { mkdirSync, readFileSync } from 'node:fs'

const argv = process.argv.slice(2)
const opt = (name, d) => { const i = argv.indexOf(`--${name}`); return i >= 0 ? argv[i + 1] : d }
const BASE = opt('url', 'http://localhost:3297/')
const LANG = opt('lang', 'en')
const ONLY = argv.filter((a, i) => !a.startsWith('--') && !argv[i - 1]?.startsWith('--'))
// What the panels say while a model is still on its way, in the page's language.
const find = (o, k) => o[k] ?? Object.values(o).filter((v) => v && typeof v === 'object').map((v) => find(v, k)).find(Boolean)
const LOADING = [['tree.json', 'noModelDesc'], ['loading.json', 'elapsed']].map(([f, k]) => find(JSON.parse(readFileSync(`src/locales/${LANG}/${f}`, 'utf8')), k)).filter((t) => typeof t === 'string')
const PROPS = JSON.parse(readFileSync(`src/locales/${LANG}/sidebar.json`, 'utf8')).properties?.loading ?? find(JSON.parse(readFileSync(`src/locales/${LANG}/sidebar.json`, 'utf8')), 'loading')
const NOTHING = find(JSON.parse(readFileSync(`src/locales/${LANG}/sidebar.json`, 'utf8')), 'nothingSelected')
const COLLAPSE = JSON.parse(readFileSync(`src/locales/${LANG}/validation.json`, 'utf8')).actions.collapsePanel
const EXE = process.env.CHROME_EXE || (process.platform === 'win32' ? 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe' : '/usr/bin/google-chrome')
const OUT = 'scripts/og/foldable-raw'
mkdirSync(OUT, { recursive: true })
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const BOOK = { width: 1114, height: 720, segments: [[0, 0, 540, 720], [574, 0, 540, 720]], tap: [270, 380] }
const VELA = 'models/hotel-vela/BCN-IVO-ZZ-XX-M3-'

const SHOTS = [
  { ...BOOK, name: 'foldable-ifc-viewer-book-posture', models: [`${VELA}A-0002.ifc`] },
  { ...BOOK, name: 'foldable-ifc-viewer-federated-models', models: [`${VELA}A-0002.ifc`, `${VELA}S-0002.ifc`, `${VELA}M-0002.ifc`] },
  { ...BOOK, name: 'foldable-ifc-viewer-validation-second-screen', models: ['models/swfc/SHA-IVO-SWFC-A-0001.ifc'], keepDrawer: true },
  { name: 'foldable-ifc-viewer-tabletop-posture', width: 720, height: 900, segments: [[0, 0, 720, 440], [0, 460, 720, 440]], tap: [360, 230], models: ['models/oriental-pearl/SHA-IVO-ORIENTAL-PEARL-A-0001.ifc'] },
  { name: 'foldable-ifc-viewer-flip-format', width: 360, height: 840, segments: [[0, 0, 360, 400], [0, 440, 360, 400]], tap: [180, 210], models: ['models/helsinki/helsinki-central-station.ifc'] },
]

const browser = await chromium.launch({
  executablePath: EXE,
  headless: false,
  args: ['--headless=new', '--enable-unsafe-webgpu', '--ignore-gpu-blocklist', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'],
})
try {
  for (const shot of SHOTS) {
    if (ONLY.length && !ONLY.includes(shot.name)) continue
    const page = await browser.newPage({ viewport: { width: shot.width, height: shot.height }, deviceScaleFactor: 2, hasTouch: true, locale: LANG === 'en' ? 'en-GB' : LANG })
    await page.addInitScript((segments) => {
      window.viewport = { segments: segments.map(([x, y, width, height]) => ({ x, y, width, height, left: x, top: y, right: x + width, bottom: y + height })) }
    }, shot.segments)
    const origin = new URL(BASE).origin
    const query = shot.models.map((m) => `model=${encodeURIComponent(`${origin}/${m}`)}`).join('&')
    await page.goto(`${BASE}?${query}&lang=${LANG}`, { waitUntil: 'domcontentloaded', timeout: 180_000 })
    await page.waitForFunction(() => document.documentElement.hasAttribute('data-dual') && document.querySelector('canvas'), null, { timeout: 120_000 })
    const file = shot.models.at(-1).split('/').pop()
    await page.waitForFunction(([f, wait]) => document.body.innerText.includes(f) && !wait.some((t) => document.body.innerText.includes(t)), [file, LOADING], { timeout: 400_000 })
    await sleep(shot.models.length > 1 ? 50_000 : 20_000)
    if (!shot.keepDrawer) {
      await page.evaluate((label) => { document.querySelectorAll(`[aria-label="${label}"]`).forEach((b) => b.click()) }, COLLAPSE)
      await sleep(1_500)
    }
    if (shot.tap) {
      // On a busy machine the first tap can land before the model can be picked.
      for (let i = 0; i < 6; i++) {
        await page.mouse.click(shot.tap[0], shot.tap[1])
        await sleep(6_000)
        if (!(await page.evaluate((t) => document.body.innerText.includes(t), NOTHING))) break
      }
      const t0 = Date.now()
      await page.waitForFunction((t) => !document.body.innerText.includes(t), PROPS, { timeout: 120_000 }).catch(() => console.warn(`${shot.name}: properties still loading`))
      console.log(`  properties after ${((Date.now() - t0) / 1000).toFixed(1)} s`)
      await sleep(12_000)
    }
    await page.screenshot({ path: `${OUT}/${shot.name}${LANG === 'en' ? '' : `-${LANG}`}.jpg`, type: 'jpeg', quality: 88 })
    await page.close()
    console.log('[foldable-shots]', LANG, shot.name)
  }
} finally {
  await browser.close()
}
