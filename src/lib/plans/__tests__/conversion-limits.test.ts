// The limits of server conversion are written once (conversion-limits.ts). This
// fails when the servers, a page or a text states another number, or when a
// committed page sells Pro's conversion before Pro is on sale.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { FREE_CONVERT_MAX_MB as FREE, PRO_CONVERT_MAX_MB as PRO, PRO_CONVERT_PER_MONTH as MONTH, fillConversion, proConversionLive } from '../conversion-limits'
import { PRICING_LANGS, pricingPath } from '../../pricing/pricing-paths'
import { founderPath } from '../../founder/founder-list'

const ROOT = resolve(__dirname, '../../../..')
const read = (f: string): string => readFileSync(join(ROOT, f), 'utf8')
const page = (path: string): string => read(join('public', path, 'index.html'))
const PAGES = PRICING_LANGS.flatMap((l) => [pricingPath(l), `${pricingPath(l)}pro/`, founderPath(l)].map((p) => [l, p] as const))
// Three digits or more: the samples' own sizes (14.7 MB) are not limits.
const MB = /(?<![\d.,])(\d{3,})\s?(?:MB|Mo)(?![a-z])/g
const SOON = /coming|próximamente|demnächst|bientôt|em breve|in arrivo|aviat|即将推出|近日公開|เร็ว ๆ นี้/

afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })

describe('the servers have the same limits', () => {
  it('cf-jobs and the home runner', () => {
    const worker = read('cf-jobs/worker.js')
    expect(worker).toMatch(new RegExp(`ifc_in: ${PRO} \\* MB`))
    expect(worker).toMatch(new RegExp(`FREE_IFC_IN_MAX_BYTES = ${FREE} \\* MB`))
    expect(read('cf-jobs/wrangler.toml')).toMatch(new RegExp(`PRO_MONTHLY_JOBS\\s*=\\s*"${MONTH}"`))
    expect(read('hp-server/joel-ifc-worker/compose.yaml')).toContain(`MAX_IFC_BYTES=${PRO * 1024 * 1024}`)
  })
})

describe('pages and texts', () => {
  it.each(PAGES)('%s %s: only the Pro limit, and marked as coming', (_l, path) => {
    const html = page(path)
    expect(html).not.toMatch(/\{conv|\{soon/)
    const found = [...html.matchAll(MB)]
    expect(found.length).toBeGreaterThan(0)
    for (const m of found) {
      expect(Number(m[1]), html.slice(m.index - 40, m.index + 40)).toBe(PRO)
      expect(html.slice(m.index, m.index + 110), 'not marked as coming').toMatch(SOON)
    }
  })
  it.each(PRICING_LANGS)('%s: the notices take every limit from the constants', (l) => {
    const j = JSON.parse(read(`src/locales/${l}/honey-jobs.json`)) as { large: Record<string, string>; convertResult: Record<string, string> }
    for (const [k, v] of Object.entries({ ...j.large, ...j.convertResult })) expect(v, k).not.toMatch(/\d{2,}/)
    for (const k of ['offer', 'offerSignedIn', 'overLimit', 'soon']) expect(j.large[k], k).toContain('{{free}}')
    for (const k of ['offerPro', 'buy', 'soon']) expect(j.large[k], k).toContain('{{max}}')
    for (const k of ['buy', 'soon']) expect(j.large[k], k).toContain('{{perMonth}}')
    expect(j.large.buy).toContain('{{price}}')
    expect(j.convertResult.monthlyCap).toMatch(/\{\{limit\}\}.*\{\{date\}\}/)
    expect(j.large.tooBig, 'too big never sells Pro').not.toMatch(/Pro\b/)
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
