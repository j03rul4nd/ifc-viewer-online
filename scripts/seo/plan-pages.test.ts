import { localizedSrc } from '../../src/lib/blog-image-lang'
import { existsSync } from 'fs'
import path from 'path'
import { describe, expect, it, vi } from 'vitest'
import { PRICING_LANGS, pricingPath } from '../../src/lib/pricing/pricing-paths'
import { JSDOM } from 'jsdom'
import { PAGE_COPY } from './pricing/pricing-page-copy'
import { DETAIL_COPY, DETAIL_EN, DETAIL_PLANS } from './pricing/plan-detail-copy'
import { FEATURE_MEDIA, HERO, PLAN_CLIPS, planMeta, planPath, planSitemapBlock, renderPlanPage, type Media } from './generate-plan-pages'
import { PLAN_EXPLAINERS } from './pricing/iso-explainers'
import { renderPricingPage } from './generate-pricing-pages'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))

const PUBLIC = path.resolve(__dirname, '../../public')
const files = (m: Media) => ('still' in m ? [m.still, m.still.replace(/\.jpg$/, '.webp')] : [`${m.clip}.webm`, `${m.clip}-poster.jpg`, `${m.clip}-poster.webp`])

describe('plan detail pages', () => {
  it('has copy for every language with the English shape', () => {
    for (const l of PRICING_LANGS) {
      const d = DETAIL_COPY[l]
      expect(d, l).toBeTruthy()
      for (const p of DETAIL_PLANS) {
        expect(d.plans[p].features.length, `${l} ${p}`).toBe(DETAIL_EN.plans[p].features.length)
        expect(d.plans[p].proof.length, `${l} ${p}`).toBe(3)
        expect(d.plans[p].compare.length, `${l} ${p}`).toBe(DETAIL_EN.plans[p].compare.length)
      }
    }
  })

  it('every picture and clip exists, one per feature: its own, or the drawing under it', () => {
    for (const p of DETAIL_PLANS) {
      expect(FEATURE_MEDIA[p].length).toBe(DETAIL_EN.plans[p].features.length)
      FEATURE_MEDIA[p].forEach((m, i) => expect(m ?? PLAN_EXPLAINERS[p][i], `${p} ${i}`).toBeTruthy())
      for (const m of [HERO[p], ...FEATURE_MEDIA[p]]) if (m) for (const f of files(m)) for (const l of PRICING_LANGS) {
        const own = localizedSrc(f, true, l)
        expect(existsSync(path.join(PUBLIC, own)), own).toBe(true)
      }
    }
  })

  for (const l of PRICING_LANGS) for (const p of DETAIL_PLANS) {
    it(`${l} ${p}: meta, canonical, hreflang, no placeholders`, () => {
      const html = renderPlanPage(l, p)
      const { description, title } = planMeta(l, p)
      expect(description.length, description).toBeLessThanOrEqual(160)
      expect(title.length).toBeGreaterThan(10)
      expect(title.length, title).toBeLessThanOrEqual(60)
      expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${planPath(l, p)}" />`)
      expect(html.match(/rel="alternate" hreflang=/g)?.length).toBe(PRICING_LANGS.length + 1)
      expect(html).not.toMatch(/\{(name|p|y|t|q|k|s|f|d|m)\}/)
      // Every plan asks for an email while billing is off; Project also says how to write to us.
      expect(html).toContain(`${pricingPath(l)}?plan=${p}#notify`)
      expect(html.includes(`href="/call?lang=${l}"`)).toBe(p === 'project')
      expect(html).not.toContain('/billing/buy')
      expect(html).toMatch(/<video[^>]*muted[^>]*loop[^>]*playsinline|<picture>/)
    })
  }

  it.each(PRICING_LANGS)('%s: the example of the pricing page, and the work before the figures', (l) => {
    const { example } = PAGE_COPY[l]
    for (const p of DETAIL_PLANS) {
      const doc = new JSDOM(renderPlanPage(l, p)).window.document
      const box = doc.querySelector('.d-hero .d-example')!
      expect(box.querySelector('strong')!.textContent, p).toBe(example.scenario)
      expect(box.querySelector('p')!.textContent, p).toBe(example.steps[p])
      expect(doc.querySelectorAll('.d-example, #clips'), p).toHaveLength(PLAN_CLIPS[p].length ? 2 : 1)
      const order = [...doc.querySelectorAll('main > section')].map((s) => (s.id === 'clips' ? 'clips' : s.classList.contains('proof') ? 'proof' : '')).filter(Boolean)
      // Project tells one problem from start to finish instead of figures.
      expect(order, p).toEqual([...(PLAN_CLIPS[p].length ? ['clips'] : []), ...(p === 'project' ? [] : ['proof'])])
      expect(doc.querySelector('#clips .lclip-grid')?.children.length ?? 0, p).toBe(PLAN_CLIPS[p].length)
    }
  })

  it('pricing cards link to each detail page', () => {
    for (const l of PRICING_LANGS) {
      const html = renderPricingPage(l)
      for (const p of DETAIL_PLANS) expect(html, `${l} ${p}`).toContain(`href="${planPath(l, p)}"`)
    }
  })

  it('sitemap lists every page with alternates', () => {
    const xml = planSitemapBlock()
    expect(xml.match(/<loc>/g)?.length).toBe(PRICING_LANGS.length * DETAIL_PLANS.length)
  })
})
