// What the site says about VAT is what the payment does: every price includes it
// and Stripe takes nothing off (ifc-cloud-api docs/GO_LIVE.md: tax_behavior
// inclusive, no Stripe Tax). And the founder offer of the home in ten languages:
// the shared words, always with the yearly condition, and gone after its day.
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { FOUNDER_BUY, FOUNDER_COPY, FOUNDER_LANGS, fillFounder } from '../../src/lib/founder/founder-list'
import { founderTerms } from '../../src/lib/pricing/founder-terms'
import { founderOfferEnd } from '../../src/lib/pricing/founder-offer'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { COPY } from './pricing/pricing-i18n'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { FUNNEL_COPY } from './pricing/funnel-copy'
import { STORY } from './pricing/pricing-story-copy'
import { DETAIL_COPY, DETAIL_PLANS } from './pricing/plan-detail-copy'
import { WORKSPACE_COPY } from './pricing/workspace-features-copy'
import { moveNoscriptToRoot } from './static-home'
import { FOUNDER_HIDE } from './founder-offer'
import { storySectionsHtml } from './home-story-html'

const ROOT = join(__dirname, '../..')
const read = (f: string): string => { try { return readFileSync(join(ROOT, f), 'utf8') } catch { return '' } }

const NO_VAT = new RegExp([
  'reverse[ -]charge', 'pay no VAT', 'prices? (exclude|excluding|without) VAT', 'not applicable outside the EU', 'VAT where applicable', 'merchant of record',
  'inversión del sujeto pasivo', 'inversió del subjecte passiu', 'autoliquidation', 'inversione contabile', 'autoliquidação', 'Reverse-Charge', 'Steuerschuldnerschaft', '反向征收', 'リバースチャージ',
  'no pagas IVA', 'no pagues IVA', 'precios sin IVA', 'preus sense IVA', 'preise zzgl\\.', 'keine MwSt', 'prix HT\\b', 'pas de TVA', 'prezzi IVA esclusa', 'non paghi (l.)?IVA', 'preços sem IVA', 'não paga IVA',
  '価格は税抜', '价格不含增值税', 'ราคาไม่รวมภาษี', 'ไม่ต้องเสีย VAT',
].join('|'), 'i')

describe('VAT', () => {
  it('the search knows what was said', () => {
    for (const s of ['With a valid ID you pay no VAT (reverse charge).', 'Prices exclude VAT.', 'Precios sin IVA.', 'Preise zzgl. MwSt.', 'Prix HT.', 'Prezzi IVA esclusa.', '価格は税抜です。', '价格不含增值税。']) expect(s).toMatch(NO_VAT)
  })
  it('no text of ours says that somebody pays less, or that the prices leave it out', () => {
    // The vendors' own prices in the comparison of the team section and the shop of Shopify are other people's, and so are the delivery notes of the exam.
    const files = execFileSync('git', ['ls-files', '-co', '--exclude-standard', '--', 'src', 'scripts/seo', 'cf-jobs', 'cf-worker', 'index.html', 'public/*.html', ':!*.test.*', ':!src/lib/blog*', ':!public/blog', ':!src/components/workspace/sections/team', ':!src/lib/workspace/papers/exam'], { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e8 })
      .split('\n').filter((f) => /\.(tsx?|js|json|html)$/.test(f))
    expect(files.length).toBeGreaterThan(1000)
    expect(files.filter((f) => NO_VAT.test(read(f)))).toEqual([])
  }, 120_000)
})

// What a form of ours does is write when it opens: nothing is reserved and nobody is told first.
const RESERVED = /\breserv|réserv|\bprenot|予約|预订|预约|预留|จอง|vormerk|hears? first|entera(s|rás)? primero|erf(ahren|ährt)[^.]*zuerst|als erste erfahren|en premier|(saberá|saiba|avisada) primeiro|per prim[ao]|assabent\S* primer|最先收到|第一时间|いち早く|最初にお知らせ|รู้ก่อน|ทราบก่อน/i
// A call is booked, the founder page says that the list reserves no place, and a French "réserver aux" is "keep for".
const FINE = /\bcall\b|llamada|trucada|\bappel\b|chiamata|chamada|通話|通话|โทร|คุย|no reserva pla[zç]a|reserviert keinen Platz|ne réserve pas de place|non riserva|não reserva lugar|并不预留名额|並不預留|ไม่ใช่การจอง|reserves? no place|確保/i
const strings = (x: unknown): string[] => typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []

describe('nothing is reserved', () => {
  it('the search knows what was said', () => {
    for (const s of ['and you can reserve the certified pack', 'puedes reservar el pack', 'Reservieren', 'Réserver', 'Prenota', '予約する', '预订', '预约', 'จอง', 'and the waitlist hears first.', 'die Warteliste erfährt es zuerst.', 'Leave your email and you hear first']) expect(s).toMatch(RESERVED)
  })
  it.each(PRICING_LANGS)('%s: forms, plan pages and FAQ', (l) => {
    const json = (f: string) => strings(JSON.parse(read(`src/locales/${l}/${f}.json`)))
    const all = [...strings([COPY[l], PAGE_COPY[l], STORY[l], DETAIL_COPY[l], FUNNEL_COPY[l], WORKSPACE_COPY[l], FOUNDER_COPY[l], FOUNDER_BUY[l]]), ...json('honey-send'), ...json('honey-compare'), ...strings(JSON.parse(read(`src/locales/${l}/pro.json`)).reserve), ...strings(JSON.parse(read(`src/locales/${l}/validation.json`)).autoFix)]
    expect(all.length).toBeGreaterThan(300)
    expect(all.filter((s) => RESERVED.test(s) && !FINE.test(s))).toEqual([])
  })
  it.each(PRICING_LANGS)('%s: the pages on disk, with what search engines read', (l) => {
    for (const f of [pricingPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`)]) {
      const html = read(`public${f}index.html`)
      expect(html.length, f).toBeGreaterThan(1000)
      const ld = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].flatMap((m) => strings(JSON.parse(m[1])))
      const text = html.replace(/<(script|style)[\s\S]*?<\/\1>/g, '').split(/<[^>]+>/)
      expect([...ld, ...text].filter((s) => RESERVED.test(s) && !FINE.test(s)), f).toEqual([])
    }
  })
})

const YEARLY: Record<string, RegExp> = { en: /yearly/i, es: /anual/, de: /jährlich/, fr: /annuel/, pt: /anual/, it: /annuale/, ca: /anual/, zh: /按年/, ja: /年払い/, th: /รายปี/ }

describe('the founder offer on the homes', () => {
  afterEach(() => { vi.useRealTimers() })
  const home = (l: string) => moveNoscriptToRoot(`<html lang="${l}"><head></head><body><div id="root"></div><noscript>${storySectionsHtml(l)}</noscript></body></html>`)

  it.each(FOUNDER_LANGS)('%s: before and after going on sale, the shared terms; the headline with the discount says yearly', (l) => {
    for (const c of [FOUNDER_BUY[l], FOUNDER_COPY[l]]) {
      expect(fillFounder(c.body, l)).toContain(founderTerms(l).limit)
      if (c.title.includes('{d}')) expect(c.title).toMatch(YEARLY[l])
    }
  })
  it.each(FOUNDER_LANGS)('%s: the page of the home carries its clock, and a later build leaves it out', (l) => {
    vi.useFakeTimers({ toFake: ['Date'], now: founderOfferEnd() - 1000 })
    const open = home(l)
    expect(open).toContain(founderTerms(l).limit)
    expect(open.indexOf(FOUNDER_HIDE)).toBeGreaterThan(0)
    expect(open.indexOf('id="founder-list" data-founder')).toBeGreaterThan(open.indexOf(FOUNDER_HIDE))
    vi.setSystemTime(founderOfferEnd())
    const closed = home(l)
    expect(closed).not.toContain('founder-list')
    expect(closed).not.toMatch(/30 ?%/)
  })
})
