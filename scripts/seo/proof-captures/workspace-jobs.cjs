// ─── The paid workspace, on real deliveries, in every language ───────────────
// Pictures of the articles about receiving models, automations and rules. They
// need the local backend (docs/PAID_LOCAL.md), seeded by seed-reception.mjs,
// and the web app started with VITE_API_URL, VITE_PAID_DEV_SESSION and
// VITE_FEATURE_SUPPLIER_UPLOAD=true.
//
//   RECEPTION_SEED=<seed.json> LOCAL_DB_CONTAINER=<postgres container> RUNNER_TOKEN=… \
//     node scripts/seo/proof-captures/capture.cjs --base http://127.0.0.1:5197 --only live-…
//
// The date field of a clash follows the browser, not the page: run the two
// live-clash-focus/-issue jobs once per language with LANGUAGE=<lang>.
//
// Take live-reception-register-chain and live-reception-delivery-detail first:
// live-supplier-upload-check delivers the seventh file. What a person typed (the reason of a returned delivery, the
// name of an automation) is written in the reader's language in the local
// database; scores, hashes, counts and dates are what the app computed.
const fs = require('fs')
const path = require('path')
const { execFileSync } = require('child_process')

const ROOT = path.resolve(__dirname, '../../..')
const sleep = (page, ms) => page.waitForTimeout(ms)
const seed = () => JSON.parse(fs.readFileSync(process.env.RECEPTION_SEED, 'utf8'))
const LAST = 'HVL-INSTAL-ZZ-02-M3-M-0004-S2-P04.ifc'

const TYPED = {
  en: ['Replaced by M-0003: the level 2 air handling unit was 40 cm off the structure.', 'Tell the site manager: delivery below'],
  es: ['Sustituida por M-0003: el climatizador de planta 2 estaba desplazado 40 cm respecto a la estructura.', 'Avisar a jefatura de obra: entrega por debajo de'],
  de: ['Ersetzt durch M-0003: Das Lüftungsgerät in Ebene 2 war um 40 cm gegenüber dem Tragwerk verschoben.', 'Bauleitung informieren: Lieferung unter'],
  fr: ['Remplacée par M-0003 : la centrale de traitement d’air du niveau 2 était décalée de 40 cm par rapport à la structure.', 'Prévenir la direction de chantier : livraison sous'],
  pt: ['Substituída por M-0003: a unidade de tratamento de ar do piso 2 estava deslocada 40 cm em relação à estrutura.', 'Avisar a direção de obra: entrega abaixo de'],
  it: ['Sostituita da M-0003: l’unità di trattamento aria del livello 2 era spostata di 40 cm rispetto alla struttura.', 'Avvisare la direzione lavori: consegna sotto'],
  ca: ['Substituïda per M-0003: el climatitzador de la planta 2 estava desplaçat 40 cm respecte a l’estructura.', 'Avisar la direcció d’obra: lliurament per sota de'],
  zh: ['已由 M-0003 替代：二层空调机组相对结构偏移 40 厘米。', '通知现场经理：交付评分低于'],
  ja: ['M-0003 に差し替え：2 階の空調機が構造体から 40 cm ずれていました。', '現場所長に通知：納品スコアが次の値未満'],
  th: ['แทนที่ด้วย M-0003: เครื่องปรับอากาศชั้น 2 เยื้องจากโครงสร้าง 40 ซม.', 'แจ้งผู้จัดการไซต์งาน: งานส่งมอบต่ำกว่า'],
}

const q = (s) => `'${s.replace(/'/g, "''")}'`
let typed = ''
function typeIn(lang) {
  if (typed === lang) return
  const s = seed(), [reason, rule] = TYPED[lang]
  const sql = [`update deliveries set reason=${q(reason)} where id=${q(s.id.M2)}`, ...[80, 95].map((n) => `update automations set name=${q(`${rule} ${n}`)} where id=${q(s.automations[n])}`)]
  execFileSync('docker', ['--context', 'default', 'exec', process.env.LOCAL_DB_CONTAINER, 'psql', '-q', '-U', 'ifc', '-d', 'ifc_real', ...sql.flatMap((x) => ['-c', x])])
  typed = lang
}

const drain = (base) => execFileSync(process.execPath, ['scripts/local-runner/dist/runner.mjs', '--drain'], { cwd: ROOT, env: { ...process.env, IFC_API_URL: process.env.PAID_LOCAL_API }, stdio: 'ignore' })

const BLOG = { out: 'public/blog/images', blog: true, theme: 'light', run: async () => {} }
/** One workspace screen: opened afresh in each language, then `act`. */
const screen = (at, act, { full = 1600, height, top, tall = 1300, ...more }) => ({
  ...BLOG, width: 1048, height: tall, url: '/workspace?preview=pricing&lang=en', full, webp: [800, full], ...more,
  each: async (page, { lang, base }) => {
    typeIn(lang)
    await page.goto(`${base}/workspace/${at}${at.includes('?') ? '&' : '?'}preview=pricing&lang=${lang}`, { waitUntil: 'load' })
    await page.locator('h1').first().waitFor({ timeout: 120000 }); await sleep(page, 5000)
    await act(page); await page.mouse.move(2, 2); await sleep(page, 900)
    return page
  },
  clip: async (page) => {
    const b = await page.evaluate((sel) => { const c = document.querySelector('h1').parentElement.parentElement.getBoundingClientRect(), t = document.querySelector(sel).getBoundingClientRect(); return { x: c.x, w: c.width, y: t.y + scrollY } }, top.at)
    return { x: Math.round(b.x - (full / 2 - b.w) / 2), y: Math.round(b.y - top.gap), width: full / 2, height }
  },
})
const mark = (page, locator, name) => locator.evaluate((e, n) => { e.dataset.cap = n }, name)
const all = async (page) => { const b = page.locator('[role=group] button[aria-pressed]').nth(1); await b.waitFor({ timeout: 180000 }); await b.click() }
const openIfc = async (page) => {
  await page.locator('input[type=file][accept=".ifc"]').first().setInputFiles(path.join(ROOT, 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-A-0002.ifc'))
  await page.waitForFunction(() => /1[.,\s\u202f]?470/.test(document.body.innerText), null, { timeout: 120000 }); await sleep(page, 1500)
}

/** The supplier's own page; the first picture really delivers the file, once. */
const supplier = (act, { height, ...more }) => ({
  ...BLOG, width: 660, height: 1100, url: '/workspace?preview=pricing&lang=en', full: 1320, webp: [800, 1320], ...more,
  clip: async () => ({ x: 0, y: 26, width: 660, height }),
  ...act,
})

/** The clash panel signed in to the workspace: the same run as the other clash pictures, plus "Create issue". */
const clashJobs = ({ ARTICLE, FEDERATION, federationRun }) => {
  const base = { ...ARTICLE, width: 1440, height: 900, url: FEDERATION, theme: 'light' }
  // The annex curtain wall against its floor slab, deepest first in the article: 339 mm.
  const pick = async (page) => { await page.locator('[data-testid="clash-list"] button', { hasText: '339' }).first().click(); await sleep(page, 5000) }
  const open = async (page) => {
    await federationRun(page)
    await page.locator('select:has(option[value="cost"])').selectOption('cost'); await sleep(page, 1200)
    await pick(page)
  }
  const keep = async (page) => { if (!(await page.locator('[data-testid="clash-detail"]').count())) await pick(page); return page }
  return {
    'live-clash-hotel-vela-groups': { ...base, run: async (page) => {
      await federationRun(page)
      await page.locator('select:has(option[value="element"])').selectOption('element'); await sleep(page, 1500)
    } },
    'live-clash-focus-create-issue': { ...base, run: open, each: keep },
    'live-clash-issue-detail': { ...base, full: 800, webp: [800], run: open, each: keep, clip: async (page) => {
      const b = await page.locator('[data-testid="clash-workspace"]').locator('xpath=..').boundingBox(); console.log('panel', JSON.stringify(b))
      return { x: Math.round(b.x), y: Math.round(b.y), width: Math.round(b.width), height: Math.round(b.height) }
    } },
  }
}

module.exports = (tools) => ({
  ...clashJobs(tools),
  'live-reception-register-chain': screen('reception/register', async (page) => {
    await page.locator('button:visible', { hasText: 'CSV' }).first().waitFor({ timeout: 180000 }); await sleep(page, 3000)
    // "Check the chain" is the plain button beside "Export CSV".
    await page.locator('button:visible', { hasText: 'CSV' }).first().locator('xpath=preceding-sibling::button[1]').click(); await sleep(page, 1500)
  }, { height: 750, top: { at: '[role=tablist]', gap: 10 } }),

  'live-supplier-upload-check': supplier({
    run: async (page) => {
      const s = seed()
      await page.goto(`${process.env.CAPTURE_BASE}/deliver?lang=en#t=${s.tokens.MEP}&p=${s.slug}`, { waitUntil: 'load' })
      const input = page.locator('input[type=file]').first(); await input.waitFor({ state: 'attached', timeout: 60000 }); await sleep(page, 2500)
      const ifc = fs.readFileSync(path.join(ROOT, 'public/models/hotel-vela/BCN-IVO-ZZ-XX-M3-M-0002.ifc'))
      await input.setInputFiles({ name: LAST, mimeType: 'application/octet-stream', buffer: Buffer.concat([ifc, Buffer.from('\n/* level 2 */\n')]) })
      await page.getByText('100', { exact: true }).first().waitFor({ timeout: 120000 }); await sleep(page, 800)
      await page.locator('button:enabled').filter({ hasText: /deliver|send/i }).first().click()
      await page.getByText('SHA-256').first().waitFor({ timeout: 60000 }); await sleep(page, 1500)
    },
  }, { height: 808 }),

  'live-supplier-upload-history': supplier({
    run: async () => {
      drain()
      const h = { 'Content-Type': 'application/json', Authorization: `Bearer dev:${process.env.PAID_LOCAL_USER ?? 'user_localowner'}:org_localdemo` }
      const { deliveries } = await (await fetch(`${process.env.PAID_LOCAL_API}/reception/deliveries`, { headers: h })).json()
      const d = deliveries.find((x) => x.file_name === LAST)
      console.log('seventh delivery:', d.score, d.verdict)
      const r = await fetch(`${process.env.PAID_LOCAL_API}/reception/deliveries/${d.id}/decision`, { method: 'POST', headers: h, body: JSON.stringify({ verdict: 'accepted' }) })
      if (!r.ok) console.log('decision', r.status)
    },
    each: async (page, { lang, base }) => {
      typeIn(lang)
      const s = seed()
      await page.goto('about:blank')
      await page.goto(`${base}/deliver?lang=${lang}#t=${s.tokens.MEP}&p=${s.slug}`, { waitUntil: 'load' })
      await page.getByText(LAST).first().waitFor({ timeout: 60000 }); await sleep(page, 1500)
      return page
    },
  }, { height: 640 }),

  'live-reception-inbox': screen('reception/inbox', all, { height: 720, top: { at: '[role=tablist]', gap: 10 } }),

  'live-reception-delivery-detail': { ...screen('reception/inbox', async (page) => {
    await all(page); await page.locator('button', { hasText: 'M3-M-0002.ifc' }).first().evaluate((e) => e.click())
    await page.locator('[role=dialog]').first().waitFor(); await sleep(page, 3000) // its lines of the register come last
  }, { full: 1360, height: 870, tall: 1000, top: { at: 'h1', gap: 0 } }), clip: async (page) => {
    const b = await page.locator('[role=dialog] > div').first().boundingBox()
    // The dialog on its backdrop, the same frame in every language.
    return { x: Math.round(b.x - (680 - b.width) / 2), y: Math.max(0, Math.round(b.y - (870 - b.height) / 2)), width: 680, height: 870 }
  } },

  'live-reception-demo-flow': screen('reception/inbox?demo=reception-flow', all, { height: 624, tall: 690, top: { at: 'h1', gap: 14 } }),

  'live-automation-queue-mail-runs': screen('automations/rules', async (page) => {
    await mark(page, page.locator('table:visible, button[role=switch]:visible').first(), 'list')
  }, { height: 450, top: { at: '[data-cap=list]', gap: 70 } }),

  'live-webhooks-endpoint': screen('integrations', async (page) => {
    await mark(page, page.locator(':text("hooks.constructora-mediterranea.example"):visible').first(), 'hook')
  }, { height: 428, tall: 2600, top: { at: '[data-cap=hook]', gap: 84 } }),

  'live-rule-tests-real-model': screen('rules/tests', async (page) => {
    await openIfc(page)
    const rows = page.locator('tbody tr'), add = page.locator('tbody').locator('xpath=following::button[2]')
    while (await rows.count() > 1) await rows.last().locator('button').click()
    for (const name of ['Plan Party Wall Level 24 North 4', 'Plan Bathroom Front Level 24 North 03', 'Plan Corridor Level 12 North 01']) {
      await add.click(); await sleep(page, 200)
      const row = rows.last(), pick = row.locator('select').first()
      const value = await pick.locator('option', { hasText: name }).first().getAttribute('value')
      await pick.selectOption(value); await row.locator('select').nth(1).selectOption('skip')
    }
    await page.locator('tbody').locator('xpath=following::button[1]').click(); await sleep(page, 600)
    await mark(page, page.locator('input[type=file][accept=".ifc"]').first().locator('xpath=..'), 'model')
  }, { height: 424, top: { at: '[data-cap=model]', gap: 12 } }),

  'live-rule-coverage-real-model': screen('rules/coverage', async (page) => {
    await openIfc(page)
    await mark(page, page.locator('input[type=file][accept=".ifc"]').first().locator('xpath=..'), 'model')
  }, { height: 396, top: { at: '[data-cap=model]', gap: 12 } }),
})
