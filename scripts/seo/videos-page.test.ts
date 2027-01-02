import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { LANGS, SITEMAP_START, render, sitemapBlock, updateLlms, updateSitemap } from './generate-videos-page'
import { SLUGS } from './core-landings/pages'
import { NOT_YET } from './not-yet'
import {
  FEATURED, REPLACED, LANDING_PATHS, VIDEOS_COPY, allClips, clipHref, clipIds, clipLine, videoClip, videosPath,
} from '../../src/lib/videos/videos-page'
import { EVERY_BLOG_POST } from '../../src/lib/blog-i18n'
import manifest from '../../public/media/launch/manifest.json'

const PUBLIC = join(__dirname, '../../public')

function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  if (o && typeof o === 'object') return Object.values(o).flatMap(strings)
  return []
}

describe('videos page', () => {
  it('files on disk are what the generator writes', () => {
    for (const l of LANGS) {
      const disk = readFileSync(join(PUBLIC, videosPath(l), 'index.html'), 'utf8').replace(/\r\n/g, '\n')
      expect(disk, l).toBe(render(l).replace(/\r\n/g, '\n'))
    }
  }, 60_000)

  it('has one slug per language and hreflang for all ten', () => {
    expect(videosPath('en')).toBe('/videos/')
    expect(videosPath('es')).toBe('/es/videos/')
    expect(videosPath('it')).toBe('/it/video/')
    expect(videosPath('xx')).toBe('/videos/')
    for (const l of LANGS) {
      const html = render(l)
      for (const x of LANGS) expect(html, `${l} → ${x}`).toContain(`hreflang="${x}" href="https://www.ifcvieweronline.eu${videosPath(x)}"`)
      expect(html).toContain('hreflang="x-default" href="https://www.ifcvieweronline.eu/videos/"')
      expect(html).toContain(`<link rel="canonical" href="https://www.ifcvieweronline.eu${videosPath(l)}" />`)
    }
  })

  it('is driven by the manifest: every clip id shows, film first, every file exists', () => {
    const every = [...new Set((manifest as { videos: { id: string }[] }).videos.map((v) => v.id))]
    // An older film leaves the page only when one that takes its place is there.
    const ids = every.filter((id) => !REPLACED[id]?.some((by) => every.includes(by)))
    expect(clipIds().sort()).toEqual(ids.sort())
    expect(clipIds()[0]).toBe(FEATURED)
    for (const l of LANGS) {
      const html = render(l)
      const clips = allClips(l)
      expect(clips.length, l).toBe(ids.length)
      for (const c of clips) {
        expect(html, `${l} ${c.id}`).toContain(`data-clip="${c.id}"`)
        // Some ads are landscape only (the phone layout has no clash tool): no 9:16 link then.
        for (const f of [c.landscape.src, c.landscape.poster, ...(c.vertical ? [c.vertical.src] : [])]) expect(existsSync(join(PUBLIC, f)), f).toBe(true)
        if (c.vertical) {
          const link = html.slice(html.indexOf(`href="${c.vertical.src}" download`)).split('</a>')[0]
          expect(link, `${l} ${c.id}`).toContain(c.vertical.width === 1080 && c.vertical.height === 1350 ? '4:5' : '9:16')
          expect(link).not.toContain('{')
        }
        expect(html).toContain(`href="${clipHref(c.id, l)}"`)
        expect(html).toContain(`"@id": "https://www.ifcvieweronline.eu${videosPath(l)}#${c.id}"`)
      }
      expect(html.indexOf(`data-clip="${FEATURED}"`), l).toBeLessThan(html.indexOf('class="clips"'))
    }
    expect(videoClip('files', 'es')!.landscape.lang).toBe('es')
    expect(videoClip('nope', 'es')).toBeNull()
  })

  it('loads no video up front: preload none with a poster on every <video>', () => {
    for (const l of LANGS) {
      const html = render(l)
      const tags = html.match(/<video [^>]*>/g) ?? []
      expect(tags.length, l).toBe(allClips(l).length)
      for (const t of tags) {
        expect(t).toContain('preload="none"')
        expect(t).toMatch(/poster="\/media\/launch\//)
        expect(t).not.toContain('autoplay')
      }
    }
  })

  it('links each clip to a page that exists in its language', () => {
    for (const [fam, paths] of Object.entries(LANDING_PATHS)) {
      for (const l of LANGS) expect(paths[l], `${fam} ${l}`).toBe(`/${SLUGS[fam as 'cde' | 'workflows' | 'tender'][l]}/`)
    }
    for (const l of LANGS) for (const id of clipIds()) {
      const href = clipHref(id, l)
      expect(href, `${id} ${l}`).toMatch(/^\/[a-z0-9/-]+\/$/)
      // Articles are written at build time, so they are looked up in the blog itself.
      const slug = href.match(/\/blog\/([a-z0-9-]+)\/$/)?.[1]
      if (slug) expect(EVERY_BLOG_POST.some((p) => p.slug === slug && (p.lang ?? 'en') === l), href).toBe(true)
      else expect(existsSync(join(PUBLIC, href, 'index.html')), href).toBe(true)
    }
  })

  it('every language has every line, no em dash, titles and descriptions fit', () => {
    for (const l of LANGS) {
      const c = VIDEOS_COPY[l]
      for (const s of strings(c)) {
        expect(s.trim(), l).not.toBe('')
        expect(s, l).not.toContain('—')
      }
      expect(Object.keys(c.lines).sort(), l).toEqual(Object.keys(VIDEOS_COPY.en.lines).sort())
      expect(c.vertical, l).toContain('{mb}')
      expect(c.vertical, l).toContain('{shape}')
      expect(c.secs, l).toContain('{s}')
      expect(c.title.length, l).toBeLessThanOrEqual(60)
      expect(c.desc.length, l).toBeLessThanOrEqual(160)
      expect(c.bottomP, l).not.toMatch(NOT_YET[l])
      for (const id of clipIds()) expect(clipLine(id, l), `${l} ${id}`).toBeTruthy()
    }
    expect(clipLine('future-clip', 'de')).toBe(VIDEOS_COPY.de.fallback)
  })

  it('states the pages once in the sitemap and llms.txt', () => {
    const sm = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8').replace(/\r\n/g, '\n')
    expect(sm.split(SITEMAP_START).length).toBe(2)
    expect(sm).toContain(sitemapBlock())
    expect(updateSitemap(sm)).toBe(sm)
    const ll = readFileSync(join(PUBLIC, 'llms.txt'), 'utf8').replace(/\r\n/g, '\n')
    expect(ll).toContain('https://www.ifcvieweronline.eu/videos/')
    expect(updateLlms(ll)).toBe(ll)
  })
})
