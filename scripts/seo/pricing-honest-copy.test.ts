// D-437 (T-438/T-439): /pricing ×10 promises only what ships in January 2027.
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { PRICING_LANGS, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { PRICES } from '../../src/lib/pricing/plans'
import { COPY } from './pricing/pricing-i18n'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { STORY } from './pricing/pricing-story-copy'
import { DETAIL_COPY } from './pricing/plan-detail-copy'
import { WORKSPACE_COPY } from './pricing/workspace-features-copy'
import { SITEMAP_START as OFFERS_START, SITEMAP_END as OFFERS_END, updateSitemap } from './generate-offer-landings'
import { inclusions } from './generate-pricing-pages'
import { FOUNDER_COPY } from '../../src/lib/founder/founder-list'

const COMING: Record<PricingLang, string> = {
  en: 'coming', es: 'próximamente', de: 'demnächst', fr: 'bientôt', pt: 'em breve',
  it: 'in arrivo', ca: 'aviat', zh: '即将推出', ja: '近日公開', th: 'เร็ว ๆ นี้',
}
const SERVER: Record<PricingLang, RegExp> = {
  en: /server/i, es: /servidor/i, de: /server/i, fr: /serveur/i, pt: /servidor/i,
  it: /server/i, ca: /servidor/i, zh: /服务器/, ja: /サーバ/, th: /เซิร์ฟเวอร์/,
}
const YEARLY: Record<PricingLang, RegExp> = {
  en: /yearly/i, es: /anual/i, de: /jährlich/i, fr: /annuel/i, pt: /anual/i,
  it: /annual/i, ca: /anual/i, zh: /年付/, ja: /年払い/, th: /รายปี/,
}
const FIRST_YEAR: Record<PricingLang, RegExp> = {
  en: /first year/i, es: /primer año/i, de: /ersten Jahr/i, fr: /première année/i, pt: /primeiro ano/i,
  it: /primo anno/i, ca: /primer any/i, zh: /第一年/, ja: /初年度/, th: /ปีแรก/,
}

const strings = (o: unknown): string[] =>
  typeof o === 'string' ? [o] : Array.isArray(o) ? o.flatMap(strings) : o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []
const vars: Record<string, number> = {
  n: PRICES.founder.discountPct, t: PRICES.founder.customers, d: PRICES.founder.discountPct,
  f: PRICES.founder.customers, k: PRICES.report.keptMonths,
}
const fill = (s: string) => s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m))

describe('founder rule (D-437)', () => {
  it('is 30% off the first year, yearly only, 50 places, closing 2027-01-31', () => {
    expect(PRICES.founder).toMatchObject({ discountPct: 30, customers: 50, months: 12, yearlyOnly: true, closesOn: '2027-01-31' })
  })
})

describe.each(PRICING_LANGS)('pricing copy (%s)', (lang) => {
  const all = [COPY[lang], PAGE_COPY[lang], STORY[lang], DETAIL_COPY[lang]].flatMap(strings).map(fill)

  it('never offers 1 GB or 20 GB without the coming mark', () => {
    const bad = all.filter((s) => /(^|[^\d.,])(1|20)\s?(GB|Go)\b/.test(s) && !s.includes(COMING[lang]))
    expect(bad).toEqual([])
  })

  it('never sells heavy files, the upload link, roles or client pages without the coming mark', () => {
    const c = COPY[lang], d = DETAIL_COPY[lang].plans, w = WORKSPACE_COPY[lang].items, f = FOUNDER_COPY[lang].page
    const later = [
      c.pick.why.pro, c.rows.checks.pro!, c.rows.checks.project!, c.rows.link.project!, c.price.seats,
      d.pro.description, d.pro.features[3].body, d.project.features[0].body, d.project.features[2].body, d.project.features[3].body,
      d.project.compare[0].plan, d.project.compare[5].plan, w.roles[1], w.pages[1], w.certs[1],
      f.pro.items[2], f.project.items[0], f.project.items[2],
    ]
    expect(later.filter((s) => !s.includes(COMING[lang]))).toEqual([])
    const all150 = [...all, ...strings(f)].filter((s) => /150/.test(s) && !s.includes(COMING[lang]))
    expect(all150).toEqual([])
    expect([...all, ...strings(f), ...strings(w)].filter((s) => /500\s?(MB|Mo)/.test(s))).toEqual([])
  })

  it('the Project card starts with what works and keeps the mark on the requirements line', () => {
    const inc = inclusions(lang, 'project')
    expect(inc[0]).toBe(PAGE_COPY[lang].projClash)
    expect(inc).toContain(COPY[lang].rows.ids.label)
    expect(COPY[lang].rows.ids.label).toContain(COMING[lang])
  })

  it('says the one-off report runs without our servers and keeps no original IFC', () => {
    const report = [COPY[lang].pick.why.report, COPY[lang].more.report, ...PAGE_COPY[lang].reportInc, ...strings(DETAIL_COPY[lang].plans.report)]
    expect(report.filter((s) => SERVER[lang].test(s))).toEqual([])
  })

  it('states the founder offer: 30%, first year, yearly, 50 places', () => {
    const founder = [COPY[lang].price.founder, STORY[lang].faq[2].a, STORY[lang].closeNote, DETAIL_COPY[lang].plans.project.faq[3].a].map(fill)
    for (const s of founder) {
      expect(s).toContain('30')
      expect(s).toContain('50')
      expect(s).toMatch(YEARLY[lang])
      expect(s).toMatch(FIRST_YEAR[lang])
      expect(s).not.toMatch(/lifetime|de por vida|à vie|vitalício|a vita|per sempre|终身|永久|ตลอดชีพ|lebenslang/i)
    }
  })

})

describe('guided pilot (D-437)', () => {
  it('sells Project, Organization and API as a guided pilot with a call, not self-service', () => {
    const c = COPY.en
    for (const s of [c.pick.why.project, c.pick.why.organization, c.pick.why.api, c.more.api]) expect(s).toContain('Guided pilot, with a call')
    expect(c.cta.talk).toBe('Ask for a guided pilot')
  })
})

describe('what we decided about money is said the same way everywhere', () => {
  const EXCLUDED = /Prices exclude VAT|Precios sin IVA|zzgl\. MwSt|Prix HT|IVA esclusa|Preços sem IVA|Preus sense IVA|税抜です|价格不含|ราคาไม่รวม/
  const LIMIT = /15 (suppliers|proveedores|Lieferanten|fournisseurs|fornitori|fornecedores|proveïdors|家供应商|ซัพพลายเออร์)|協力会社15社/
  it.each(PRICING_LANGS)('%s: tax included, 30 days to ask for the money, 90 days after cancelling', (lang) => {
    const a = COPY[lang].faq.items.map((x) => x.a)
    expect(a.some((x) => x.includes('30'))).toBe(true)
    expect(a.some((x) => x.includes('90'))).toBe(true)
  })
  it('no page says the opposite', () => {
    const dir = join(__dirname), bad: string[] = []
    for (const d of ['offer-landings', 'solution-landings']) for (const f of readdirSync(join(dir, d))) {
      const s = readFileSync(join(dir, d, f), 'utf8')
      if (EXCLUDED.test(s) || LIMIT.test(s)) bad.push(`${d}/${f}`)
    }
    expect(bad).toEqual([])
  })
})

it('the site map names each page once, and a block left twice by a join is not regenerated in silence', () => {
  const block = (inside: string) => `${OFFERS_START}\n${inside}${OFFERS_END}\n`
  const xml = `<urlset>\n  <!-- other:start -->\n  <!-- other:end -->\n${block('<url><loc>old</loc></url>\n')}</urlset>\n`
  const once = updateSitemap(xml), urls = once.match(/<loc>[^<]+/g) ?? []
  expect(new Set(urls).size).toBe(urls.length)
  expect(once).not.toContain('old')
  expect(updateSitemap(once)).toBe(once)
  expect(() => updateSitemap(xml.replace('<urlset>\n', `<urlset>\n${block('')}`))).toThrow('two blocks')
})
