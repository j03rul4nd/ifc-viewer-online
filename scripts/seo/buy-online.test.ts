// One switch for the static pages: off, the committed pages; on, buy links.
// Project is sold with a call in both.
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { buyOnline, outDir } from './buy-online'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { founderPath } from '../../src/lib/founder/founder-list'
import { DETAIL_PLANS } from './pricing/plan-detail-copy'

const ROOT = resolve(__dirname, '../..')
const MONTH = '/billing/buy?plan=pro&interval=month&go=1'
const YEAR = '/billing/buy?plan=pro&interval=year&go=1'
const hrefs = (html: string, sel = 'a') => [...new JSDOM(html).window.document.querySelectorAll<HTMLAnchorElement>(sel)].map((a) => a.getAttribute('href') ?? '')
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
  it('no page links to the buy page, and Project is a call', () => {
    for (const f of files) {
      const html = readFileSync(join(ROOT, 'public', f, 'index.html'), 'utf8')
      expect(html, f).not.toContain('/billing/buy')
      if (f.endsWith('/project/')) { expect(html, f).toContain('href="/call"'); for (const el of new JSDOM(html).window.document.querySelectorAll('a[href="/call"]')) expect(el.textContent, f).not.toMatch(/\d/); expect(html, f).not.toContain('#notify"') }
      if (PRICING_LANGS.some((l) => f === pricingPath(l))) {
        expect(hrefs(html, '#plan-project a.btn'), f).toEqual(['/call'])
        expect(html, f).not.toContain('?plan=project')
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

  it('Pro opens payment, Project is a call, every language', () => {
    for (const f of files) expect(existsSync(join(dir, f, 'index.html')), f).toBe(true)
    for (const l of PRICING_LANGS) {
      const page = read(pricingPath(l))
      expect(hrefs(page, '#plan-pro a.btn'), l).toEqual([MONTH])
      expect(hrefs(page, '#plan-project a.btn'), l).toEqual(['/call'])
      expect(hrefs(page, '#plan-report a.btn'), l).toEqual(['/billing/buy?plan=report'])
      expect(page, l).not.toContain('plan=project')
      expect(hrefs(page, '.founder a'), l).toContain(YEAR)
      const pro = hrefs(read(`${pricingPath(l)}pro/`), '.d-ctas a')
      expect(pro.filter((h) => h === MONTH), l).toHaveLength(2)
      expect(pro.filter((h) => h === YEAR), l).toHaveLength(2)
      expect(hrefs(read(`${pricingPath(l)}project/`), '.d-ctas a.btn-main'), l).toEqual(['/call', '/call'])
      for (const p of DETAIL_PLANS) expect(read(`${pricingPath(l)}${p}/`), `${l} ${p}`).not.toContain('#notify"')
    }
  }, 60_000)

  it('the founder pages sell yearly and have no email form', () => {
    for (const l of PRICING_LANGS) {
      const html = read(founderPath(l))
      const doc = new JSDOM(html).window.document
      expect(hrefs(html).filter((h) => h.startsWith('/billing/buy')), l).toEqual([YEAR, YEAR])
      expect(doc.querySelector('form'), l).toBeNull()
      expect(html, l).not.toMatch(/\{\w{1,2}\}/)
      expect(doc.title.length, l).toBeLessThanOrEqual(60)
      expect(doc.querySelector('meta[name="description"]')!.getAttribute('content')!.length, l).toBeLessThanOrEqual(160)
    }
  }, 60_000)

  it('the monthly/yearly switch changes the Pro link and keeps go=1', () => {
    const dom = new JSDOM(read('/pricing/'), {
      url: 'https://www.ifcvieweronline.eu/pricing/', runScripts: 'dangerously',
      beforeParse(win) {
        ;(win as unknown as { fetch: unknown }).fetch = () => Promise.resolve({ ok: true })
        win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
      },
    })
    const doc = dom.window.document
    const y = doc.querySelector<HTMLInputElement>('#bill-y')!
    y.checked = true
    y.dispatchEvent(new dom.window.Event('change'))
    expect(doc.querySelector('#plan-pro a.btn')!.getAttribute('href')).toBe(YEAR)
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
