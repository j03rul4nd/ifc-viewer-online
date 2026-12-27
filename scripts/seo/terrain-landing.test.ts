import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { COPY, liveHref, render, sitemapBlock, SITEMAP_START } from './generate-terrain-landing'
import { CITIES, CITY_SHOTS } from './terrain-landing/cities'
import { COMPARE, GALLERY, HERO, IMAGE_DIR, LANGS, OG, SLUGS } from './terrain-landing/pages'

const PUBLIC = join(__dirname, '../../public')

describe('terrain landing', () => {
  it('files on disk are what the generator writes', () => {
    for (const l of LANGS) {
      const disk = readFileSync(join(PUBLIC, SLUGS[l], 'index.html'), 'utf8').replace(/\r\n/g, '\n')
      expect(disk, l).toBe(render(l).replace(/\r\n/g, '\n'))
    }
  }, 60_000)

  it('titles, descriptions and the gallery fit', () => {
    for (const l of LANGS) {
      const c = COPY[l]
      expect(c.title.length, l).toBeLessThanOrEqual(60)
      expect(c.desc.length, l).toBeLessThanOrEqual(160)
      expect(c.gallery.shots.length, l).toBe(GALLERY.length)
      expect(c.features.items.length, l).toBe(COPY.en.features.items.length)
      expect(c.faq.length, l).toBe(COPY.en.faq.length)
    }
  })

  it('every picture exists with its webp renditions', () => {
    for (const s of [HERO, ...CITY_SHOTS, ...COMPARE, ...GALLERY, OG]) {
      expect(existsSync(join(PUBLIC, IMAGE_DIR, `${s.file}.jpg`)), s.file).toBe(true)
      for (const w of s.webp) expect(existsSync(join(PUBLIC, IMAGE_DIR, `${s.file}-${w}.webp`)), `${s.file}-${w}`).toBe(true)
    }
  })

  it('the city pictures say the same in every language, and their links open models that ship', () => {
    for (const l of LANGS) {
      expect(CITIES[l].shots.length, l).toBe(CITY_SHOTS.length)
      for (const s of CITIES[l].shots) expect(s.alt.length > 20 && s.cap.length > 5, `${l}: ${s.cap}`).toBe(true)
    }
    for (const s of CITY_SHOTS) if (s.live) {
      const scene = /scene=([^&]+)/.exec(s.live)?.[1]
      const models = scene
        ? (JSON.parse(readFileSync(join(PUBLIC, scene), 'utf8')) as { models: { url: string }[] }).models.map((m) => m.url)
        : [/model=([^&]+)/.exec(s.live)![1]]
      expect(models.length, s.file).toBeGreaterThan(0)
      for (const m of models) expect(existsSync(join(PUBLIC, m)), `${s.file}: ${m}`).toBe(true)
    }
  })

  it('the live scene opens a model that ships with the site', () => {
    const model = /model=([^&]+)/.exec(liveHref('en'))![1]
    expect(existsSync(join(PUBLIC, model))).toBe(true)
  })

  it('the sitemap carries every language', () => {
    const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n')
    expect(xml).toContain(SITEMAP_START)
    expect(xml).toContain(sitemapBlock())
  })

  it('names no assistant or model vendor', () => {
    for (const l of LANGS) expect(render(l)).not.toMatch(/\b(AI|IA|Claude|Anthropic|ChatGPT|GPT)\b/)
  })
})
