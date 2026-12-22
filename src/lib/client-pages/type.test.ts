// @vitest-environment node
import { describe, it, expect } from 'vitest'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { resolve } from 'node:path'
import { PALETTES, PALETTE_IDS, TYPE_DIRECTIONS, TYPE_IDS, TYPE_SCALE, fontFaceCss, fontFiles, ruleOf } from './type'
import { brandVars, checkContrast, contrast, newPage, parsePages, sanitizePage, typeCss } from './config'
import { palette, PAIRINGS, TYPE } from '../../components/workspace/sections/mail/editorial/tokens'

const ROOT = resolve(__dirname, '../../..')
const BANNED = /\b(Inter|Roboto|Open Sans|Lato|Poppins|Montserrat|Fraunces|Space Grotesk|Bricolage)\b/i

describe('palette presets', () => {
  for (const id of PALETTE_IDS) {
    it(`${id}: body, secondary, accent and button text reach 4.5:1`, () => {
      const p = PALETTES[id]
      for (const ground of [p.bg, p.card]) {
        expect(contrast(p.ink, ground)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(p.dim, ground)).toBeGreaterThanOrEqual(4.5)
        expect(contrast(p.accent, ground)).toBeGreaterThanOrEqual(4.5)
      }
      expect(contrast(p.onAccent, p.accent)).toBeGreaterThanOrEqual(4.5)
      // The rule is a hairline, visibly softer than text.
      expect(contrast(ruleOf(p), p.bg)).toBeLessThan(2)
    })
    it(`${id}: the client page paints readable text and buttons, with and without a brand`, () => {
      for (const brand of ['', '#1f5fbf', '#ffd400', '#00e5ff']) {
        const pg = { brand, surface: PALETTES[id].dark ? 'dark' as const : 'light' as const, palette: id }
        const v = brandVars(pg)
        expect(contrast(v['--cp-text'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-text'], v['--cp-bg'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-dim'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-link'], v['--cp-card'])).toBeGreaterThanOrEqual(4.5)
        expect(contrast(v['--cp-brand'], v['--cp-on-brand'])).toBeGreaterThanOrEqual(4.5)
        const c = checkContrast(pg)
        expect(c.find((x) => x.pair === 'text-on-button')!.ratio).toBeGreaterThanOrEqual(4.5)
      }
      expect(brandVars({ brand: '', surface: 'light', palette: id })['--cp-link']).toBe(PALETTES[id].accent)
    })
    it(`${id}: mail text and button text reach 4.5:1 in both schemes`, () => {
      for (const scheme of ['light', 'dark'] as const) {
        for (const accent of ['', '#00696a', '#ffd400', '#7a0019']) {
          const p = palette(scheme, accent, id)
          for (const ground of [p.paper, p.canvas]) {
            expect(contrast(p.ink, ground)).toBeGreaterThanOrEqual(4.5)
            expect(contrast(p.dim, ground)).toBeGreaterThanOrEqual(4.5)
            expect(contrast(p.faint, ground)).toBeGreaterThanOrEqual(4.5)
          }
          expect(contrast(p.accent, p.paper)).toBeGreaterThanOrEqual(4.5)
          expect(contrast(p.onFill, p.fill)).toBeGreaterThanOrEqual(4.5)
        }
      }
    })
  }
  it('the brand colour overrides the preset accent', () => {
    expect(palette('light', '#1f4e79', 'terracota').accent).toBe('#1f4e79')
    expect(palette('light', '', 'terracota').accent).toBe(PALETTES.terracota.accent)
    expect(brandVars({ brand: '#1f4e79', surface: 'light', palette: 'madera' })['--cp-link']).toBe('#1f4e79')
  })
})

describe('migration of pages saved before type and palette', () => {
  it('reads old pages as the default type and palette; a dark page as Noche', () => {
    const old = [
      { id: 'cp_a', name: 'A', slug: 'a', brand: '#c2410c', surface: 'light', blocks: ['models'] },
      { id: 'cp_b', name: 'B', slug: 'b', brand: '#c2410c', surface: 'dark', blocks: ['models'] },
    ]
    const [a, b] = parsePages(JSON.stringify(old))
    expect(a).toMatchObject({ type: 'precise', palette: 'hormigon', surface: 'light', brand: '#c2410c' })
    expect(b).toMatchObject({ type: 'precise', palette: 'noche', surface: 'dark' })
  })
  it('keeps a valid choice and drops an unknown one', () => {
    expect(sanitizePage({ id: 'a', slug: 'a', type: 'editorial', palette: 'bosque' })).toMatchObject({ type: 'editorial', palette: 'bosque', surface: 'light' })
    expect(sanitizePage({ id: 'a', slug: 'a', type: 'comic', palette: 'neon' })).toMatchObject({ type: 'precise', palette: 'hormigon' })
  })
  it('new pages start on the default and use the palette accent', () => {
    expect(newPage('A', [], '2026-12-22T00:00:00Z', 'cp_a')).toMatchObject({ type: 'precise', palette: 'hormigon', brand: '' })
  })
  it('mail defaults match the client page', () => {
    expect(PAIRINGS.editorial.type).toBe('precise')
    expect(palette('light', '').paper).toBe(PALETTES.hormigon.card)
  })
})

describe('type system', () => {
  it('five steps on one ratio, body 16–18px, measure 65ch', () => {
    expect(TYPE_SCALE.steps).toHaveLength(5)
    const px = TYPE_SCALE.steps.map((s) => parseFloat(s) * 16)
    expect(px[0]).toBeGreaterThanOrEqual(16); expect(px[0]).toBeLessThanOrEqual(18)
    for (let i = 1; i < 5; i++) expect(px[i] / px[i - 1]).toBeCloseTo(TYPE_SCALE.ratio, 1)
    expect(TYPE_SCALE.lineBody).toBe(1.5)
    expect(TYPE_SCALE.measure).toBe('65ch')
  })
  it('tracking tightens with size and never passes -0.04em', () => {
    for (const t of TYPE_IDS) {
      const tr = TYPE_DIRECTIONS[t].tracking
      for (let i = 1; i < 5; i++) expect(tr[i]).toBeLessThanOrEqual(tr[i - 1])
      expect(Math.min(...tr)).toBeGreaterThanOrEqual(-0.04)
    }
  })
  it('the page stylesheet sets real italics only, tabular figures and balanced headings', () => {
    for (const t of TYPE_IDS) {
      const css = typeCss(t)
      expect(css).toContain('font-synthesis:none')
      expect(css).toContain('text-wrap:balance')
      expect(css).toContain('tabular-nums')
      expect(css).toContain('max-width:65ch')
      expect(css).not.toMatch(/text-transform:\s*uppercase|font-variant:\s*small-caps/)
      expect(css).not.toMatch(/googleapis|gstatic|fontshare/)
    }
  })
  it('mail sizes: five steps plus a small one, line heights in px', () => {
    expect(Object.keys(TYPE)).toHaveLength(6)
    for (const v of Object.values(TYPE)) expect(v).toMatch(/^\d+px\/\d+px$/)
  })
  it('every font file is self-hosted, and a direction stays light for latin text', () => {
    for (const t of TYPE_IDS) {
      const files = fontFiles(t)
      for (const f of files) expect(existsSync(resolve(ROOT, 'public/fonts/cp', f)), f).toBe(true)
      const latin = files.filter((f) => f.endsWith('-latin.woff2')).reduce((n, f) => n + statSync(resolve(ROOT, 'public/fonts/cp', f)).size, 0)
      expect(latin).toBeLessThanOrEqual(120 * 1024)
    }
    expect(fontFaceCss('precise', 'https://x', { upright: true })).not.toContain('italic')
  })
  it('CJK and Thai fall back to the system stack', () => {
    for (const t of TYPE_IDS) expect(TYPE_DIRECTIONS[t].body).toMatch(/PingFang SC|Hiragino/)
    expect(typeCss('precise')).toContain(':lang(ja)')
    expect(typeCss('precise')).toContain(':lang(th)')
  })
})

describe('no overused fonts in client pages or project mail', () => {
  const FILES = [
    'src/lib/client-pages/type.ts', 'src/lib/client-pages/config.ts',
    'src/components/workspace/sections/ClientPageView.tsx', 'src/components/workspace/sections/ClientPages.tsx',
    'src/components/workspace/sections/mail/editorial/tokens.ts', 'src/components/workspace/sections/mail/editorial/render.ts',
    'src/components/workspace/sections/mail/editorial/Studio.tsx', 'src/components/workspace/sections/mail/letter.ts',
  ]
  for (const f of FILES) it(f, () => expect(readFileSync(resolve(ROOT, f), 'utf8')).not.toMatch(BANNED))
  it('generated CSS', () => { for (const t of TYPE_IDS) expect(typeCss(t)).not.toMatch(BANNED) })
})
