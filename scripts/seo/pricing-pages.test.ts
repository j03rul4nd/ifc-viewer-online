import { describe, expect, it, vi } from 'vitest'
import { existsSync, readdirSync, readFileSync } from 'fs'
import path from 'path'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { GROUPS, PLAN_FOR_ROLE, PRICES, ROLES, waitlistRoleFor } from './pricing/pricing-data'
import { COPY, IDS_FAQ, type PricingCopy } from './pricing/pricing-i18n'
import { DETAIL_COPY } from './pricing/plan-detail-copy'
import { CAPTURES, CSS, captureAlt, faqItems, inLang, NOTIFY_PLANS, PAGE_CSS, SCENE_SHOTS, SOLIBRI_FROM_YEARLY, TRIPWIRE_SOURCE, eur, eurCents, inclusions, renderPricingPage, stripComing } from './generate-pricing-pages'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { STORY } from './pricing/pricing-story-copy'
import { RULE_COUNT } from '../../src/types'
import { chromeLinks } from './landing-chrome'
import { JSDOM } from 'jsdom'
import { ENTERPRISE_FROM_EUR_YEAR, ONE_OFF_REPORT, ORGANIZATION_FROM_EUR, PLANS } from '../../src/lib/pricing/catalog'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))
// Regenerated after the closing day, the files are the ones without the offer.
const afterClosing = (make: () => string): string => { const now = Date.now(); vi.setSystemTime(new Date('2027-02-02T12:00:00Z')); try { return make() } finally { vi.setSystemTime(now) } }

const ROOT = path.resolve(__dirname, '..', '..')

describe('pricing data', () => {
  it('keeps the prices of D-370 (docs/business-growth/06 §3)', () => {
    expect(PRICES.report).toEqual({ single: 19, pack5: 69, keptMonths: 12 })
    expect(PRICES.pro).toEqual({ monthly: 29, perMonthYearly: 24, yearly: 288 })
    expect(PRICES.project).toEqual({ monthly: 149, perMonthYearly: 119, yearly: 1428, seats: 5 })
    expect(PRICES.organization.fromMonthly).toBe(490)
    expect(PRICES.api).toEqual({ monthly: 99, includedChecks: 1000, perCheck: 0.05 })
    expect(PRICES.enterprise.fromYearly).toBe(12000)
    expect(PRICES.founder).toEqual({ discountPct: 30, customers: 50, months: 12, yearlyOnly: true, closesOn: '2027-01-31' })
  })

  it('yearly is twelve times the yearly headline, and month to month costs more', () => {
    for (const p of [PRICES.pro, PRICES.project]) {
      expect(p.yearly).toBe(p.perMonthYearly * 12)
      expect(p.monthly).toBeGreaterThan(p.perMonthYearly)
    }
  })

  it('matches the app catalogue (one price list)', () => {
    const pro = PLANS.find((p) => p.id === 'pro')!
    const project = PLANS.find((p) => p.id === 'team')!
    expect([pro.monthlyEur, pro.yearlyEur]).toEqual([PRICES.pro.monthly, PRICES.pro.yearly])
    expect([project.name, project.monthlyEur, project.yearlyEur]).toEqual(['Project', PRICES.project.monthly, PRICES.project.yearly])
    expect(ONE_OFF_REPORT).toMatchObject({ priceEur: PRICES.report.single, pack5Eur: PRICES.report.pack5 })
    expect(ORGANIZATION_FROM_EUR).toBe(PRICES.organization.fromMonthly)
    expect(ENTERPRISE_FROM_EUR_YEAR).toBe(PRICES.enterprise.fromYearly)
  })

  it('the free plan gets nothing that needs a server', () => {
    for (const g of GROUPS) for (const r of g.rows) {
      if (r.id !== 'browser') expect(r.cells.free, r.id).toBe(false)
    }
  })

  it('every role leads to a plan, and the waitlist role follows the plan', () => {
    expect(PLAN_FOR_ROLE).toEqual({ open: 'free', once: 'report', solo: 'pro', receive: 'project', build: 'api' })
    expect(waitlistRoleFor('project')).toBe('receive')
    expect(waitlistRoleFor('organization')).toBe('receive')
    expect(waitlistRoleFor('enterprise')).toBe('receive')
    expect(waitlistRoleFor('api')).toBe('build')
    expect(waitlistRoleFor('report')).toBe('deliver')
  })
})

describe('pricing copy ×10', () => {
  // Every string path of the English copy must exist, non-empty, in every language.
  const paths = (o: unknown, pre = ''): string[] =>
    typeof o === 'string' ? [pre] : Array.isArray(o) ? o.flatMap((v, i) => paths(v, `${pre}[${i}]`))
      : Object.entries(o as object).flatMap(([k, v]) => paths(v, pre ? `${pre}.${k}` : k))
  const get = (o: unknown, p: string): unknown => p.split(/\.|\[|\]/).filter(Boolean).reduce<unknown>((a, k) => (a as Record<string, unknown>)?.[k], o)
  const enPaths = paths(COPY.en)

  it.each(PRICING_LANGS)('%s has every string', (lang) => {
    for (const p of enPaths) expect(get(COPY[lang], p), `${lang}: ${p}`).toSatisfy((v: unknown) => typeof v === 'string' && v.trim().length > 0)
    expect(paths(COPY[lang]).length).toBe(enPaths.length)
  })

  it.each(PRICING_LANGS)('%s keeps every placeholder of the English string', (lang) => {
    for (const p of enPaths) {
      const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
      expect(ph(get(COPY[lang], p) as string), `${lang}: ${p}`).toBe(ph(get(COPY.en, p) as string))
    }
  })

  it('each role and each answer is written for every language', () => {
    for (const lang of PRICING_LANGS) {
      const c: PricingCopy = COPY[lang]
      for (const r of ROLES) expect(c.pick.roles[r]).toBeTruthy()
    }
  })

  it('never asks how much someone would pay', () => {
    const all = JSON.stringify(COPY).toLowerCase()
    for (const bad of ['would you pay', 'pagarías', 'cuánto pagar', 'willing to pay']) expect(all).not.toContain(bad)
  })
})

describe('pricing page HTML', () => {
  it.each(PRICING_LANGS)('%s: canonical, the full hreflang set and its language', (lang) => {
    const html = renderPricingPage(lang)
    expect(html).toContain(`<html lang="${COPY[lang].htmlLang}">`)
    expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${pricingPath(lang)}" />`)
    for (const l of PRICING_LANGS) expect(html).toContain(`hreflang="${l}" href="https://www.ifcvieweronline.eu${pricingPath(l)}"`)
    expect(html).toContain('hreflang="x-default"')
    expect(html.match(/<h1[ >]/g)).toHaveLength(1)
  })

  it.each(PRICING_LANGS)('%s: prices on the page are the data, formatted for the language', (lang) => {
    const html = renderPricingPage(lang)
    for (const n of [19, 69, 29, 24, 288, 149, 119, 1428, 490, 99, 12000]) expect(html, `${lang} ${n}`).toContain(eur(lang, n).replace(/&/g, '&amp;'))
    expect(html).toContain(eurCents(lang, 0.05))
  })

  it.each(PRICING_LANGS)('%s: no retired plan or price is left (D-370)', (lang) => {
    const html = renderPricingPage(lang)
    for (const n of [39, 47, 59, 71, 290, 790, 179, 15000]) expect(html, `${lang} ${n}`).not.toContain(eur(lang, n).replace(/&/g, '&amp;'))
    for (const p of ['team', 'reception', 'developer']) expect(html).not.toContain(`data-plan="${p}"`)
  })

  it.each(PRICING_LANGS)('%s: every paid plan says early access, never that it can be bought', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const soonText = COPY[lang].price.soon
    // Report, Pro, Project cards + Organization, API, Enterprise.
    expect(doc.querySelectorAll('.badge.early')).toHaveLength(6)
    for (const b of doc.querySelectorAll('.badge.early')) expect(b.textContent).toBe(soonText)
    expect(doc.querySelector('#plan-free .badge.now')?.textContent).toBe(PAGE_COPY[lang].now)
    const text = doc.body.textContent!.toLowerCase()
    for (const bad of ['buy now', 'checkout', 'subscribe now', 'add to cart', 'comprar ahora', 'jetzt kaufen']) expect(text).not.toContain(bad)
    // The "now" column only lists what runs in the browser; the roadmap column holds the server features.
    const next = doc.querySelector('#now-next .next')!.textContent!
    for (const r of ['storage', 'checks', 'link', 'ids', 'history'] as const) expect(next).toContain(stripComing(COPY[lang].rows[r].label))
    expect(doc.querySelector('#now-next .now')!.textContent).toContain(COPY[lang].rows.browser.note!)
  })

  it.each(PRICING_LANGS)('%s: one large price per card, 3–5 inclusions, one real capture', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    expect(doc.querySelectorAll('article.card')).toHaveLength(4)
    for (const plan of ['free', 'report', 'pro', 'project'] as const) {
      const card = doc.getElementById(`plan-${plan}`)!
      const amts = [...card.querySelectorAll('.amt')].map((e) => e.textContent)
      const want = plan === 'free' ? [eur(lang, 0)] : plan === 'report' ? [eur(lang, 19)]
        : plan === 'pro' ? [eur(lang, 29), eur(lang, 24)] : [eur(lang, 149), eur(lang, 119)]
      expect(amts, plan).toEqual(want)
      const n = card.querySelectorAll('.inc li').length
      expect(n, plan).toBeGreaterThanOrEqual(3)
      expect(n, plan).toBeLessThanOrEqual(5)
      const img = card.querySelectorAll('figure.shot img')
      expect(img, plan).toHaveLength(1)
      expect(img[0].getAttribute('src')).toBe(inLang(CAPTURES[plan], lang).src)
      expect(card.querySelector('figcaption')!.textContent).toBe(captureAlt(lang, plan))
    }
  })

  it('every capture is a real file in public/, one per language', () => {
    for (const lang of PRICING_LANGS) for (const c of [...Object.values(CAPTURES), ...SCENE_SHOTS]) {
      if (!c) continue
      const { src } = inLang(c, lang)
      if (lang !== 'en') expect(src).toContain(`-${lang}.jpg`)
      for (const f of [src, src.replace(/\.jpg$/, '.webp')]) expect(existsSync(path.join(ROOT, 'public', f)), f).toBe(true)
    }
  })

  it.each(PRICING_LANGS)('%s: monthly/yearly switch is two radios, monthly by default', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const r = doc.querySelectorAll<HTMLInputElement>('input[name="bill"]')
    expect([...r].map((i) => i.value)).toEqual(['monthly', 'yearly'])
    expect(r[0].checked).toBe(true)
    expect(CSS + PAGE_CSS).toContain('.plans:has(#bill-y:checked) .pm{display:none}')
  })

  it.each(PRICING_LANGS)('%s: SEO — title and description length, JSON-LD offers follow D-370', (lang) => {
    const c = COPY[lang]
    expect(c.meta.title.length, 'title').toBeLessThanOrEqual(65)
    expect(c.meta.description.length, 'description').toBeLessThanOrEqual(160)
    const html = renderPricingPage(lang)
    const ld = JSON.parse(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(html)![1])
    const product = ld['@graph'].find((g: { '@type': string }) => g['@type'] === 'Product')
    // Search Console rejects a Product without an image.
    expect(product.image).toMatch(/^https:\/\/www\.ifcvieweronline\.eu\/.+\.(png|jpg|webp)$/)
    expect(product.description).toBeTruthy()
    const byName = Object.fromEntries(product.offers.map((o: { name: string; price: string; availability: string }) => [o.name, o]))
    expect(byName[c.names.free]).toMatchObject({ price: '0', priceCurrency: 'EUR', availability: 'https://schema.org/InStock' })
    const paid: [string, number][] = [[c.names.report, 19], [c.names.pro, 29], [c.names.project, 149], [c.names.organization, 490], [c.names.api, 99], [c.names.enterprise, 12000]]
    for (const [name, price] of paid) expect(byName[name], name).toMatchObject({ price: String(price), priceCurrency: 'EUR', availability: 'https://schema.org/PreOrder' })
    expect(product.offers).toHaveLength(7)
  })

  it.each(PRICING_LANGS)('%s: the home header (logo, landing nav, current page marked)', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const header = doc.querySelector('header.sn')!
    expect(header.querySelector('.sn-logo img.sn-mark')!.getAttribute('src')).toBe('/brand/mark-72.webp')
    expect(header.querySelector('.sn-logo')!.textContent).toBe('IFC Viewer')
    expect([...header.querySelectorAll('.sn-nav a')].map((a) => a.getAttribute('href'))).toEqual(chromeLinks(lang).nav.map((n) => n.href))
    expect(header.querySelector('.sn-nav [aria-current="page"]')!.getAttribute('href')).toBe(pricingPath(lang))
    expect(header.querySelector('[data-sn-theme]')).not.toBeNull()
    expect(header.querySelector('[data-sn-open]')!.getAttribute('data-cta')).toBe('header_open')
  })

  it('works without JavaScript: every plan and the one email form are in the HTML', () => {
    const html = renderPricingPage('en')
    for (const p of ['free', 'report', 'pro', 'project', 'organization', 'api', 'enterprise']) expect(html).toContain(`id="plan-${p}"`)
    expect(html.match(/<form/g)).toHaveLength(2) // plan form + certified-pack reserve (T-435)
    // Project is sold with a call: no way from its card to the form.
    expect(html).not.toContain('href="?plan=project#notify"')
    for (const p of NOTIFY_PLANS.filter((x) => x !== 'project')) expect(html).toContain(`href="?plan=${p}#notify"`)
  })

  it('the FAQ is styled (no default triangle)', () => {
    expect(PAGE_CSS).toContain('.faq summary::-webkit-details-marker{display:none}')
    expect(PAGE_CSS).toContain('list-style:none')
  })
})

describe('pricing page copy (cards) ×10', () => {
  const paths = (o: unknown, pre = ''): string[] =>
    typeof o === 'string' ? [pre] : Array.isArray(o) ? o.flatMap((v, i) => paths(v, `${pre}[${i}]`))
      : Object.entries(o as object).flatMap(([k, v]) => paths(v, pre ? `${pre}.${k}` : k))
  const get = (o: unknown, p: string): unknown => p.split(/\.|\[|\]/).filter(Boolean).reduce<unknown>((a, k) => (a as Record<string, unknown>)?.[k], o)
  // The report's list has three lines in English and Spanish and four in the rest.
  const single = (p: string) => !p.startsWith('reportInc')
  const enPaths = paths(PAGE_COPY.en).filter(single)
  it.each(PRICING_LANGS)('%s has every string with the same placeholders', (lang) => {
    expect(paths(PAGE_COPY[lang]).filter(single)).toEqual(enPaths)
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    expect(ph(PAGE_COPY[lang].reportInc.join(' '))).toBe('{n}')
    for (const p of enPaths) {
      const v = get(PAGE_COPY[lang], p) as string
      expect(v.trim().length, `${lang}: ${p}`).toBeGreaterThan(0)
      expect(ph(v), `${lang}: ${p}`).toBe(ph(get(PAGE_COPY.en, p) as string))
    }
  })
})

describe('pricing styles', () => {
  it('page sheet: colours only in the token blocks, nothing under 13 px', () => {
    const outside = PAGE_CSS.replace(/:root\{[^}]*\}/, '').replace(/@media \(prefers-color-scheme: light\)\{:root:not\(\[data-theme="dark"\]\)\{[^}]*\}\}/, '').replace(/:root\[data-theme="light"\]\{[^}]*\}/, '')
    expect(outside.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? []).toEqual([])
    const sizes = [...PAGE_CSS.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
    expect(Math.min(...sizes)).toBeGreaterThanOrEqual(13)
  })

  it('colours live only in the theme token blocks', () => {
    const outside = CSS.replace(/:root\{[^}]*\}/, '').replace(/@media \(prefers-color-scheme: light\)\{:root:not\(\[data-theme="dark"\]\)\{[^}]*\}\}/, '').replace(/:root\[data-theme="light"\]\{[^}]*\}/, '')
    expect(outside.match(/#[0-9a-f]{3,8}\b|rgba?\(/gi) ?? []).toEqual([])
  })

  it('side by side, every part of a card has its own row, the terms of the purchase under the button', () => {
    const wide = /\.card\{display:grid;grid-row:span (\d+)[\s\S]*?\}\}/.exec(PAGE_CSS)!
    const rows = [...wide[0].matchAll(/\.card>\.?([\w-]+)\{grid-row:(\d+)/g)].map((m) => [m[1], Number(m[2])])
    expect(rows.map(([n]) => n)).toEqual(['badge', 'h3', 'purpose', 'price', 'bill-note', 'outcome', 'inc', 'btn', 'buy-terms', 'more-link', 'shot'])
    expect(rows.map(([, n]) => n)).toEqual(rows.map((_, i) => i + 1))
    expect(Number(wide[1])).toBe(rows.length)
  })

  it('no text below 13 px', () => {
    const sizes = [...CSS.matchAll(/font-size:(\d+(?:\.\d+)?)px/g)].map((m) => Number(m[1]))
    const tokens = [...CSS.matchAll(/--t-\w+:(\d+)px/g)].map((m) => Number(m[1]))
    expect(Math.min(...sizes, ...tokens)).toBeGreaterThanOrEqual(13)
  })

  // WCAG 2.2 AA: 4.5:1 for every text token on the canvas and the panel, both themes.
  const lum = (hex: string) => {
    const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]
  }
  const ratio = (a: string, b: string) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05) }
  const block = (re: RegExp) => Object.fromEntries([...(CSS.match(re)?.[0] ?? '').matchAll(/--([\w-]+):(#[0-9a-f]{6})/gi)].map((m) => [m[1], m[2]]))
  it.each([
    ['dark', /:root\{[^}]*\}/],
    ['light', /:root\[data-theme="light"\]\{[^}]*\}/],
  ])('%s theme text contrast', (_, re) => {
    const t = block(re)
    for (const bg of ['canvas', 'panel']) for (const fg of ['text', 'text-2', 'text-3', 'accent-text']) {
      expect(ratio(t[fg], t[bg]), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5)
    }
    expect(ratio(t['on-accent'], t.accent), 'button text').toBeGreaterThanOrEqual(4.5)
  })
})

describe('generated files', () => {
  it.each(PRICING_LANGS)('public%s is up to date with the generator', (lang) => {
    const file = path.join(ROOT, 'public', pricingPath(lang), 'index.html')
    expect(existsSync(file), 'run: npx tsx scripts/seo/generate-pricing-pages.ts').toBe(true)
    const disk = readFileSync(file, 'utf-8').replace(/\r\n/g, '\n')
    if (disk !== afterClosing(() => renderPricingPage(lang))) expect(disk).toBe(renderPricingPage(lang))
  })
})

describe('certified-pack tripwire and Solibri anchor (T-435)', () => {
  it.each(PRICING_LANGS)('%s: ladder free → €19 once → Pro, the anchor and the reserve form', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const l = PAGE_COPY[lang].ladder
    const sec = doc.querySelector('#cert-pack')!
    expect(sec.querySelectorAll('.ladder > li')).toHaveLength(3)
    expect(sec.querySelector('.pack .step-price')?.textContent).toContain(eur(lang, 19))
    expect(sec.querySelector('.pack')?.textContent).toContain(l.packBody)
    expect(sec.querySelector('.anchor')?.textContent).toBe(l.anchor.replace('{s}', eur(lang, SOLIBRI_FROM_YEARLY)))
    const form = sec.querySelector('form.tripwire') as HTMLFormElement
    expect(form.dataset.source).toBe('tripwire_cert_pack')
    expect(form.querySelector('input[type="email"]')).not.toBeNull()
  })

  it('says pay once, no subscription, on sale January 2027, and that we write when it opens: nothing is reserved', () => {
    const l = PAGE_COPY.en.ladder
    expect(l.packBody).toMatch(/Pay once/)
    expect(l.packBody).toMatch(/no subscription/)
    expect(l.packBody).toMatch(/January 2027/)
    expect(l.packBody).toMatch(/we write when it opens/)
    for (const lang of PRICING_LANGS) for (const k of ['packBody', 'reserveCta', 'reserved', 'noCharge'] as const) {
      expect(PAGE_COPY[lang].ladder[k], `${lang}.${k}`).not.toMatch(/reserv|réserv|prenot|予約|预订|จอง/i)
    }
    for (const lang of PRICING_LANGS) expect(PAGE_COPY[lang].ladder.packBody, lang).toMatch(/2027/)
  })

  it('never mentions AI and never promises a lifetime discount', () => {
    for (const lang of PRICING_LANGS) {
      const s = JSON.stringify(PAGE_COPY[lang].ladder)
      expect(s, lang).not.toMatch(/\bAI\b|\bIA\b|\bKI\b|artificial|lifetime|de por vida|人工智能/)
    }
  })

  it('the script reserves on the list with the tripwire source and tracks it, failing honestly', () => {
    const html = renderPricingPage('en')
    expect(TRIPWIRE_SOURCE).toBe('tripwire_cert_pack')
    expect(html).toContain("track('tripwire_reserved'")
    expect(html).toContain("track('email_captured',{source:twSrc")
    expect(html).toContain('twMsg.textContent=T.err')
  })
})

describe('pricing page as a story (T-436)', () => {
  const BLOCKS = ['hero', 'plans', 'scenes', 'compare', 'faq', 'close']

  it.each(PRICING_LANGS)('%s: the 6 blocks in order', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const order = [...doc.querySelectorAll('main > [data-block]')].map((e) => (e as HTMLElement).dataset.block)
    expect(order).toEqual(BLOCKS)
    expect(doc.querySelector('[data-block="plans"] form.tripwire')).not.toBeNull()
    expect(doc.querySelector('[data-block="plans"] #plans')).not.toBeNull()
  })

  it.each(PRICING_LANGS)('%s: hero outcome, what the free check does, CTA to the viewer and to #plans', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const s = STORY[lang]
    const hero = doc.querySelector('[data-block="hero"]')!
    expect(hero.querySelector('h1')!.textContent).toBe(s.h1)
    expect(hero.querySelector('.lead')!.textContent).toBe(s.lead)
    expect(s.lead).not.toMatch(/\d|\{/)
    // Under the scenes. No statistic: the rule count is the only number in the line.
    const stat = doc.querySelector('[data-block="scenes"] .validation-stat')!.textContent!
    expect(stat.match(/\d+/g)).toEqual([String(RULE_COUNT)])
    expect(stat).not.toMatch(/[%％]|十分之/)
    const ctas = [...hero.querySelectorAll('a')].map((a) => a.getAttribute('href'))
    expect(ctas).toEqual([lang === 'en' ? '/' : `/${lang}/`, '#plans'])
    expect(doc.querySelector('[data-block="close"] a')!.textContent).toBe(s.cta)
    expect(doc.querySelector('[data-block="close"]')!.textContent).toContain('2027')
  })

  it.each(PRICING_LANGS)('%s: 3 scenes, 3x3 comparison with Solibri price, ≥5 objections in <details>', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    expect(doc.querySelectorAll('[data-block="scenes"] .scenes > li')).toHaveLength(3)
    for (const img of doc.querySelectorAll('[data-block="scenes"] img')) expect(existsSync(path.join(ROOT, 'public', img.getAttribute('src')!))).toBe(true)
    const cmp = doc.querySelector('[data-block="compare"]')!
    expect(cmp.querySelectorAll('tbody tr')).toHaveLength(3)
    expect(cmp.querySelectorAll('thead th')).toHaveLength(3)
    expect(cmp.textContent).toContain(eur(lang, SOLIBRI_FROM_YEARLY))
    expect(cmp.textContent).not.toMatch(/\{\w+\}/)
    const det = doc.querySelectorAll('[data-block="faq"] details')
    expect(det.length).toBeGreaterThanOrEqual(5)
    expect(STORY[lang].faq).toHaveLength(5)
    expect(det[4].textContent).toContain(eur(lang, 19))
  })

  it.each(PRICING_LANGS)('%s: each of the 3 scenes shows a real capture with width, height and alt', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const imgs = [...doc.querySelectorAll('[data-block="scenes"] .scenes > li img')]
    expect(imgs).toHaveLength(3)
    for (const img of imgs) {
      expect(Number(img.getAttribute('width'))).toBeGreaterThan(0)
      expect(Number(img.getAttribute('height'))).toBeGreaterThan(0)
      expect(img.getAttribute('alt')!.length).toBeGreaterThan(10)
    }
    expect(new Set(imgs.map((i) => i.getAttribute('alt'))).size).toBe(3)
  })

  it('every language has every story string, with the English placeholders', () => {
    const flat = (o: unknown, pre = ''): [string, string][] => typeof o === 'string' ? [[pre, o]]
      : Object.entries(o as object).flatMap(([k, v]) => flat(v, `${pre}.${k}`))
    const en = new Map(flat(STORY.en))
    for (const lang of PRICING_LANGS) {
      const m = flat(STORY[lang])
      expect(m.map(([k]) => k), lang).toEqual([...en.keys()])
      for (const [k, v] of m) {
        expect(v.trim().length, `${lang}${k}`).toBeGreaterThan(0)
        const ph = (x: string) => (x.match(/\{\w+\}/g) ?? []).sort().join()
        expect(ph(v), `${lang}${k}`).toBe(ph(en.get(k)!))
      }
    }
  })

  it.each(PRICING_LANGS)('%s: no lifetime, no AI, no countdown, no scarcity', (lang) => {
    const s = JSON.stringify(STORY[lang])
    expect(s).not.toMatch(/\bAI\b|\bIA\b|\bKI\b|人工智能/)
    expect(s).not.toMatch(/artificial|lifetime|de por vida|countdown|limited time|últimas plazas/i)
    expect(renderPricingPage(lang)).not.toMatch(/countdown/i)
  })
})

describe('one case through the plans, and Pro against Project', () => {
  it.each(PRICING_LANGS)('%s: four steps after the cards, and the comparison opens without JavaScript', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const { example, comparison } = PAGE_COPY[lang], names = COPY[lang].names
    const sec = doc.querySelector('[data-block="plans"] .plan-example')!
    expect(doc.querySelector('#plans')!.nextElementSibling).toBe(sec)
    expect(sec.querySelector('.sub')!.textContent).toBe(example.scenario)
    expect([...sec.querySelectorAll('dt')].map((e) => e.textContent)).toEqual([names.free, names.report, names.pro, names.project])
    expect([...sec.querySelectorAll('dd')].map((e) => e.textContent)).toEqual([example.steps.free, example.steps.report, example.steps.pro, example.steps.project])
    const more = sec.querySelector('details.plan-diff')!
    expect(more.querySelector('summary')!.textContent).toBe(comparison.heading)
    expect([...more.querySelectorAll('thead th')].map((e) => e.textContent)).toEqual([names.pro, names.project])
    const rows = [...more.querySelectorAll('tbody tr')]
    expect(rows).toHaveLength(comparison.rows.length)
    expect(rows.length).toBeGreaterThanOrEqual(2)
    // On a phone each answer carries its plan's name.
    for (const r of rows) expect([...r.querySelectorAll('td b')].map((e) => e.textContent)).toEqual([names.pro, names.project])
  })

  it.each(PRICING_LANGS)('%s: a paid card says the same as the page of its plan', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    expect(doc.querySelector('#plan-free .outcome')!.textContent).toBe(PAGE_COPY[lang].freeOutcome)
    for (const p of ['report', 'pro', 'project'] as const) {
      const card = doc.getElementById(`plan-${p}`)!
      expect(card.querySelector('.outcome')!.textContent, p).toBe(DETAIL_COPY[lang].plans[p].lead)
      expect(card.querySelector('.purpose')!.textContent!.length, p).toBeGreaterThan(3)
    }
  })

  it('the IDS question is the last one, where it is written', () => {
    for (const lang of PRICING_LANGS) expect(faqItems(lang).at(-1)!.q === IDS_FAQ[lang]?.q, lang).toBe(lang === 'en' || lang === 'es')
  })
})

describe('claims that no longer hold (T-498)', () => {
  // The old "about 4 in 10 models had errors (2,759 of 6,985)" came from validator false positives.
  const OLD_STAT = /(?<![\d.,])(?:2[.,\s]?759|6[.,\s]?985)(?![\d])|4 in 10|4 (?:de|em) cada 10|4 von 10|4 modèles sur 10|4 modelli su 10|十分之四|10 件に 4 件|4 ใน 10/
  const page = (lang: (typeof PRICING_LANGS)[number]) => readFileSync(path.join(ROOT, 'public', pricingPath(lang), 'index.html'), 'utf-8')

  it('recognises the old sentence', () => {
    for (const s of ['About 4 in 10 models', '(2,759 of 6,985', '2.759 de 6.985', '2\u202f759 sur 6\u202f985']) expect(s).toMatch(OLD_STAT)
  })

  it.each(PRICING_LANGS)('%s: neither the page nor the locales carry the old statistic', (lang) => {
    expect(renderPricingPage(lang)).not.toMatch(OLD_STAT)
    expect(page(lang)).not.toMatch(OLD_STAT)
    const dir = path.join(ROOT, 'src/locales', lang)
    for (const f of readdirSync(dir)) expect(readFileSync(path.join(dir, f), 'utf-8'), f).not.toMatch(OLD_STAT)
  }, 30_000)

  it('no other published page carries it', () => {
    const html = (readdirSync(path.join(ROOT, 'public'), { recursive: true }) as string[]).filter((f) => f.endsWith('.html'))
    expect(html.length).toBeGreaterThan(100)
    expect(html.filter((f) => OLD_STAT.test(readFileSync(path.join(ROOT, 'public', f), 'utf-8')))).toEqual([])
  }, 60_000)

  it.each(PRICING_LANGS)('%s: wherever Solibri has the €1,428 price, Essential is named', (lang) => {
    const price = eur(lang, SOLIBRI_FROM_YEARLY)
    const doc = new JSDOM(page(lang)).window.document
    // The smallest element holding the price. Our own Project plan costs the same a year (.bill-note).
    const named = [...doc.querySelectorAll('body *')].filter((e) =>
      !e.matches('script, style') && !e.closest('.bill-note') && e.textContent!.includes(price)
      && ![...e.children].some((c) => c.textContent!.includes(price)))
    expect(named.length).toBeGreaterThanOrEqual(2) // the ladder's anchor and the comparison table
    for (const e of named) expect(e.textContent, e.outerHTML).toContain('Essential')
    const app = JSON.parse(readFileSync(path.join(ROOT, 'src/locales', lang, 'validation.json'), 'utf-8')) as { autoFix: { anchor: string } }
    expect(app.autoFix.anchor).toMatch(/Essential.*1[.,\s]?428/)
  })
})
