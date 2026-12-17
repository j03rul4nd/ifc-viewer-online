// ─── Workspace captures, once per language ────────────────────────────────────
// The pictures of the paid workspace on /for-contractors/, /for-engineering/ and
// the home page: the real screens on their own sample data, shot in each of the
// ten languages so nobody meets a page in one language with a screen in another.
//
//   npx vite --port 5197
//   node scripts/seo/workspace-captures/capture.mjs [--base http://127.0.0.1:5197] [--only id,…] [--lang de,fr] [--out dir]
//
// Each screen is set up in English and then the app's own language switch is
// used, so the ten pictures show the same state. Writes <id>[-<lang>].jpg and
// <id>[-<lang>]-<width>.webp (English has no suffix, see src/lib/blog-image-lang.ts).
// Needs Chrome (CHROME_PATH) and ffmpeg.
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('base', 'http://127.0.0.1:5197').replace(/\/$/, '')
const ONLY = arg('only', '').split(',').filter(Boolean)
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(',')
const OUT = arg('out', '')
const CHROME = process.env.CHROME_PATH || '/usr/bin/google-chrome'
const SOL = 'public/images/solutions', HOME = 'public/images/home'
/** The left menu ends here; the pictures start where the screen does. */
const MENU = 302

const tab = (p, re) => p.locator('main, body').getByRole('tab', { name: re }).first().click()
const button = (p, re) => p.getByRole('button', { name: re }).first().click()
const dialogScroll = (p, text) => p.evaluate((t) => {
  const el = [...document.querySelectorAll('[role=dialog] *')].find((e) => e.children.length === 0 && e.textContent.trim() === t)
  el?.scrollIntoView({ block: 'center' })
}, text)

/** Open the review queue and step to the file that does not meet the rules, as a reviewer would. */
async function openReview(p) {
  await button(p, /^Start review$/)
  const d = p.getByRole('dialog')
  await d.waitFor()
  for (let i = 0; i < 10 && !/MDT-INS-ZZ-02/.test(await d.innerText()); i++) { await p.keyboard.press('j'); await p.waitForTimeout(300) }
  if (!/MDT-INS-ZZ-02/.test(await d.innerText())) throw new Error('the review never reached MDT-INS-ZZ-02')
}

/** The filters and the list of the inbox with a little air: 936 x 502 in every language. */
const inboxBox = (p) => p.evaluate(() => {
  const last = [...document.querySelectorAll('main *, body *')].filter((e) => e.children.length === 0 && /^MDT-PCI/.test(e.textContent.trim())).pop()
  let list = last
  while (list && !/MDT-FAC/.test(list.textContent)) list = list.parentElement
  // The screen is wider than the card: narrow the list so that all its rows fit in the card's shape.
  let card = list
  while (parseFloat(getComputedStyle(card).borderTopLeftRadius) < 4) card = card.parentElement
  card.style.width = '904px'
  const b = card.getBoundingClientRect()
  return { x: b.x - 16, y: b.bottom + 22 - 502, width: 936, height: 502 }
})

/** Scroll past the page head to the template studio. */
const studioTop = (p) => p.getByRole('tablist').first().evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 64))
/** On a phone the tabs are a select. */
const phoneTab = async (p, id) => { const s = p.locator('select').filter({ has: p.locator(`option[value="${id}"]`) }).first(); await s.selectOption(id) }
/** The folder check with its example folder, until the last file has a result. */
async function batch(p) {
  const t = p.getByRole('tab', { name: /^Folder/ })
  if (await t.count()) await t.first().click()
  else { const s = p.locator('select').filter({ has: p.locator('option', { hasText: /^Folder/ }) }).first(); await s.selectOption({ index: 1 }) }
  await button(p, /^Try the example folder$/)
  await p.getByText(/^12 of 12/).first().waitFor({ timeout: 60000 })
}

const JOBS = {
  'reception-site-overview-estimated-savings': { section: 'reception', h: 1000 },
  'reception-requirements-link-for-subcontractors': { section: 'rules', h: 1000, run: (p) => tab(p, /^Library/), top: 'share' },
  'reception-supplier-page-what-to-fix': { section: 'reception', h: 1000, run: async (p) => { await tab(p, /^Supplier view/); await p.getByText('Name fails', { exact: true }).first().click(); await p.waitForTimeout(400); await p.getByText('Drop your IFC here or choose a file').first().click(); await p.getByText('What to fix').first().waitFor() } },
  'reception-review-queue-before-after': { section: 'reception', h: 1000, run: openReview },
  // The home page's delivery card: the inbox alone, light, cut to the filters and the list.
  'ifc-delivery-control-review-queue': { section: 'reception', h: 1200, light: true, dir: HOME, run: (p) => tab(p, /^Inbox/), crop: inboxBox },
  'reception-return-reason-elements-3d': { section: 'reception', h: 1000, run: async (p) => {
    await openReview(p)
    await p.getByRole('dialog').getByText(/^(Show|See|View|Open) in 3D$/).first().click()
    await dialogScroll(p, 'Decision')
  } },
  'reception-site-management-report': { section: 'reception', h: 1000, run: (p) => button(p, /^Report for site management$/) },
  'client-project-page-progress': { section: 'mail', h: 900, run: (p) => tab(p, /^Client page/) },
  'client-updates-send-by-phase': { section: 'mail', h: 900, perLang: true, run: (p) => p.getByRole('tab').nth(1).click() },
  'team-dashboard-project-health': { section: 'issues', h: 900 },
  'team-issue-suggested-fix': { section: 'issues', h: 900, run: async (p) => { await button(p, /#212/); await p.getByRole('dialog').waitFor(); await p.evaluate(() => { const b = [...document.querySelectorAll('[role=dialog] *')].find((e) => e.scrollHeight > e.clientHeight + 40 && /auto|scroll/.test(getComputedStyle(e).overflowY)); if (b) b.scrollTop = 130 }) } },
  'team-publish-gate-history': { section: 'automations', h: 900, run: (p) => tab(p, /^Publication gate/) },
  'rules-geometry-relations-issue': { section: 'rules', h: 1000, perLang: true, run: async (p) => { await p.getByRole('tab').nth(1).click(); await p.waitForTimeout(800); await p.locator('div:has(> span:text-is("PTA-01")) button, li:has(:text-is("PTA-01")) button, div:has(> :text-is("PTA-01")) button').first().click() } },
  'rules-company-library-approval': { section: 'rules', h: 1000, run: (p) => tab(p, /^Library/) },

  // ── Figures of the blog (public/blog/images): <id>.jpg, <id>.webp and <id>-800.webp ──
  'rule-editor-live-preview': { blog: 1, section: 'rules', h: 1000, run: async (p) => { const b = p.getByRole('button', { name: /^Show$/ }); if (await b.count()) await b.first().click() } },
  'rule-geometry-relations-stage-s2': { blog: 1, section: 'rules', h: 1000, light: true, run: async (p) => { await tab(p, /^Geometry and relations/); await p.getByRole('radio', { name: 'S2', exact: true }).first().click() } },
  'rule-tests-pass-fail': { blog: 1, section: 'rules', h: 800, run: async (p) => { await tab(p, /^Tests/); await button(p, /^Run/) } },
  'rule-coverage-matrix': { blog: 1, section: 'rules', h: 760, light: true, run: (p) => tab(p, /^Coverage/) },
  'rule-geometry-relations-fix': { blog: 1, section: 'rules', h: 1000, light: true, perLang: true, run: async (p) => { await p.getByRole('tab').nth(1).click(); await p.waitForTimeout(800); await p.getByRole('radio', { name: 'S4', exact: true }).first().click(); await p.waitForTimeout(400); await p.locator('div:has(> span:text-is("PTA-01")) button, li:has(:text-is("PTA-01")) button, div:has(> :text-is("PTA-01")) button').first().click() } },
  'rule-library-approval': { blog: 1, section: 'rules', h: 1000, light: true, run: (p) => tab(p, /^Library/) },
  'rule-library-version-review': { blog: 1, section: 'rules', h: 1000, run: async (p) => { await tab(p, /^Library/); await p.waitForTimeout(500); await p.getByText(/^What changed from/).first().evaluate((e) => { e.style.scrollMarginTop = '90px'; e.scrollIntoView({ block: 'start' }) }) } },
  'rule-library-author-cannot-approve': { blog: 1, section: 'rules', h: 1000, perLang: true, run: async (p) => {
    await p.getByRole('tab').last().click(); await p.waitForTimeout(600)
    const who = p.locator('select').filter({ has: p.locator('option', { hasText: 'Jordi Puig' }) }).first()
    await who.selectOption({ label: 'Jordi Puig' }); await p.waitForTimeout(300)
    await who.locator('xpath=following::button[1]').click()
  } },
  'team-issues-list': { blog: 1, section: 'issues', h: 900, run: (p) => tab(p, /^All issues/) },
  'team-issue-saved-camera': { blog: 1, section: 'issues', h: 900, run: async (p) => { await button(p, /#212/); await p.getByRole('dialog').waitFor() } },
  'team-invite-client-free': { blog: 1, section: 'issues', h: 900, light: true, run: async (p) => { await button(p, /^Guests$/); await p.getByRole('dialog').waitFor() } },
  'automation-runs-results': { blog: 1, section: 'automations', h: 900, light: true },
  'automation-preview-last-week': { blog: 1, section: 'automations', h: 900, light: true, run: async (p) => { await button(p, /^Connect a source$/); await button(p, /^Continue$/); await p.getByRole('dialog').getByRole('radio').nth(2).click() } },
  'automation-connect-watched-folder': { blog: 1, section: 'automations', h: 900, light: true, run: async (p) => { await button(p, /^Connect a source$/); for (let i = 0; i < 3; i++) { await button(p, /^Continue$/); await p.waitForTimeout(400) } } },
  'automation-webhooks-phone': { blog: 1, section: 'automations', phone: true, h: 844, run: (p) => phoneTab(p, 'webhooks') },
  'client-update-clash-summary-template': { blog: 1, section: 'mail', h: 900, perLang: true, run: async (p) => { await p.getByRole('tab').nth(3).click(); await p.waitForTimeout(1200); await p.locator('[role=group] button[aria-pressed=false]').first().click(); await p.waitForTimeout(1200); await studioTop(p) } },
  'client-update-reply-thread': { blog: 1, section: 'mail', h: 900, run: (p) => tab(p, /^History/) },
  'client-update-own-domain': { blog: 1, section: 'mail', h: 900, run: async (p) => { await tab(p, /^Departments/); await p.waitForTimeout(600); await button(p, /^Check DNS$/); await p.getByText('DMARC', { exact: false }).last().evaluate((e) => e.scrollIntoView({ block: 'center' })) } },
  // The gallery and its editor write the e-mail in the language of the screen when they open.
  'mail-studio-gallery': { blog: 1, section: 'mail', h: 1000, light: true, perLang: true, run: async (p) => { await p.getByRole('tab').nth(3).click(); await p.waitForTimeout(2500); await studioTop(p) } },
  'mail-studio-editor': { blog: 1, section: 'mail', h: 1000, light: true, perLang: true, run: async (p) => { await p.getByRole('tab').nth(3).click(); await p.waitForTimeout(2500); await p.locator('button:has(iframe), li button:has(p.uppercase), button:has(p.uppercase)').first().click(); await p.waitForTimeout(1500); await studioTop(p) } },
  'client-project-page-phone': { blog: 1, section: 'mail', phone: true, light: true, h: 844, run: (p) => phoneTab(p, 'portal') },
  'batch-ifc-check-folder-results': { blog: 1, section: 'jobs', h: 900, run: (p) => batch(p) },
  'batch-ifc-check-start-with-these-3': { blog: 1, section: 'jobs', h: 900, run: async (p) => { await batch(p); const c = p.getByRole('checkbox').first(); if (await c.count()) await c.click() } },
  'batch-ifc-check-phone': { blog: 1, section: 'jobs', phone: true, light: true, h: 844, run: async (p) => { await batch(p); await p.evaluate(() => window.scrollBy(0, 380)) } },
  'reception-delivery-log-sha256-csv': { blog: 1, section: 'reception', h: 900, run: async (p) => { await tab(p, /^Register/); await p.waitForTimeout(600); await button(p, /^Check the chain$/) } },
}

const tmp = mkdtempSync(join(tmpdir(), 'ws-'))
const ff = (...a) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...a])
function writeBlog(png, name, phone) {
  const dir = OUT || 'public/blog/images'
  mkdirSync(dir, { recursive: true })
  const src = join(tmp, 'shot.png'); writeFileSync(src, png)
  const w = phone ? 780 : 1600
  ff('-i', src, '-vf', `scale=${w}:-2:flags=lanczos`, '-q:v', '3', join(dir, `${name}.jpg`))
  for (const [k, s] of phone ? [[w, '']] : [[w, ''], [800, '-800']]) ff('-i', src, '-vf', `scale=${k}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', join(dir, `${name}${s}.webp`))
}
function write(png, dir, name) {
  mkdirSync(dir, { recursive: true })
  const src = join(tmp, 'shot.png'); writeFileSync(src, png)
  ff('-i', src, '-vf', 'scale=1600:-2:flags=lanczos', '-q:v', '3', join(dir, `${name}.jpg`))
  for (const w of [800, 1600]) ff('-i', src, '-vf', `scale=${w}:-2:flags=lanczos`, '-c:v', 'libwebp', '-quality', '82', join(dir, `${name}-${w}.webp`))
}

let failed = 0
const browser = await chromium.launch({ executablePath: CHROME, headless: true, args: [process.platform === 'win32' ? '--use-angle=d3d11' : '--use-angle=gl', '--enable-gpu', '--ignore-gpu-blocklist'] })
for (const [id, j] of Object.entries(JOBS)) {
  if (ONLY.length && !ONLY.includes(id)) continue
  const ctx = await browser.newContext({ viewport: { width: j.phone ? 390 : 1440, height: j.h }, deviceScaleFactor: 2, colorScheme: j.light ? 'light' : 'dark', locale: 'en-GB' })
  await ctx.addInitScript((t) => { try { localStorage.setItem('ifc-theme', t); localStorage.setItem('lp-theme', t) } catch { /* private mode */ } }, j.light ? 'light' : 'dark')
  await ctx.addInitScript(() => { try { if (!localStorage.getItem('ifc-locale')) localStorage.setItem('ifc-locale', 'en'); localStorage.setItem('ifc.analytics.optout', '1'); sessionStorage.setItem('ifc:preview-pricing', '1') } catch { /* private mode */ } })
  const p = await ctx.newPage()
  const set = (l) => p.evaluate(async (l) => { await (await import('/src/i18n/config.ts')).default.changeLanguage(l) }, l)
  // Text that a screen writes once, when it is used (a suggested fix, a template
  // name), does not follow the switch: those screens (perLang) are set up again.
  async function setup(lang) {
    // Sample texts are written in the language the page opens in.
    if (j.perLang && p.url() !== 'about:blank') await p.evaluate((l) => localStorage.setItem('ifc-locale', l), lang)
    await p.goto(`${BASE}/workspace/${j.section}?preview=pricing`, { waitUntil: 'domcontentloaded', timeout: 180000 })
    await p.waitForSelector('h1', { timeout: 180000 })
    await p.waitForTimeout(1500)
    await set(lang); await p.waitForTimeout(1200)
    // See the screen as an account that has it: the preview menu's own plan selector.
    await p.evaluate(() => { document.querySelector('header details').open = true })
    await p.locator('header details select').first().selectOption('team')
    await p.evaluate(() => { document.querySelector('header details').open = false })
    const later = p.getByRole('button', { name: /^Not now$/ }); if (await later.count()) await later.first().click()
    await p.waitForTimeout(800)
    // Client updates have a plan of their own in the preview: the one that opens every tab.
    if (j.section === 'mail') { await p.locator('main select, body select').filter({ has: p.locator('option[value="enterprise"]') }).last().selectOption('reception'); await p.waitForTimeout(400) }
    if (j.run) { await j.run(p); await p.waitForTimeout(700) }
    if (j.top === 'share') await p.evaluate(() => { const h = [...document.querySelectorAll('h2,h3,h4,p')].find((e) => /subcontractors/i.test(e.textContent) && e.textContent.length < 60); h?.scrollIntoView({ block: 'center' }) })
    // The end of the "sample data" pill would stick out of the cropped menu.
    await p.addStyleTag({ content: 'header>span:first-of-type{visibility:hidden}*{caret-color:transparent!important}' })
  }
  try {
    if (!j.perLang) await setup('en')
    for (const lang of LANGS) {
      if (j.perLang) await setup(lang); else { await set(lang); await p.waitForTimeout(1300) }
      await p.mouse.move(j.phone ? 5 : 1435, 60)
      const png = await p.screenshot(j.phone ? {} : { clip: j.crop ? await j.crop(p) : { x: MENU, y: 0, width: 1440 - MENU, height: j.h } })
      const sfx = lang === 'en' ? '' : `-${lang}`
      if (j.blog) { writeBlog(png, id + sfx, j.phone); continue }
      write(png, OUT || j.dir || SOL, id + sfx)
    }
    console.log('ok  ', id)
  } catch (e) { failed++; console.log('FAIL', id, String(e).slice(0, 300)); await p.screenshot({ path: join(OUT || tmpdir(), `fail-${id}.png`) }).catch(() => {}) }
  await ctx.close()
}
await browser.close()
rmSync(tmp, { recursive: true, force: true })
if (failed) process.exitCode = 1
