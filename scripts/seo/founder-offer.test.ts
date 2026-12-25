// The static pages before and after the closing instant of the founder offer.
import { JSDOM } from 'jsdom'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { PRICING_LANGS, pricingPath, type PricingLang } from '../../src/lib/pricing/pricing-paths'
import { founderOfferEnd } from '../../src/lib/pricing/founder-offer'
import { DETAIL_PLANS } from './pricing/plan-detail-copy'
import { renderPricingPage } from './generate-pricing-pages'
import { renderPlanPage } from './generate-plan-pages'
import { render as renderFounder, sitemapBlock, updateSitemap } from './generate-founder-pages'
import { storySectionsHtml } from './home-story-html'

const END = founderOfferEnd()
const OFFER = /founder|founding|fundador|fondateur|fondator|gründer|gründungs|创始|創業|創設|ผู้ก่อตั้ง|ผู้ใช้รุ่นแรก|30\s?%/i

const at = (now: number, make: () => string): string => { vi.setSystemTime(now); try { return make() } finally { vi.useRealTimers() } }
/** The page opened at `now`: its own head script runs, and what its style hides goes. */
function open(html: string, now: number, scripts = true) {
  const dom = new JSDOM(html, {
    url: 'https://www.ifcvieweronline.eu/', ...(scripts ? { runScripts: 'dangerously' as const } : {}),
    beforeParse(win) {
      ;(win as unknown as { Date: DateConstructor }).Date.now = () => now
      ;(win as unknown as { fetch: unknown }).fetch = () => new Promise(() => {})
      win.matchMedia = (() => ({ matches: false, addEventListener() {}, removeEventListener() {} })) as unknown as typeof win.matchMedia
    },
  })
  const doc = dom.window.document
  const hidden = [...doc.querySelectorAll('[data-founder]')].map((el) => dom.window.getComputedStyle(el).display === 'none')
  if (doc.documentElement.hasAttribute('data-founder-closed')) for (const el of doc.querySelectorAll('[data-founder]')) el.remove()
  const ld = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join()
  for (const el of doc.querySelectorAll('script, style')) el.remove()
  const text = doc.body.textContent!.replace(/\s+/g, ' ')
  dom.window.close()
  return { text, ld, hidden }
}
afterEach(() => { vi.useRealTimers() })

const pages = (l: PricingLang): Array<[string, () => string]> => [
  [pricingPath(l), () => renderPricingPage(l)],
  ...DETAIL_PLANS.map((p): [string, () => string] => [`${pricingPath(l)}${p}/`, () => renderPlanPage(l, p)]),
  [`home ${l}`, () => `<!doctype html><html lang="${l}"><head></head><body>${storySectionsHtml(l)}</body></html>`],
]

describe.each(PRICING_LANGS)('%s', (l) => {
  it.each(pages(l))('%s: there one second before, gone one second after', (_, make) => {
    const before = at(END - 1000, make), later = at(END + 1000, make)
    const on = open(before, END - 1000), off = open(before, END + 1000), noJs = open(before, END + 1000, false), built = open(later, END + 1000)
    expect(on.text).toMatch(OFFER)
    expect(on.hidden.length).toBeGreaterThan(0)
    expect(on.hidden).not.toContain(true)
    expect(off.hidden).not.toContain(false)
    expect(off.text).not.toMatch(OFFER)
    // Without JavaScript the page is the whole one, as published.
    expect(noJs.text).toBe(on.text)
    // A page generated later says the same as the hidden one, and carries nothing to hide.
    expect(built.text.replace(/ /g, '')).toBe(off.text.replace(/ /g, ''))
    expect(later).not.toContain('data-founder')
    expect(on.ld).not.toMatch(OFFER)
  }, 60_000)

  it('the founder page goes on to the prices', () => {
    const before = at(END - 1000, () => renderFounder(l)), later = at(END + 1000, () => renderFounder(l))
    const code = /<script>(if\(Date\.now\(\)[^<]+)<\/script>/.exec(before)![1]
    // Before anything the visitor could see.
    expect(before.indexOf(code)).toBeLessThan(before.indexOf('<body'))
    for (const [now, to] of [[END - 1000, []], [END + 1000, [pricingPath(l)]]] as const) {
      const gone: string[] = [], root = { style: { display: '' } }
      new Function('Date', 'document', 'location', code)({ now: () => now }, { documentElement: root }, { replace: (u: string) => gone.push(u) })
      expect(gone).toEqual(to)
      expect(root.style.display).toBe(to.length ? 'none' : '')
    }
    expect(later).toContain(`content="0; url=${pricingPath(l)}"`)
    expect(new JSDOM(later).window.document.documentElement.textContent).not.toMatch(OFFER)
  })
})

it('after the closing day the sitemap drops the founder pages, once and for all', () => {
  const xml = at(END - 1000, () => updateSitemap('<urlset>\n</urlset>'))
  expect(xml).toContain('/founder/')
  const later = at(END + 1000, () => updateSitemap(updateSitemap(xml)))
  expect(later).not.toContain('/founder/</loc>')
  expect(at(END + 1000, sitemapBlock)).toBe('')
})
