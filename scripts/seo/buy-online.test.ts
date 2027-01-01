// One switch for the static pages: off, the committed pages; on, buy links.
// Project asks for an email in both: never a call nor checkout.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { buyOnline, outDir, sharedCopy } from './buy-online'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { withdrawalPath } from '../../src/lib/withdrawal/withdrawal-paths'
import { founderPath } from '../../src/lib/founder/founder-list'
import { COPY } from './pricing/pricing-i18n'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { FUNNEL_COPY } from './pricing/funnel-copy'
import { STORY } from './pricing/pricing-story-copy'
import { WORKSPACE_COPY } from './pricing/workspace-features-copy'
import { JANUARY_FAQ, ON_SALE_COPY, PAY_TODAY_FAQ } from './pricing/on-sale-copy'
import { DETAIL_PLANS } from './pricing/plan-detail-copy'
import { billingBuyUrl, orderPrice, parseBuyParams } from '../../src/lib/billing/buy'
import { PRICES, formatEur } from '../../src/lib/pricing/plans'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))

const ROOT = resolve(__dirname, '../..')
const MONTH = (l: string) => `/billing/buy?plan=pro&interval=month&go=1&lang=${l}`
const YEAR = (l: string) => `/billing/buy?plan=pro&interval=year&go=1&lang=${l}`
const hrefs = (html: string, sel = 'a') => [...new JSDOM(html).window.document.querySelectorAll<HTMLAnchorElement>(sel)].map((a) => a.getAttribute('href') ?? '')
/**
 * Sentences from before the sale: "not open yet", "on sale from January", the
 * waitlist, "until then". The offer's closing day (31 January 2027) is not one.
 */
const NOT_YET: Record<string, RegExp> = {
  en: /not (yet )?(open|on sale)|not on sale|isn't open|on sale (from|in)|billing (opens|starts)|(plan|billing|payments?) opens|early[ -]access|waitlist|until then|\breserv|january/i,
  es: /no están? (abiert|a la venta)|aún no (está|a la venta)|\ba la venta\b|cobro (abre|empieza)|abra (el cobro|tu plan|este plan)|acceso anticipado|lista de espera|hasta entonces|reserv|enero/i,
  de: /noch nicht (geöffnet|erhältlich|käuflich|im Verkauf)|erhältlich ab|abrechnung (startet|öffnet)|abgerechnet wird ab|Plan startet|early[ -]access|warteliste|bis dahin|reservier|januar/i,
  fr: /pas encore (ouvert|en vente)|en vente|ouverture de (la facturation|votre offre|cette offre)|facturation commence|accès anticipé|liste d.attente|d.ici là|réserv|janvier/i,
  pt: /ainda não (estão|está|à venda)|à venda|(faturação|plano) abrir|cobrança começa|acesso antecipado|lista de espera|até lá|reserv|janeiro/i,
  it: /non (sono )?ancora (apert|in vendita)|in vendita|apertura della fatturazione|fatturazione parte|apre (il tuo|questo) piano|accesso anticipato|lista d.attesa|fino ad allora|prenot|gennaio/i,
  ca: /encara no (estan|està oberta|a la venda)|\ba la venda\b|(obri|comença) el (cobrament|teu pla)|cobrament comença|accés anticipat|llista d.espera|fins aleshores|reserv|gener/i,
  zh: /尚未(开放|开售)|开售|开始收费|方案开放时|抢先体验|候补|在此之前|预订|1 ?月/,
  ja: /まだ(販売|開始)|販売開始|発売|課金(開始|は)|プラン開始時|アーリーアクセス|ウェイ(ティング|ト)リスト|それまで|予約|1 ?月/,
  th: /ยังไม่เปิด|เริ่มขาย|เปิดขาย|เปิดเก็บเงิน|เริ่มเรียกเก็บเงิน|แพ็กเกจของคุณเปิด|ก่อนเปิดตัว|ก่อนใคร|รายชื่อรอ|จอง|มกราคม/,
}
const CLOSING_DAY = /31(\.| de)? (January|enero|Januar|janvier|janeiro|gennaio|de gener|gener|มกราคม)( de)? 2027|2027 年 1 月 31 日/gi
/** "Coming … not available yet" is about features, and stays. */
const FEATURES = /aún no está disponible|todavía no está disponible|ainda não está disponível|encara no està disponible/gi
/** Everything a reader or a search engine gets: text, attributes, JSON-LD, script strings. No styles, no addresses. */
const said = (html: string) => html.replace(/<style[\s\S]*?<\/style>/g, '').replace(/(href|src|srcset|poster|class|id|data-[\w-]+)="[^"]*"/g, '').replace(/&#39;/g, "'").replace(CLOSING_DAY, '').replace(FEATURES, '')
/** Our own label for writing to us is not a promise about dates. */
const notYet = (lang: string, html: string) => { const text = said(html).split(sharedCopy(lang as (typeof PRICING_LANGS)[number]).talk).join(''); const m = NOT_YET[lang].exec(text); return m ? text.slice(Math.max(0, m.index - 60), m.index + 60) : null }

/** Lets the pages parsed so far be freed: jsdom keeps them until the running job ends. */
const breathe = () => new Promise<void>((r) => setImmediate(r))

const files = PRICING_LANGS.flatMap((l) => [pricingPath(l), founderPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`)])

describe('the switch', () => {
  it('either variable turns it on, only with true or 1', () => {
    expect(buyOnline({})).toBe(false)
    expect(buyOnline({ VITE_BILLING_ENABLED: 'false', PRICING_BUY_ONLINE: '0' })).toBe(false)
    expect(buyOnline({ VITE_BILLING_ENABLED: 'true' })).toBe(true)
    expect(buyOnline({ PRICING_BUY_ONLINE: '1' })).toBe(true)
  })
  it('--out needs a folder', () => {
    expect(outDir(['node', 'x'])).toBeNull()
    expect(() => outDir(['node', 'x', '--out'])).toThrow()
  })
})

describe('off: the committed pages', () => {
  it('no page links to the buy page, and Project asks for an email', async () => {
    for (const f of files) {
      await breathe()
      const html = readFileSync(join(ROOT, 'public', f, 'index.html'), 'utf8')
      expect(html, f).not.toContain('/billing/buy')
      expect(html, f).not.toContain(`href="${withdrawalPath(new JSDOM(html).window.document.documentElement.lang)}"`)
      if (f.endsWith('/project/')) { expect(html, f).toContain('href="/call?lang='); expect(html, f).toContain('?plan=project#notify"') }
      if (PRICING_LANGS.some((l) => f === pricingPath(l))) {
        expect(hrefs(html, '#plan-project a.btn'), f).toEqual(['?plan=project#notify'])
        expect(hrefs(html, '#plan-project a'), f).not.toContain('/call')
      }
    }
  }, 60_000)
})

describe('on: written to a folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'buy-online-'))
  const read = (f: string) => readFileSync(join(dir, f, 'index.html'), 'utf8')
  beforeAll(async () => {
    const sitemap = () => readFileSync(join(ROOT, 'public/sitemap.xml'), 'utf8')
    const before = sitemap(), argv = process.argv
    vi.stubEnv('VITE_BILLING_ENABLED', 'true')
    vi.resetModules()
    process.argv = [...argv, '--out', dir]
    try {
      for (const g of [await import('./generate-pricing-pages'), await import('./generate-plan-pages'), await import('./generate-founder-pages')]) g.main()
    } finally { process.argv = argv; vi.unstubAllEnvs(); vi.resetModules() }
    expect(sitemap()).toBe(before)
  }, 120_000)
  afterAll(() => rmSync(dir, { recursive: true, force: true }))

  it('Pro opens payment, Project asks for an email, every language', async () => {
    for (const f of files) expect(existsSync(join(dir, f, 'index.html')), f).toBe(true)
    for (const l of PRICING_LANGS) {
      await breathe()
      const page = read(pricingPath(l))
      expect(hrefs(page, '#plan-pro a.btn'), l).toEqual([MONTH(l)])
      expect(hrefs(page, '#plan-project a.btn'), l).toEqual(['?plan=project#notify'])
      expect(hrefs(page, '#notify input[value="project"]'), l).toHaveLength(1)
      expect(hrefs(page, '#plan-report a.btn'), l).toEqual([`/billing/buy?plan=report&pack=single&lang=${l}`])
      expect(page, l).not.toContain('/billing/buy?plan=project')
      // The API is a guided pilot: asked for by email, never bought here.
      expect(page, l).not.toContain('/billing/buy?plan=api')
      expect(hrefs(page, '#plan-api a.link'), l).toEqual(['?plan=api#notify'])
      expect(hrefs(page, '.founder a'), l).toContain(YEAR(l))
      const pro = hrefs(read(`${pricingPath(l)}pro/`), '.d-ctas a')
      expect(pro.filter((h) => h === MONTH(l)), l).toHaveLength(2)
      expect(pro.filter((h) => h === YEAR(l)), l).toHaveLength(2)
      expect(hrefs(read(`${pricingPath(l)}project/`), '.d-ctas a.btn-main'), l).toEqual(Array(2).fill(`${pricingPath(l)}?plan=project#notify`))
      for (const p of DETAIL_PLANS.filter((x) => x !== 'project')) expect(read(`${pricingPath(l)}${p}/`), `${l} ${p}`).not.toContain('#notify"')
    }
  }, 60_000)

  // Every buy link of every page: the order it opens is written in it whole (nothing left to
  // a default), and its price is the one read beside the button.
  it('what each buy link opens is what is announced beside it', async () => {
    const digits = (s: string) => s.replace(/[^\d]/g, '')
    const euros = (s: string) => [...s.matchAll(/€\s?\d[\d.,\s]*|\d[\d.,\u00a0\u202f]*\s?€/g)].map((m) => digits(m[0]))
    let seen = 0
    for (const f of files) {
      await breathe()
      const doc = new JSDOM(read(f)).window.document
      const lang = PRICING_LANGS.find((l) => l !== 'en' && f.startsWith(`/${l}/`)) ?? 'en'
      for (const a of doc.querySelectorAll<HTMLAnchorElement>('a[href^="/billing/buy"]')) {
        seen++
        const href = a.getAttribute('href')!, order = parseBuyParams(href.split('?')[1]), where = `${f} ${href} "${a.textContent}"`
        expect(href.replace(/&(go|from|lang)=\w+/g, ''), where).toBe(billingBuyUrl(order))
        expect(new URLSearchParams(href.split('?')[1]).get('lang'), where).toBe(lang)
        if (order.plan === 'report') expect(order.pack, where).toBe('single')
        expect(['pro', 'report'], where).toContain(order.plan)
        const price = orderPrice(order).amountEur
        const opens = [digits(formatEur(price, lang))]
        if (order.plan === 'pro' && order.interval === 'year') opens.push(digits(formatEur(Math.round(price * (100 - PRICES.founder.discountPct)) / 100, lang)))
        for (const e of euros(a.textContent ?? '')) expect(opens, where).toContain(e)
        const box = a.closest('.card, .ladder li, .d-hero, .hero')
        const near = box ? euros(box.innerHTML.replace(/<[^>]+>/g, ' | ')) : []
        if (box) expect(near.some((e) => opens.includes(e)), `${where}: ${near}`).toBe(true)
      }
    }
    expect(seen).toBeGreaterThan(PRICING_LANGS.length * 10)
  }, 90_000)

  it('the conditions are beside the buttons that pay, and every footer has the way to withdraw', async () => {
    for (const l of PRICING_LANGS) {
      await breathe()
      const c = sharedCopy(l), to = withdrawalPath(l)
      const terms = (f: string, sel: string) => new JSDOM(read(f)).window.document.querySelector(sel)?.textContent ?? ''
      for (const [f, sel] of [[pricingPath(l), '#plan-pro .buy-terms'], [`${pricingPath(l)}pro/`, '.d-hero .buy-terms'], [founderPath(l), '.hero .buy-terms']]) {
        for (const x of [c.renews, c.secure, c.withdraw]) expect(terms(f, sel), `${f} ${x}`).toContain(x)
      }
      expect(terms(pricingPath(l), '#plan-report .buy-terms'), l).toContain(c.secureOnce)
      expect(terms(pricingPath(l), '#plan-report .buy-terms'), l).not.toContain(c.renews)
      for (const f of [pricingPath(l), founderPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`)]) expect(hrefs(read(f), 'footer a'), f).toContain(to)
    }
  }, 90_000)

  it('the founder pages sell yearly and have no email form', async () => {
    for (const l of PRICING_LANGS) {
      await breathe()
      const html = read(founderPath(l))
      const doc = new JSDOM(html).window.document
      expect(hrefs(html).filter((h) => h.startsWith('/billing/buy')), l).toEqual([YEAR(l), YEAR(l)])
      expect(doc.querySelector('form'), l).toBeNull()
      expect(html, l).not.toMatch(/\{\w{1,2}\}/)
      expect(doc.title.length, l).toBeLessThanOrEqual(60)
      expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')!.length, l).toBeLessThanOrEqual(160)
    }
  }, 60_000)

  it('no page says that Pro is not on sale yet, in any language', async () => {
    for (const l of PRICING_LANGS) for (const f of [pricingPath(l), founderPath(l), ...DETAIL_PLANS.map((p) => `${pricingPath(l)}${p}/`)]) {
      await breathe()
      expect(notYet(l, read(f)), f).toBeNull()
    }
  }, 60_000)

  it('and the search for those sentences finds them in the pages from before', async () => {
    for (const l of PRICING_LANGS) for (const f of [pricingPath(l), founderPath(l), `${pricingPath(l)}pro/`, `${pricingPath(l)}report/`]) {
      expect(notYet(l, readFileSync(join(ROOT, 'public', f, 'index.html'), 'utf8')), f).not.toBeNull()
    }
  }, 60_000)

  it('each sentence the switch replaces is gone, whole', async () => {
    for (const l of PRICING_LANGS) {
      await breathe()
      const page = new JSDOM(read(pricingPath(l))).window.document.documentElement.outerHTML
      // The description is the same before and after: it says nothing about when.
      const gone = [COPY[l].status, COPY[l].price.soon, COPY[l].dialog.desc, PAGE_COPY[l].nextH, PAGE_COPY[l].notifyH2, PAGE_COPY[l].ladder.packBody,
        PAGE_COPY[l].ladder.reserved, FUNNEL_COPY[l].softAsk, FUNNEL_COPY[l].closeAsk, WORKSPACE_COPY[l].sub, STORY[l].faq[JANUARY_FAQ].q, COPY[l].faq.items[PAY_TODAY_FAQ].a]
      for (const g of gone) expect(page.includes(g), `${l}: ${g}`).toBe(false)
      expect(ON_SALE_COPY[l].description.length, l).toBeLessThanOrEqual(160)
      const doc = new JSDOM(page).window.document
      expect([...doc.querySelectorAll<HTMLInputElement>('form.notify input[name="plan"]')].map((i) => i.value), l).toEqual(['project', 'organization', 'api', 'enterprise'])
      expect(doc.querySelectorAll('form'), l).toHaveLength(1)
    }
  }, 60_000)

  it('the monthly/yearly switch changes the Pro link and keeps the rest; the ladder keeps its monthly price', () => {
    const dom = new JSDOM(read('/ja/pricing/'), {
      url: 'https://www.ifcvieweronline.eu/ja/pricing/', runScripts: 'dangerously',
      beforeParse(win) {
        ;(win as unknown as { fetch: unknown }).fetch = () => Promise.resolve({ ok: true })
        win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
      },
    })
    const doc = dom.window.document
    const pick = (id: string) => { const i = doc.querySelector<HTMLInputElement>(id)!; i.checked = true; i.dispatchEvent(new dom.window.Event('change')) }
    const at = (sel: string) => [...doc.querySelectorAll(`${sel} a[data-buy="pro"]`)].map((a) => a.getAttribute('href'))
    pick('#bill-y')
    expect(at('#plan-pro')).toEqual([YEAR('ja')])
    expect(at('.ladder')).toEqual([MONTH('ja')])
    pick('#bill-m')
    expect(at('#plan-pro')).toEqual([MONTH('ja')])
  })
})

describe('the home first paint follows it', () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.resetModules() })
  it.each([['', false], ['true', true]] as const)('VITE_BILLING_ENABLED=%s', async (v, on) => {
    vi.stubEnv('VITE_BILLING_ENABLED', v)
    vi.resetModules()
    const { founderHtml } = await import('./home-story-html')
    expect(founderHtml('en').includes('plan=pro&amp;interval=year&amp;go=1')).toBe(on)
  })
})

it('the yearly Project price is written the same on pricing, plan and founder pages', () => {
  for (const l of PRICING_LANGS) {
    const written = [pricingPath(l), `${pricingPath(l)}project/`, founderPath(l)].map((f) => /(€ ?)?1\D?428( ?€)?/.exec(readFileSync(join(ROOT, 'public', f, 'index.html'), 'utf8').replace(/&nbsp;|\u00a0|\u202f/g, ' '))?.[0])
    expect(written[0], l).toBeTruthy()
    expect(new Set(written).size, `${l}: ${written.join(' | ')}`).toBe(1)
  }
})
