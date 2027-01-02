// ─── Captures that say what we do, one idea each ─────────────────────────────
// Real screens of today's workspace with its own sample building, close up and
// without menus, once per language (the sample is written in each of the ten).
//
//   the web with VITE_FEATURE_WORKSPACE, VITE_FEATURE_ROUND and VITE_FEATURE_PRICING=true, on --base
//   and VITE_FEATURE_SUPPLIER_UPLOAD=true with any VITE_API_URL, for what a supplier sees (its two answers are given here)
//   npx tsx scripts/seo/clear-captures/capture.mjs [--base http://localhost:3291] [--lang es,de] [--only id,…] [--size wide|phone] [--out public/screens/clear]
//
// Writes <id>[-<lang>].jpg and .webp, and <id>-m[-<lang>].webp as the same screen is on a phone: there the words of
// the wide one would be too small to read (English has no suffix). Needs Chrome (CHROME_PATH).
import { chromium } from 'playwright-core'
import { execFileSync } from 'node:child_process'
import ffmpeg from 'ffmpeg-static'
import { mkdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { createRequire } from 'node:module'
import { unzipSync } from 'fflate'
import { cleanCut } from './clean-cut.mjs'
import { wordIn } from '../../../src/lib/workspace/example/corner/words.ts'

const { tenderSeed } = createRequire(import.meta.url)('../core-landings/tender-seed.cjs')
const arg = (n, d) => { const i = process.argv.indexOf(`--${n}`); return i > 0 ? process.argv[i + 1] : d }
const BASE = arg('base', 'http://localhost:3291').replace(/\/$/, ''), OUT = arg('out', 'public/screens/clear')
const LANGS = arg('lang', 'en,es,de,fr,pt,it,ca,zh,ja,th').split(','), ONLY = arg('only', '').split(',').filter(Boolean)
const SIZES = { wide: [false], phone: [true] }[arg('size', '')] ?? [false, true]
const CHROME = process.env.CHROME_PATH || (process.platform === 'win32' ? 'C:/Program Files/Google/Chrome/Application/chrome.exe' : '/usr/bin/google-chrome')
const id = (n) => `[data-testid="${n}"]`
/** One of the things to decide, by its place in the list. */
const decide = (n) => async (p) => { await p.locator(`main ${id('to-decide')} button`).nth(n).click(); await p.locator(`${id('review-picture')} img`).first().waitFor({ timeout: 60000 }) }
const REVIEW = [id('review-item'), id('proof-clash'), id('proof-built'), id('review-actions'), id('review-picture')]
/** What to say to the client, as whoever sends it would write it. It is what the sample has: the roof is what is left. */
const SAID = {
  en: 'The structure is up to the second floor. Only the roof is left.', es: 'La estructura está hecha hasta la segunda planta. Solo falta la cubierta.',
  de: 'Der Rohbau steht bis zum zweiten Obergeschoss. Es fehlt nur noch das Dach.', fr: 'La structure est montée jusqu’au deuxième étage. Il ne reste que la toiture.',
  pt: 'A estrutura está feita até ao segundo piso. Só falta a cobertura.', it: 'La struttura è pronta fino al secondo piano. Manca solo il tetto.',
  ca: 'L’estructura està feta fins a la segona planta. Només falta la coberta.', zh: '主体结构已完成到二层，只剩屋顶。', ja: '構造は2階まで完成しました。残りは屋根だけです。', th: 'โครงสร้างเสร็จถึงชั้นสองแล้ว เหลือเพียงหลังคา',
}
/** What the firm asks of whoever sends it a model, as it would write it, and what that person calls their file. */
const ASKED = {
  en: ['North Studio', 'Corner building', 'The architecture, please. By Friday.', 'architecture.ifc', 'requirements.ids', 'Two fire doors do not say their rating. Add it and send it again.'], es: ['Estudio Norte', 'Edificio en esquina', 'La arquitectura, por favor. Antes del viernes.', 'arquitectura.ifc', 'requisitos.ids', 'Dos puertas cortafuego no dicen su resistencia. Añádela y envíalo otra vez.'],
  de: ['Studio Nord', 'Eckgebäude', 'Bitte die Architektur. Bis Freitag.', 'architektur.ifc', 'anforderungen.ids', 'Zwei Brandschutztüren nennen ihre Feuerwiderstandsklasse nicht. Bitte ergänzen und neu senden.'], fr: ['Studio Nord', 'Immeuble d’angle', 'L’architecture, s’il vous plaît. Avant vendredi.', 'architecture.ifc', 'exigences.ids', 'Deux portes coupe-feu n’indiquent pas leur résistance. Ajoutez-la et renvoyez le fichier.'],
  pt: ['Estúdio Norte', 'Edifício de esquina', 'A arquitetura, por favor. Até sexta-feira.', 'arquitetura.ifc', 'requisitos.ids', 'Duas portas corta-fogo não indicam a sua resistência. Acrescente-a e envie de novo.'], it: ['Studio Nord', 'Edificio d’angolo', 'L’architettura, per favore. Entro venerdì.', 'architettura.ifc', 'requisiti.ids', 'Due porte tagliafuoco non indicano la loro resistenza. Aggiungila e invia di nuovo.'],
  ca: ['Estudi Nord', 'Edifici de cantonada', 'L’arquitectura, si us plau. Abans de divendres.', 'arquitectura.ifc', 'requisits.ids', 'Dues portes tallafoc no diuen la seva resistència. Afegeix-la i torna-ho a enviar.'], zh: ['北方事务所', '街角建筑', '请发送建筑模型，周五之前。', '建筑.ifc', '业主要求.ids', '有两扇防火门没有注明耐火等级。请补充后重新发送。'],
  ja: ['ノース設計', '角地の建物', '意匠モデルをお願いします。金曜日までに。', '意匠.ifc', '要件.ids', '防火戸 2 か所に耐火性能の記入がありません。追記して、もう一度送ってください。'], th: ['สตูดิโอนอร์ท', 'อาคารหัวมุม', 'ขอโมเดลสถาปัตยกรรม ภายในวันศุกร์', 'architecture.ifc', 'requirements.ids', 'ประตูหนีไฟสองบานไม่ได้ระบุอัตราทนไฟ เพิ่มแล้วส่งมาใหม่'],
}
const LINK = 'prj_0123456789abcdef0123456789abcdef'
let zip; const inPack = (path, as) => { const b = Buffer.from((zip ??= unzipSync(readFileSync('src/lib/workspace/example/corner/corner.zip')))[path]); return as === 'string' ? b.toString('utf8') : b }
/** The sample's architecture with the number of the rooms that had none: what somebody sends once they have read what was missing. */
async function complete() {
  let n = 90000; const more = [], text = await inPack('files/f_mwrm2pbf00y8o/IVO-CB-ZZ-XX-M3-A-0001_v1.ifc', 'string')
  const filled = text.replace(/('Pset_SpaceCommon',\$,\(#\d+)\)\);/g, (_, head) => { more.push(`#${++n}=IFCPROPERTYSINGLEVALUE('Reference',$,IFCLABEL('R-${n - 90000}'),$);`); return `${head},#${n}));` })
  return Buffer.from(filled.replace(/ENDSEC;\s*END-ISO/, `${more.join('\n')}\n$&`), 'utf8')
}
/** The page that a supplier opens from the link. The check is the real one, on the sample's model and its client's requirements; only the two answers of the server are given here. */
async function supplier(p, lang, sent) {
  const [receiver, name, note, file, asks, why] = ASKED[lang], w = wordIn(lang), ids = JSON.parse(await inPack('rules/ids%3A5626%3A1k0x1p2.json', 'string')), json = (b) => ({ status: 200, contentType: 'application/json', headers: { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' }, body: JSON.stringify(b) })
  await p.route('**/reception/**', (r) => r.fulfill(json(r.request().url().endsWith('/ids') ? { name: w('asks'), xml: ids.xml.replace(/§([^§]+)§/g, (_, k) => w(k)) } : { receiver, max_file_mb: 200, project: { name, slug: 'a', min_score: 0, ids_name: asks, note } })))
  if (sent === 'answered') {
    const day = (n) => new Date(Date.now() - n * 864e5).toISOString(), one = { project: 'a', uploaded: true, by_person: true, specs: [], rules: [] }, project = { name, slug: 'a', min_score: 0, ids_name: asks }
    await p.route('**/reception/supplier', (r) => r.fulfill(json({ supplier: { name: '' }, receiver, max_file_mb: 200, projects: [project], deliveries: [
      { ...one, id: '2', file_name: file.replace('.ifc', '-v2.ifc'), file_hash: 'b'.repeat(64), score: 100, verdict: 'accepted', reason: null, received_at: day(1) }, { ...one, id: '1', file_name: file.replace('.ifc', '-v1.ifc'), file_hash: 'a'.repeat(64), score: 96, verdict: 'rejected', reason: why, specs: [w('ask.doors')], received_at: day(3) }] })))
    await p.addInitScript((k) => localStorage.setItem(k, JSON.stringify({ token: 'dlv_sample', name: 'x', contact: '' })), `ifc:deliver:${LINK.slice(-10)}`)
  }
  await p.goto(`${BASE}/deliver#t=${LINK}`, { waitUntil: 'domcontentloaded' }); await p.locator('main h1').waitFor({ timeout: 60000 })
  if (sent === 'answered') return void await p.locator('[data-testid=deliver-item]').first().waitFor()
  if (!sent) return
  await p.getByTestId('deliver-file').setInputFiles({ name: file, mimeType: 'application/octet-stream', buffer: sent === 'right' ? await complete() : await inPack('files/f_mxm3gs5t4lc0b/IVO-CB-ZZ-XX-M3-A-0001_v2.ifc', 'nodebuffer') })
  await p.locator('[data-testid=deliver-rows] [data-is=ready]').waitFor({ timeout: 60000 })
}
/** A register of what a contract asks, as a firm would keep it, in the free page for deliveries or in the jobs step by step. */
async function register(p, lang, path) {
  await p.addInitScript((g) => localStorage.setItem('ifc-tender-register', JSON.stringify(g)), tenderSeed(lang))
  await p.goto(`${BASE}${path}`, { waitUntil: 'domcontentloaded' })
}
const asks = (p) => p.locator(`${id('tender-register')} ul li button`), TENDER = [id('tender-totals'), id('tender-register') + ' > ul']
/** What to do on the sample project `at`, and what stays in the picture. The rest of the screen is left out.
 * `wide`: how wide the window is, the narrowest in which it still looks as it should: the words come out larger. */
const SHOTS = {
  // The building with its problems numbered, and the list that says them.
  problems: { path: (at) => at, fresh: true, wide: 1200, phone: [id('model-map')], show: [id('project-cover') + ' ' + id('model-map'), `${id('discipline')}:first-child`] },
  // The building alone, for where the words would be too small to read.
  building: { path: (at) => at, fresh: true, pad: 0, sizes: [false], show: [id('model-map')] },
  // One problem, said as a person would, with its picture.
  clash: { path: (at) => at, run: decide(1), show: REVIEW },
  // What is built already and has moved in the new version.
  moved: { path: (at) => at, run: decide(0), show: REVIEW },
  beam: { path: (at) => at, run: decide(2), show: REVIEW },
  stairs: { path: (at) => at, run: decide(3), show: REVIEW },
  // What does not meet what the client asks.
  asked: { path: (at) => at, run: decide(5), show: REVIEW },
  // What waits today, with what has changed in it.
  today: { path: () => '/workspace', show: [id('today-first')] },
  // Who does what, and for when; as a list with one open, in columns and in days.
  work: { path: () => '/workspace/work', wide: 1240, run: (p) => p.locator(`${id('work-list')} ul li`).nth(3).getByText(/./).first().click(), show: [id('work-list') + ' ul', id('work-sheet')], max: 470 },
  board: { path: () => '/workspace/work?view=board', wide: 1180, images: 5, phoneImages: 0, hide: [id('work-board') + ' > p'], show: [id('work-board')], max: 470 },
  dates: { path: () => '/workspace/work?view=calendar', wide: 1100, show: [id('work-calendar')], max: 352 },
  // The photos of the visit, each where it was taken.
  photos: { path: (at) => `${at}/site`, run: async (p) => { await p.locator(id('site-tile')).first().click(); await p.locator(`${id('site-beside')}:not([data-shown="0"])`).waitFor({ timeout: 80000 }) }, wide: 1180, rest: 4000, phoneMax: 760, show: [`${id('site-photo')} figure`] },
  // What is built, floor by floor, and what no longer matches the plans.
  built: { path: (at) => `${at}/site?view=built`, wide: 1240, rest: 4000, phone: [id('review-viewer')], show: [id('done-floor'), id('review-viewer')] },
  // The papers of the job, and what one of them says.
  papers: { path: (at) => `${at}?tab=documents`, run: (p) => p.getByText('AL-2041').first().waitFor(), phone: [id('papers-list')], show: [id('papers-rail'), id('papers-list')] },
  paper: { path: (at) => `${at}?tab=documents`, wide: 1180, run: async (p) => { await p.locator(`${id('papers-list')} button, ${id('papers-list')} a`).filter({ hasText: 'AL-2041' }).first().click(); await p.locator(id('pdf-view') + ' canvas').first().waitFor() }, pad: 0, phone: [id('pdf-view')], show: [id('pdf-view'), id('paper-side')], max: 400, phoneMax: 250 },
  // One search, in the model, the problems and the papers.
  search: { path: () => '/workspace', run: async (p, lang) => { await p.keyboard.press('Control+k'); await p.locator(id('ws-palette')).waitFor(); await p.keyboard.type(DOOR[lang], { delay: 30 }) }, show: [id('ws-palette')] },
  // What a supplier sees: the link opened, and the answer before it is sent.
  link: { own: (p, lang) => supplier(p, lang, false), wide: 760, show: ['main header', 'main section'] },
  reply: { own: (p, lang) => supplier(p, lang, true), wide: 560, show: [id('deliver-rows')] },
  // What the supplier reads afterwards: what came back, with its why, and what was accepted.
  answer: { own: (p, lang) => supplier(p, lang, 'answered'), wide: 760, show: ['[aria-labelledby=deliver-list]'], max: 620 },
  // What the contract asks, line by line, and whether the models meet it.
  register: { own: async (p, lang) => { await register(p, lang, `/delivery/?lang=${lang}`); await asks(p).nth(7).waitFor({ timeout: 60000 }) }, wide: 900, phoneWide: 560, show: TENDER },
  // A usual job, step by step, with what comes next; and the jobs there are.
  flow: { own: async (p, lang) => { await register(p, lang, '/workspace/workflows?site=1&round=1'); await p.locator('[aria-labelledby=wf-templates] button').nth(1).click({ timeout: 60000 }) }, wide: 900, show: ['[aria-labelledby=wf-active]'] },
  flows: { own: async (p, lang) => { await register(p, lang, '/workspace/workflows?site=1&round=1'); await p.locator('[aria-labelledby=wf-templates] button').nth(3).waitFor({ timeout: 60000 }) }, wide: 1000, tall: 2400, show: ['[aria-labelledby=wf-templates]'], max: 620, phoneMax: 560 },
  // The whole job on one line of days: the building as it should be that day, and under it the photos, the problems and the tasks.
  days: { path: (at) => `${at}/site?view=days`, wide: 1180, rest: 3000, run: async (p) => { await p.locator(`${id('build-3d')}[data-ready]`).waitFor({ timeout: 80000 }); await p.addStyleTag({ content: `${id('build-side')}{display:none!important}` }) }, phone: [id('build-3d')], phoneMax: 620, pad: 0, show: [id('build-3d'), `${id('build-page')} section > div:has(${id('build-bar')})`] },
  // Each photo on the plan, where it was taken and which way it looks.
  plan: { path: (at) => `${at}/site`, wide: 1240, rest: 5000, run: async (p) => { await p.locator(id('site-plan')).waitFor(); await p.addStyleTag({ content: `${id('site-plan')}{height:auto!important;min-height:0!important;max-height:none!important;flex:none!important;aspect-ratio:5/4;border:0!important}${id('site-plan')}>div{display:none!important}` }) }, hide: [id('site-plan') + ' button', id('site-plan') + ' button *'], phone: [id('site-plan')], show: [id('site-visit'), id('site-plan')], max: 640 },
  // What the client asks, rule by rule.
  rules: { path: () => '/workspace/rules', run: async (p) => { await p.locator('main ul li button').first().click(); await p.waitForTimeout(1500) }, wide: 820, show: ['main ul:has(> li + li + li + li)'] },
  // The same link with a file that has everything: it can be sent.
  passes: { own: (p, lang) => supplier(p, lang, 'right'), wide: 560, phone: [id('deliver-rows')], show: [id('deliver-rows'), 'main section form'] },
  // To whom it is given and for when, beside what it is about.
  assign: { path: (at) => at, run: async (p) => { await decide(6)(p); await p.locator(`${id('review-actions')} button`).first().click(); await p.waitForTimeout(900); await p.locator(`${id('review-actions')} input[type=date]`).fill(new Date(Date.now() + 6 * 864e5).toISOString().slice(0, 10)); await p.evaluate(() => { getSelection()?.removeAllRanges(); document.activeElement?.blur() }) }, phone: [id('review-actions')], show: REVIEW },
  // What has happened, with its day and who did it.
  lately: { path: (at) => `${at}?tab=activity`, wide: 1000, show: [id('real-activity')], max: 470 },
  // The page that the client reads, with what is said in it and two photos of the site.
  client: { path: (at) => `${at}?tab=minutes`, page: async (p, lang) => {
    const box = p.locator(id('client-page')), ask = box.locator('section')
    await ask.first().getByRole('button').first().click(); await box.locator('textarea').first().fill(SAID[lang]); await box.locator('textarea').first().blur()
    for (const n of [3, 2]) await ask.nth(1).locator('ul li').nth(n).locator('label, button, input').first().click()
    await p.waitForTimeout(1500); await still(p)
    return box.locator('iframe').getAttribute('srcdoc')
  } },
}
const DOOR = { en: 'door', es: 'puerta', de: 'tür', fr: 'porte', pt: 'porta', it: 'porta', ca: 'porta', zh: '门', ja: 'ドア', th: 'ประตู' }
/** Leaves only `show` on the screen, and says where it is. */
const alone = (p, show, max, hide = []) => p.evaluate(([show, max, hide]) => {
  const kept = show.flatMap((q) => [...document.querySelectorAll(q)]); if (!kept.length) throw new Error(`nothing to show: ${show}`)
  kept.forEach((e) => e.setAttribute('data-cap', ''))
  const css = document.createElement('style'); css.id = 'cap'; css.textContent = 'body *{visibility:hidden!important}[data-cap],[data-cap] *{visibility:visible!important}' + hide.map((q) => `[data-cap] ${q},${q}{visibility:hidden!important}`).join(''); document.head.append(css)
  const r = kept.map((e) => e.getBoundingClientRect()), x = Math.min(...r.map((b) => b.left)), y = Math.min(...r.map((b) => b.top)), h = Math.max(...r.map((b) => b.bottom)) - y
  return { x, y, width: Math.max(...r.map((b) => b.right)) - x, height: max ? Math.min(h, max) : h }
}, [show, max, hide])

/** The page as the client opens it, in a window of its own. */
async function sheet(c, html, phone) {
  if (!html) throw new Error('the page for the client is empty')
  const q = await c.newPage(); await q.setViewportSize(phone ? { width: 430, height: 560 } : { width: 860, height: 590 }); await q.setContent(html, { waitUntil: 'load' }); await still(q)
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

const open = () => chromium.launch({ executablePath: CHROME, headless: true, args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
mkdirSync(OUT, { recursive: true }); let failed = 0
for (const lang of LANGS) {
  const browser = await open()
  const c = await browser.newContext({ viewport: { width: Number(arg('width', 1280)), height: 900 }, deviceScaleFactor: 2, colorScheme: 'light', locale: lang, reducedMotion: 'reduce' })
  await c.addInitScript((l) => { localStorage.setItem('ifc-locale', l) }, lang)
  const p = await c.newPage(); p.setDefaultTimeout(20000)
  await p.goto(`${BASE}/workspace?site=1&round=1`, { waitUntil: 'domcontentloaded', timeout: 90000 })
  const offer = p.getByTestId('example-here'); await offer.waitFor({ timeout: 60000 }); await offer.getByRole('button').first().click()
  await p.waitForURL(/\/workspace\/projects\/p_/, { timeout: 60000 }).catch(() => undefined); await offer.waitFor({ state: 'detached', timeout: 60000 })
  const at = new URL(p.url()).pathname.match(/^\/workspace\/projects\/[^/]+/)?.[0]; if (!at) throw new Error(`${lang}: the sample did not open`)
  // Its papers are written last, while the page is open.
  await p.evaluate((u) => { history.pushState(null, '', u); dispatchEvent(new PopStateEvent('popstate')) }, `${at}?tab=documents`); await p.getByText('AL-2041').first().waitFor({ timeout: 60000 }); await p.close()
  for (const [name, s] of Object.entries(SHOTS)) for (const phone of s.sizes ?? SIZES) {
    if ((ONLY.length && !ONLY.includes(name)) || !SIZES.includes(phone)) continue
    // A page of its own for each, and a second try: a model that is left open weighs on the next one.
    for (let go = 1; go < 3; go++) { const q = await c.newPage(); q.setDefaultTimeout(20000); try {
      await q.setViewportSize(phone ? { width: s.phoneWide ?? 390, height: s.tall ?? 1400 } : { width: s.wide ?? 1080, height: s.tall ?? 900 })
      if (s.own) await s.own(q, lang)
      else {
        await q.goto(`${BASE}${s.path(at)}${s.path(at).includes('?') ? '&' : '?'}site=1&round=1`, { waitUntil: 'domcontentloaded', timeout: 60000 })
        await q.locator('main h1, main h2').first().waitFor({ timeout: 60000 }); await q.waitForTimeout(1200)
        if (s.fresh) await numbered(q)
        if (s.run) await s.run(q, lang)
      }
      // The small pictures of each thing are drawn one after another.
      const images = phone ? s.phoneImages ?? 0 : s.images ?? 0
      if (images) await q.waitForFunction(([w, n]) => [...document.querySelectorAll(w)].filter((i) => i.complete && i.naturalWidth).length >= n, [`${s.show[0]} img`, images], { timeout: 60000 })
      if (s.rest) { await q.waitForLoadState('networkidle').catch(() => undefined); await q.waitForTimeout(s.rest) }
      // What is still being drawn says so.
      await q.waitForFunction((l) => !l.some((x) => document.querySelector(`${x} .animate-spin, ${x}.animate-spin`)), s.show ?? [], { timeout: 60000 })
      await q.mouse.move(2, 2); await still(q)
      const pad = s.pad ?? (phone ? 16 : 28), max = phone ? s.phoneMax ?? 480 : s.max, file = join(OUT, `${name}${phone ? '-m' : ''}${lang === 'en' ? '' : `-${lang}`}`), b = s.page ? null : await alone(q, (phone && s.phone) || s.show, max, [...(s.hide ?? []), ...(phone ? [id('model-map') + ' button:not([data-testid=map-pin])'] : [])])
      const png = s.page ? await sheet(c, await s.page(q, lang), phone) : await q.screenshot({ clip: { x: Math.max(0, b.x - pad), y: Math.max(0, b.y - pad), width: b.width + pad * 2, height: b.height + pad * (max && b.height === max ? 1 : 2) } })
      if (b) await q.evaluate(() => { document.getElementById('cap').remove(); document.querySelectorAll('[data-cap]').forEach((e) => e.removeAttribute('data-cap')) })
      for (const [ext, k] of phone ? [['webp', ['-quality', '80']]] : [['jpg', ['-q:v', '3']], ['webp', ['-quality', '84']]]) execFileSync(ffmpeg, ['-y', '-loglevel', 'error', '-i', '-', '-vf', `scale=${phone ? 860 : 1600}:-2:flags=lanczos`, ...k, `${file}.${ext}`], { input: png })
      if (phone) cleanCut(`${file}.webp`)
      console.log(`${lang} ${name}${phone ? ' phone' : ''} ok`); go = 3
    } catch (e) { if (go === 2) { failed++; console.log(`${lang} ${name}${phone ? ' phone' : ''} FAIL ${e.message.split('\n')[0]}`) } } finally { await q.close().catch(() => undefined) } }
  }
  await browser.close()
}
process.exit(failed ? 1 : 0)
