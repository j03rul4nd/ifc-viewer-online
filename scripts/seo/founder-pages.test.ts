import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { LANGS, SHOT, SITEMAP_START, render, sitemapBlock } from './generate-founder-pages'
import { FOUNDER_COPY, HOME_SOURCE, PAGE_SOURCE, fillFounder, founderPath, founderValues } from '../../src/lib/founder/founder-list'
import { PRICES } from '../../src/lib/pricing/plans'
import { pricingPath } from '../../src/lib/pricing/pricing-paths'
import { founderHtml, storySectionsHtml } from './home-story-html'
import { renderPricingPage } from './generate-pricing-pages'

// The founder offer is on these pages until its closing day: a fixed day before it.
vi.setSystemTime(new Date('2026-12-25T12:00:00Z'))
// Regenerated after the closing day, the files are the ones without the offer.
const afterClosing = (make: () => string): string => { const now = Date.now(); vi.setSystemTime(new Date('2027-02-02T12:00:00Z')); try { return make() } finally { vi.setSystemTime(now) } }

const PUBLIC = join(__dirname, '../../public')

describe('founder list pages', () => {
  it('files on disk are what the generator writes', () => {
    for (const l of LANGS) {
      const disk = readFileSync(join(PUBLIC, founderPath(l), 'index.html'), 'utf8').replace(/\r\n/g, '\n')
      if (disk !== afterClosing(() => render(l))) expect(disk, l).toBe(render(l).replace(/\r\n/g, '\n'))
    }
  }, 60_000)

  it('localizes slugs like the pricing pages', () => {
    expect(founderPath('en')).toBe('/founder/')
    expect(founderPath('es')).toBe('/es/fundadores/')
    expect(founderPath('zh')).toBe('/zh/founder/')
    expect(founderPath('xx')).toBe('/founder/')
  })

  it('takes every price from PRICES, with no placeholder left', () => {
    expect(founderValues('en').m).toBe(`€${PRICES.pro.monthly}`)
    expect(founderValues('en').d).toBe(String(PRICES.founder.discountPct))
    for (const l of LANGS) {
      const html = render(l)
      expect(html, l).not.toMatch(/\{(m|y|t|fy|pm|ps|d|n)\}/)
      expect(html, l).toContain(`−${PRICES.founder.discountPct} %`)
    }
  })

  it('posts to /subscribe with the honeypot, the page source and an inline answer', () => {
    for (const l of LANGS) {
      const html = render(l)
      expect(html).toContain('/subscribe')
      expect(html).toContain('name="website"')
      expect(html).toContain(`data-source="${PAGE_SOURCE}"`)
      expect(html).toContain('role="status"')
      expect(html).toContain('href="/privacy/"')
      expect(html).toContain(`hreflang="x-default" href="https://www.ifcvieweronline.eu/founder/"`)
    }
  })

  it('titles and descriptions fit, the FAQ is complete, the capture exists', () => {
    for (const l of LANGS) {
      const p = FOUNDER_COPY[l].page
      expect(fillFounder(p.title, l).length, l).toBeLessThanOrEqual(60)
      expect(fillFounder(p.desc, l).length, l).toBeLessThanOrEqual(160)
      expect(p.faq.length, l).toBe(FOUNDER_COPY.en.page.faq.length)
    }
    expect(existsSync(join(PUBLIC, SHOT.jpg))).toBe(true)
    expect(existsSync(join(PUBLIC, SHOT.webp))).toBe(true)
  })

  it('the sitemap carries every language', () => {
    const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n')
    expect(xml).toContain(SITEMAP_START)
    expect(xml).toContain(sitemapBlock())
  })

  it('the home first paint and the pricing pages link the founder page', () => {
    for (const l of LANGS) {
      const sections = storySectionsHtml(l)
      expect(sections.indexOf(founderHtml(l)), l).toBeGreaterThan(0)
      expect(sections).toContain(founderPath(l))
      expect(renderPricingPage(l)).toContain(`href="${founderPath(l)}"`)
      expect(render(l)).toContain(pricingPath(l))
    }
    expect(HOME_SOURCE).toBe('home_founder')
  })

  it('names no assistant or model vendor', () => {
    for (const l of LANGS) expect(render(l)).not.toMatch(/\b(AI|IA|Claude|Anthropic|ChatGPT|GPT)\b/)
  })
})
