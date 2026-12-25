// The pricing page as a funnel (T-950): soft ask under the plans, long lists
// folded, a firm ask with the one email form at the close, a sticky phone bar.
import { describe, expect, it, vi } from 'vitest'
import { JSDOM } from 'jsdom'
import { PRICING_LANGS } from '../../src/lib/pricing/pricing-paths'
import { renderPricingPage } from './generate-pricing-pages'
import { FUNNEL_COPY } from './pricing/funnel-copy'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))

describe('pricing funnel layout (T-950)', () => {
  it.each(PRICING_LANGS)('%s: soft ask, folds, firm ask + form at the close, sticky bar', (lang) => {
    const f = FUNNEL_COPY[lang]
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    expect(doc.querySelector('#plans .soft-ask')!.textContent).toBe(f.softAsk)
    expect(doc.querySelectorAll('#workspace details.fold .ws-feats li').length).toBeGreaterThan(3)
    expect(doc.querySelectorAll('#more details.fold .mini')).toHaveLength(3)
    const close = doc.querySelector('[data-block="close"]')!
    expect(close.querySelector('form.notify')).not.toBeNull()
    expect(close.querySelector('form.notify .sub')!.textContent).toBe(f.closeAsk)
    const bar = doc.querySelector('#sticky-cta')!
    expect([...bar.querySelectorAll('a')].map((a) => a.getAttribute('href'))).toEqual([lang === 'en' ? '/' : `/${lang}/`, '#notify'])
    expect(bar.querySelector('[data-cta="sticky_free"]')).not.toBeNull()
  })

  it('funnel copy: every language, same keys and placeholders, honest', () => {
    const ph = (s: string) => (s.match(/\{\w+\}/g) ?? []).sort().join()
    for (const lang of PRICING_LANGS) {
      const c = FUNNEL_COPY[lang]
      expect(Object.keys(c), lang).toEqual(Object.keys(FUNNEL_COPY.en))
      for (const [k, v] of Object.entries(c)) {
        expect(v.trim().length, `${lang}.${k}`).toBeGreaterThan(0)
        expect(ph(v), `${lang}.${k}`).toBe(ph(FUNNEL_COPY.en[k as keyof typeof c]))
      }
      expect(c.closeAsk, lang).toMatch(/2027/)
      expect(Object.values(c).join(' '), lang).not.toMatch(/\bAI\b|\bIA\b|\bKI\b|人工智能|artificial|lifetime|countdown|limited time|últimas plazas/i)
    }
  })
})
