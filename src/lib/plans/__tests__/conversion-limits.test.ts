// The limits of server conversion are written once (conversion-limits.ts). This
// fails when the servers, a page or a text states another number, or when a
// committed page sells Pro's conversion before Pro is on sale.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync, readdirSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { CONVERT_KEPT_DAYS, CONVERT_PER_DAY, CONVERT_UPLOADS_AT_ONCE, PRO_RESULTS_GB, PROJECT_RESULTS_GB, conversionLimitValues, FREE_CONVERT_MAX_MB as FREE, PRO_CONVERT_MAX_MB as PRO, PRO_CONVERT_PER_MONTH as MONTH, PROJECT_CONVERT_PER_MONTH as PROJECT, fillConversion, proConversionLive } from '../conversion-limits'
import { PRICING_LANGS, pricingPath } from '../../pricing/pricing-paths'
import { founderPath } from '../../founder/founder-list'

const ROOT = resolve(__dirname, '../../../..')
const read = (f: string): string => readFileSync(join(ROOT, f), 'utf8')
const page = (path: string): string => read(join('public', path, 'index.html'))
const PAGES = PRICING_LANGS.flatMap((l) => [pricingPath(l), `${pricingPath(l)}pro/`, founderPath(l)].map((p) => [l, p] as const))
// Three digits or more: the samples' own sizes (14.7 MB) are not limits.
const MB = /(?<![\d.,])(\d{3,})\s?(?:MB|Mo)(?![a-z])/g
const FREE_WORD = /free|gratis|kostenlos|gratuit|grátis|免费|無料|ฟรี/
const SOON = /coming|próximamente|demnächst|bientôt|em breve|in arrivo|aviat|即将推出|近日公開|เร็ว ๆ นี้/

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

describe('the servers have the same limits', () => {
  it('cf-jobs and the home runner', () => {
    const worker = read('cf-jobs/worker.js')
    expect(worker).toMatch(new RegExp(`ifc_in: ${PRO} \\* MB`))
    expect(worker).toMatch(new RegExp(`FREE_IFC_IN_MAX_BYTES = ${FREE} \\* MB`))
    expect(read('cf-jobs/wrangler.toml')).toMatch(new RegExp(`PRO_MONTHLY_JOBS\\s*=\\s*"${MONTH}"`))
    expect(read('cf-jobs/wrangler.toml')).toMatch(new RegExp(`PROJECT_MONTHLY_JOBS\\s*=\\s*"${PROJECT}"`))
    expect(read('hp-server/joel-ifc-worker/compose.yaml')).toContain(`MAX_IFC_BYTES=${PRO * 1024 * 1024}`)
  })
  it.each([
    ['PAYER_DAILY_JOB_CAP', CONVERT_PER_DAY], ['PAYER_OPEN_UPLOADS', CONVERT_UPLOADS_AT_ONCE], ['PRO_SHARE_DAYS', CONVERT_KEPT_DAYS],
    ['PAYER_STORAGE_BYTES', PRO_RESULTS_GB * 1024 ** 3], ['COMPANY_STORAGE_BYTES', PROJECT_RESULTS_GB * 1024 ** 3],
  ])('%s in cf-jobs/wrangler.toml', (name, value) => {
    expect(read('cf-jobs/wrangler.toml').match(new RegExp(`^${name}\\s*=\\s*"(\\d+)"`, 'm'))?.[1]).toBe(String(value))
  })
})

// The sentence with every limit: billing.json, shown on the plan pages and the buy page.
describe('every limit is said before paying', () => {
  it.each(PRICING_LANGS.flatMap((l) => (['pro', 'project'] as const).map((p) => [l, p] as const)))('%s %s', async (l, plan) => {
    const { conversionLimits } = await import('../../../../scripts/seo/buy-online')
    const { limits } = (JSON.parse(read(`src/locales/${l}/billing.json`)) as { buy: { limits: Record<string, string> } }).buy
    const values = conversionLimitValues(plan)
    // Numbers only through the constants, each of them once ("1 日" in Japanese is a word).
    expect(limits[plan].replace(/1 (?:日|か月)/g, '')).not.toMatch(/\d/)
    expect([...limits[plan].matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]).sort()).toEqual([...Object.keys(values), 'soon'].sort())
    const { list } = JSON.parse(read(`src/locales/${l}/honey-jobs.json`)) as { list: { title: string } }
    expect(limits[plan], 'the name of the page where results are deleted').toContain(list.title)
    const off = conversionLimits(l, plan, false)
    expect(off).toMatch(SOON)
    expect(conversionLimits(l, plan, true)).not.toMatch(SOON)
    expect(page(`${pricingPath(l)}${plan}/`), 'regenerate: npx tsx scripts/seo/generate-plan-pages.ts').toContain(`data-convert-limits>${off}</p>`)
  })
})

describe('pages and texts', () => {
  it.each(PRICING_LANGS)('%s: the pricing text gives Project the shared month of the server', async (l) => {
    const { COPY } = await import('../../../../scripts/seo/pricing/pricing-i18n')
    const s = COPY[l].rows.checks.project!
    expect(s).not.toContain('{')
    expect(s).toMatch(new RegExp(`(^|\\D)${PROJECT}(\\D|$)`))
    expect(s).toMatch(SOON)
  })
  it.each(PAGES)('%s %s: the Pro limit marked as coming, or the free one as free', (_l, path) => {
    const html = page(path)
    expect(html).not.toMatch(/\{conv|\{soon/)
    const found = [...html.matchAll(MB)]
    expect(found.length).toBeGreaterThan(0)
    for (const m of found) {
      const around = html.slice(m.index - 70, m.index + 40)
      if (Number(m[1]) === FREE) { expect(around, 'the free limit, not said to be free').toMatch(FREE_WORD); continue }
      expect(Number(m[1]), around).toBe(PRO)
      expect(html.slice(m.index, m.index + 110), 'not marked as coming').toMatch(SOON)
    }
  })
  it.each(PRICING_LANGS)('%s: the notices take every limit from the constants', (l) => {
    const j = JSON.parse(read(`src/locales/${l}/honey-jobs.json`)) as { large: Record<string, string>; convertResult: Record<string, string> }
    for (const [k, v] of Object.entries({ ...j.large, ...j.convertResult })) expect(v, k).not.toMatch(/\d{2,}/)
    for (const k of ['offer', 'offerSignedIn', 'overLimit', 'soon']) expect(j.large[k], k).toContain('{{free}}')
    for (const k of ['offerPro', 'buy', 'buyMore', 'soon']) expect(j.large[k], k).toContain('{{max}}')
    for (const k of ['buy', 'buyMore', 'soon']) expect(j.large[k], k).toContain('{{perMonth}}')
    for (const k of ['buy', 'buyMore']) expect(j.large[k], k).toContain('{{price}}')
    for (const k of ['monthlyCap', 'monthlyCapCompany']) expect(j.convertResult[k], k).toMatch(/\{\{limit\}\}.*\{\{date\}\}/)
    for (const k of ['tooBig', 'tooBigPrecheck']) expect(j.large[k], 'too big never sells Pro').not.toMatch(/Pro\b/)
  })
  it.each(PRICING_LANGS)('%s: the workspace texts carry the same numbers', (l) => {
    const j = JSON.parse(read(`src/locales/${l}/workspace.json`)) as Record<string, string>
    const key = `Server conversion up to ${PRO} MB, ${MONTH} a month`
    for (const k of [key, `${key} (coming)`]) {
      expect(j[k], k).toMatch(new RegExp(`${PRO}\\s(MB|Mo)`))
      expect(j[k], k).toMatch(new RegExp(`(^|\\D)${MONTH}(\\D|$)`))
    }
    expect(j[key]).not.toMatch(SOON)
    expect(j[`${key} (coming)`]).not.toBe(j[key])
    expect(Object.keys(j).filter((k) => /conversion/i.test(k) && /\d+ MB/.test(k) && !k.startsWith(key))).toEqual([])
  })
})

describe('the switch: nothing is promised before Pro is on sale', () => {
  it('reads the billing variable, on only with true or 1', () => {
    expect([{}, { VITE_BILLING_ENABLED: '' }, { VITE_BILLING_ENABLED: 'false' }].map(proConversionLive)).toEqual([false, false, false])
    expect([{ VITE_BILLING_ENABLED: 'true' }, { VITE_BILLING_ENABLED: '1' }].map(proConversionLive)).toEqual([true, true])
  })
  it('fills numbers and keeps or drops the mark', () => {
    expect(fillConversion('Up to {convMax} MB, {convMonth} a month{soon| (coming)}. {p}', false)).toBe(`Up to ${PRO} MB, ${MONTH} a month (coming). {p}`)
    expect(fillConversion('Up to {convMax} MB{soon| (coming)}.', true)).toBe(`Up to ${PRO} MB.`)
  })
  it.each([['', false], ['true', true]] as const)('VITE_BILLING_ENABLED=%s', async (v, on) => {
    vi.stubEnv('VITE_BILLING_ENABLED', v)
    vi.resetModules()
    const { featureById } = await import('../features')
    const { PLANS } = await import('../../pricing/catalog')
    const { FOUNDER_COPY, fillFounder } = await import('../../founder/founder-list')
    const { COPY } = await import('../../../../scripts/seo/pricing/pricing-i18n')
    const { DETAIL_COPY } = await import('../../../../scripts/seo/pricing/plan-detail-copy')
    expect(featureById('large_files')!.status).toBe(on ? 'live' : 'soon')
    const line = PLANS.find((p) => p.id === 'pro')!.features.find((f) => /conversion/i.test(f))!
    expect(line).toBe(`Server conversion up to ${PRO} MB, ${MONTH} a month${on ? '' : ' (coming)'}`)
    for (const l of PRICING_LANGS) {
      for (const s of [COPY[l].rows.checks.pro!, DETAIL_COPY[l].plans.pro.description, fillFounder(FOUNDER_COPY[l].points[2], l), fillFounder(FOUNDER_COPY[l].page.pro.items[2], l)]) {
        expect(s, l).toContain(String(PRO))
        expect(SOON.test(s), `${l}: ${s}`).toBe(!on)
      }
    }
  })
})

// No service checks files on our servers. Turning payments on does not create it.
describe('checking files on our servers is never offered as available', () => {
  const CLAIM = new RegExp([
    'checked on (?:EU|our) servers', '(?<!the )\\bserver checks?\\b',
    'revisad[oa]s? en (?:nuestros )?servidores', 'revisa(?:ts|des) en servidors', 'geprüft auf (?:EU|unseren)',
    'vérifiée?s? sur (?:des|nos) serveurs', 'controllat[ei] su(?:i nostri)? server', 'verificad[oa]s? em (?:nossos )?servidores',
    'サーバーでチェック', '服务器上检查', 'MB ตรวจสอบบนเซิร์ฟเวอร์',
  ].join('|'), 'gi')
  const offered = (s: string): string[] => [...s.matchAll(CLAIM)].map((m) => s.slice(Math.max(0, m.index - 30), m.index + 90)).filter((x) => !SOON.test(x))

  it('the test knows the sentence it looks for', () => {
    for (const s of [
      'Files up to 150 MB checked on EU servers', 'Server checks: up to 150 MB.', 'Archivos de hasta 150 MB revisados en servidores de la UE',
      'Fitxers de fins a 150 MB revisats en servidors de la UE', 'Dateien bis 150 MB, geprüft auf EU-Servern', "Fichiers jusqu'à 150 Mo vérifiés sur des serveurs dans l'UE",
      'File fino a 150 MB controllati su server UE', 'Arquivos de até 150 MB verificados em servidores na UE', '最大 150 MB のファイルを EU のサーバーでチェック',
      '最大 150 MB 的文件在欧盟服务器上检查', 'ไฟล์สูงสุด 150 MB ตรวจสอบบนเซิร์ฟเวอร์ใน EU',
    ]) expect(offered(s), s).toHaveLength(1)
    expect(offered('Files up to 150 MB checked on EU servers (coming)')).toEqual([])
  })
  it.each(PRICING_LANGS)('%s: app texts and pages', (l) => {
    for (const f of readdirSync(join(ROOT, 'src/locales', l)).filter((f) => f.endsWith('.json'))) expect(offered(read(`src/locales/${l}/${f}`)), f).toEqual([])
    for (const [lang, path] of PAGES) if (lang === l) expect(offered(page(path)), path).toEqual([])
  })
  it.each(['', 'true'])('plans and features, VITE_BILLING_ENABLED=%s', async (v) => {
    vi.stubEnv('VITE_BILLING_ENABLED', v)
    vi.resetModules()
    const { PLANS } = await import('../../pricing/catalog')
    const { PAID_FEATURE_DEFS } = await import('../features')
    for (const s of [...PLANS.flatMap((p) => p.features), ...PAID_FEATURE_DEFS.map((d) => `${d.title}. ${d.pitch}`)]) expect(offered(s), s).toEqual([])
    for (const f of ['plans/PlansSite.tsx', 'workspace/PlanComparison.tsx', 'dashboard/DashboardView.tsx']) expect(offered(read(`src/components/${f}`)), f).toEqual([])
  })
})
