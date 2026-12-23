import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import path from 'node:path'
import { NAV_LANGS } from './site-nav'
import elevations from './elevations.json'
import { FOOTER_MODELS, SITE_FOOTER_CSS, footerColumns, siteFooterHtml } from './site-footer'

const PUBLIC = path.resolve(__dirname, '../../../public')

describe('site footer', () => {
  it('every elevation is a file and has a measured height', () => {
    for (const m of FOOTER_MODELS) {
      const e = (elevations as Record<string, { height: number }>)[m.id]
      expect(e?.height, m.id).toBeGreaterThan(1)
      expect(existsSync(path.join(PUBLIC, 'brand/elevations', `${m.id}.svg`)), m.id).toBe(true)
    }
  })
  it('prints one footer per language, with links and nothing missing', () => {
    const seen = new Set<string>()
    for (const l of NAV_LANGS) {
      const html = siteFooterHtml(l)
      expect(html.match(/<footer/g), l).toHaveLength(1)
      expect(html, l).not.toMatch(/undefined|href=""/)
      seen.add(footerColumns(l).map((c) => c.label).join())
    }
    expect(seen.size).toBe(NAV_LANGS.length)
  })
  it('has no text under 13 px and no gradient', () => {
    for (const [, n] of SITE_FOOTER_CSS.matchAll(/font(?:-size)?:[^;}]*?([\d.]+)px/g)) expect(+n).toBeGreaterThanOrEqual(13)
    expect(SITE_FOOTER_CSS).not.toContain('gradient')
  })
  it('escapes the related links it is given', () => {
    expect(siteFooterHtml('en', { related: [{ href: '/x/', label: '<b>' }] })).toContain('&lt;b&gt;')
  })
})
