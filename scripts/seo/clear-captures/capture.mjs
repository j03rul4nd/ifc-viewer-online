// ─── Captures that say what we do, one idea each ─────────────────────────────
// Real screens of today's workspace with its own sample building, close up and
// without menus, once per language (the sample is written in each of the ten).
//
//   the web with VITE_FEATURE_WORKSPACE, VITE_FEATURE_ROUND and VITE_FEATURE_PRICING=true, on --base
//   node scripts/seo/clear-captures/capture.mjs [--base http://localhost:3291] [--lang es,de] [--only id,…] [--out public/screens/clear]
//
// Writes <id>[-<lang>].jpg and .webp (English has no suffix). Needs Chrome (CHROME_PATH).
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('base', 'http://localhost:3291').replace(/\/$/, ''), OUT = arg('out', 'public/screens/clear')
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(','), ONLY = arg('only', '').split(',').filter(Boolean)
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const go = (p, path) => p.evaluate((u) => { history.pushState(null, '', u); dispatchEvent(new PopStateEvent('popstate')) }, path)
const id = (n) => `[data-testid="${n}"]`
/** One of the things to decide, by its place in the list. */
const decide = (n) => async (p) => { await p.locator(`main ${id('to-decide')} button`).nth(n).click(); await p.locator(id('review-picture')).waitFor() }
const REVIEW = [id('review-item'), id('proof-clash'), id('proof-built'), id('review-actions'), id('review-picture')]
/** What to say to the client, as whoever sends it would write it. It is what the sample has: the roof is what is left. */
const SAID = {
  en: 'The structure is up to the second floor. Only the roof is left.', es: 'La estructura está hecha hasta la segunda planta. Solo falta la cubierta.',
  de: 'Der Rohbau steht bis zum zweiten Obergeschoss. Es fehlt nur noch das Dach.', fr: 'La structure est montée jusqu’au deuxième étage. Il ne reste que la toiture.',
  pt: 'A estrutura está feita até ao segundo piso. Só falta a cobertura.', it: 'La struttura è pronta fino al secondo piano. Manca solo il tetto.',
  ca: 'L’estructura està feta fins a la segona planta. Només falta la coberta.', zh: '主体结构已完成到二层，只剩屋顶。', ja: '構造は2階まで完成しました。残りは屋根だけです。', th: 'โครงสร้างเสร็จถึงชั้นสองแล้ว เหลือเพียงหลังคา',
}
/** What to do on the sample project `at`, and what stays in the picture. The rest of the screen is left out. */
const SHOTS = {
  // The building with its problems numbered, and the list that says them.
  problems: { path: (at) => at, fresh: true, show: [id('project-cover') + ' ' + id('model-map'), `${id('discipline')}:first-child`] },
  // The building alone, for where the words would be too small to read.
  building: { path: (at) => at, fresh: true, pad: 0, show: [id('model-map')] },
  // One problem, said as a person would, with its picture.
  clash: { path: (at) => at, run: decide(1), show: REVIEW },
  // What is built already and has moved in the new version.
  moved: { path: (at) => at, run: decide(0), show: REVIEW },
  // Who does what, and for when.
  work: { path: () => '/workspace/work', show: [id('work-list') + ' ul'] },
  // The page that the client reads, with what is said in it and two photos of the site.
  client: { path: (at) => `${at}?tab=minutes`, page: async (p, lang) => {
    const box = p.locator(id('client-page')), ask = box.locator('section')
    await ask.first().getByRole('button').first().click(); await box.locator('textarea').first().fill(SAID[lang]); await box.locator('textarea').first().blur()
    for (const n of [3, 2]) await ask.nth(1).locator('ul li').nth(n).locator('label, button, input').first().click()
    await p.waitForTimeout(1500); await still(p)
    return box.locator('iframe').getAttribute('srcdoc')
  } },
}
/** Leaves only `show` on the screen, and says where it is. */
const alone = (p, show, max) => p.evaluate(([show, max]) => {
  const kept = show.flatMap((q) => [...document.querySelectorAll(q)]); if (!kept.length) throw new Error(`nothing to show: ${show}`)
  kept.forEach((e) => e.setAttribute('data-cap', ''))
  const css = document.createElement('style'); css.id = 'cap'; css.textContent = 'body *{visibility:hidden!important}[data-cap],[data-cap] *{visibility:visible!important}'; document.head.append(css)
  const r = kept.map((e) => e.getBoundingClientRect()), x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top)), h = Math.max(...r.map((b) => b.bottom)) - y
  return { x, y, width: Math.max(...r.map((b) => b.right)) - x, height: max ? Math.min(h, max) : h }
}, [show, max])

/** The page as the client opens it, in a window of its own. */
async function sheet(c, html) {
  if (!html) throw new Error('the page for the client is empty')
  const q = await c.newPage(); await q.setViewportSize({ width: 900, height: 620 }); await q.setContent(html, { waitUntil: 'load' }); await still(q)
  const png = await q.screenshot(); await q.close(); return png
}

/** The numbers go on the building once it has been measured. Opening the page again would start that over. */
const numbered = (p) => p.locator(`${id('map-pins')} [data-pin]`).first().waitFor({ state: 'attached', timeout: 60000 })

/** Until two pictures in a row are the same: models, plans and pictures come when they come. */
async function still(p) {
  let was = null
  for (let i = 0; i < 24; i++) { await p.waitForTimeout(900); const now = await p.screenshot(); if (was && now.equals(was) && i > 2) return; was = now }
  console.warn('  never came to rest')
}

const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] }); mkdirSync(OUT, { recursive: true })
let failed = 0
for (const lang of LANGS) {
  const c = await browser.newContext({ viewport: { width: Number(arg('width', 1280)), height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', locale: lang, reducedMotion: 'reduce' })
  await c.addInitScript((l) => { localStorage.setItem('ifc-locale', l) }, lang)
  const p = await c.newPage(); p.setDefaultTimeout(20000)
  await p.goto(`${BASE}/workspace?site=1&round=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  const offer = p.getByTestId('example-here'); await offer.waitFor({ timeout: 60000 }); await offer.getByRole('button').first().click()
  await p.waitForURL(/\/workspace\/projects\/p_/, { timeout: 60000 }).catch(() => undefined); await offer.waitFor({ state: 'detached', timeout: 60000 })
  const at = new URL(p.url()).pathname.match(/^\/workspace\/projects\/[^/]+/)?.[0]; if (!at) throw new Error(`${lang}: the sample did not open`)
  for (const [name, s] of Object.entries(SHOTS)) {
    if (ONLY.length && !ONLY.includes(name)) continue
    try {
      await go(p, s.path(at)); await p.waitForTimeout(1200)
      // The numbers go on the building once it has been measured: the next time that the page opens.
      if (s.fresh) await numbered(p)
      if (s.run) await s.run(p, lang)
      await p.mouse.move(2, 2); await still(p)
      const pad = s.pad ?? 28, file = join(OUT, `${name}${lang === 'en' ? '' : `-${lang}`}`), b = s.page ? null : await alone(p, s.show, s.max)
      const png = s.page ? await sheet(c, await s.page(p, lang)) : await p.screenshot({ clip: { x: b.x - pad, y: b.y - pad, width: b.width + pad * 2, height: b.height + pad * (s.max && b.height === s.max ? 1 : 2) } })
      if (b) await p.evaluate(() => { document.getElementById('cap').remove(); document.querySelectorAll('[data-cap]').forEach((e) => e.removeAttribute('data-cap')) })
      for (const [ext, q] of [['jpg', ['-q:v', '3']], ['webp', ['-quality', '84']]]) execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', '-', '-vf', 'scale=1600:-2:flags=lanczos', ...q, `${file}.${ext}`], { input: png })
      console.log(`${lang} ${name} ok`)
    } catch (e) { failed++; console.log(`${lang} ${name} FAIL ${e.message.split('\n')[0]}`) }
  }
  await c.close()
}
await browser.close(); process.exit(failed ? 1 : 0)
