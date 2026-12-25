// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { existsSync, statSync } from 'node:fs'
// @ts-expect-error plain script module
import { FIGURES } from './figures.mjs'
// @ts-expect-error plain script module
import { openIfc, readElements } from './ifc-geometry.mjs'
import captions from './captions.json'

/** Pictures of a tool landing have their files and words there (scripts/seo/landing-pictures.test.ts). */
const BLOG = FIGURES.filter((f: { landing?: unknown }) => !f.landing)
const LANGS = ['en', 'es', 'de', 'fr', 'pt', 'it', 'ca', 'zh', 'ja', 'th']

const figure = (slug: string) => FIGURES.find((f: { slug: string }) => f.slug === slug)
const facts = async (slug: string) => {
  const fig = figure(slug), ifc = await openIfc([fig.model].flat()[0])
  return fig.facts(ifc, readElements(ifc))
}

describe('explainer figures', () => {
  it('the hotel has 274 walls and none has a FireRating, own or from its type', async () => {
    expect(await facts('ifc-walls-missing-fire-rating')).toEqual({ walls: 274, rated: 0 })
  }, 60_000)

  it('the steel hall weighs 32.8 t and 81 pieces have no weight', async () => {
    const f = await facts('steel-tonnage-by-profile')
    expect(f.total).toBeCloseTo(32763.8, 0)
    expect(f.unweighed).toBe(81)
    const row = (p: string) => [f.profiles[p].n, +(f.profiles[p].kg / 1000).toFixed(1)]
    expect(['IPE400', 'HEA300', 'IPE160', 'UPE160'].map(row)).toEqual([[18, 14.4], [18, 9.5], [64, 5.1], [32, 2.7]])
  }, 60_000)

  it('65 of the 298 Vienna walls are called Wand-003', async () => {
    const fig = figure('ifc-walls-same-name'), ifc = await openIfc(fig.model)
    expect(fig.facts(ifc).walls).toBe(65)
    expect(ifc.all('IFCWALL', true)).toHaveLength(298)
  }, 60_000)

  it('every figure has words, alt and caption in the ten languages', () => {
    for (const f of FIGURES) {
      expect(Object.keys(f.text).sort(), f.slug).toEqual([...LANGS].sort())
      if (f.landing) continue
      const c = (captions as Record<string, { alt: Record<string, string>; caption: Record<string, string>; credit: string | null }>)[f.slug]
      for (const l of LANGS) { expect(c.alt[l], `${f.slug} ${l}`).toBeTruthy(); expect(c.caption[l], `${f.slug} ${l}`).toBeTruthy() }
      expect(!!c.credit, f.slug).toBe(!!f.credit)
    }
  })

  it.each(BLOG.map((f: { slug: string }) => f.slug))('%s has its files, each within 200 KB', (slug) => {
    for (const lang of LANGS) for (const ext of ['.jpg', '.webp', '-800.webp']) {
      const file = `public/blog/images/${slug}${lang === 'en' ? '' : `-${lang}`}${ext}`
      expect(existsSync(file), file).toBe(true)
      expect(statSync(file).size, file).toBeLessThanOrEqual(200 * 1024)
    }
  })
})
