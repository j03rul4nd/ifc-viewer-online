import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { COPY, RAW, page, pagePath, render, updateSitemap, SITEMAP_START, ENDPOINT } from './generate-feature-pages'
import { FEATURES, LANGS, MEDIA } from './feature-pages/pages'
import { unknownPriceTokens } from '../../src/lib/pricing/plans'

const PUBLIC = resolve(__dirname, '../../public')

function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
  return typeof v
}

describe('feature share pages', () => {
  it('every language has the English structure', () => {
    const en = JSON.stringify(shape(RAW.en))
    for (const l of LANGS) expect(JSON.stringify(shape(RAW[l])), l).toBe(en)
  })

  it('titles and descriptions fit a search listing; every price token resolves', () => {
    for (const l of LANGS) for (const f of FEATURES) {
      const p = page(f, l)
      expect(p.title.length, `${l} ${f} title`).toBeLessThanOrEqual(60)
      expect(p.desc.length, `${l} ${f} desc`).toBeLessThanOrEqual(160)
      expect(unknownPriceTokens(JSON.stringify(RAW[l].pages[f])), `${l} ${f}`).toEqual([])
      expect(JSON.stringify(COPY[l].pages[f])).not.toContain('{{')
    }
  })

  it('the captures exist', () => {
    for (const f of FEATURES) for (const src of MEDIA[f]) {
      expect(existsSync(join(PUBLIC, src)), src).toBe(true)
      expect(existsSync(join(PUBLIC, src.replace(/\.jpg$/, '.webp'))), src).toBe(true)
    }
  })

  it('one page: canonical, hreflang ×10, one button, the email form with its source', () => {
    const html = render('clash', 'es')
    expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${pagePath('clash', 'es')}" />`)
    expect(html.match(/hreflang="/g)?.length).toBe(11)
    expect(html.match(/class="btn" data-cta/g)?.length).toBe(1)
    expect(html).toContain(ENDPOINT)
    expect(html).toContain('"source": "feature:clash"')
    expect(html).not.toMatch(/\bAI\b|ChatGPT|Claude/)
  })

  it('the sitemap block is stated once and is idempotent', () => {
    const xml = '<urlset xmlns="x">\n</urlset>\n'
    const once = updateSitemap(xml)
    expect(updateSitemap(once)).toBe(once)
    expect(once.split(SITEMAP_START).length).toBe(2)
    expect(once.match(/<loc>/g)?.length).toBe(FEATURES.length * LANGS.length)
  })

  it('the committed pages are what the generator writes', () => {
    for (const f of FEATURES) for (const l of LANGS) {
      const file = join(PUBLIC, pagePath(f, l), 'index.html')
      expect(readFileSync(file, 'utf8').replace(/\r\n/g, '\n'), file).toBe(render(f, l).replace(/\r\n/g, '\n'))
    }
  }, 60000)
})
