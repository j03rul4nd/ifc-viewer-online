// The published /embed/ pages: in step with their sources, with the site's
// chrome, and with a search listing that is not cut.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import path from 'node:path'
import { LANGS, applyChrome, literalColours, renderHeader, renderNextStep } from '../seo/landing-chrome'
import { serpWidth } from '../../src/lib/serp-width'

const PUBLIC = path.resolve(__dirname, '../../public')
const file = (l: string) => path.join(PUBLIC, 'embed', l === 'en' ? '' : l, 'index.html')
const pages = LANGS.map((l) => ({ l, html: readFileSync(file(l), 'utf8').replace(/\r\n/g, '\n') }))

describe('embed builder pages', () => {
  it('ship the same scripts that are tested', () => {
    for (const f of ['embed-core.js', 'builder.js']) {
      expect(readFileSync(path.join(PUBLIC, 'embed', f), 'utf8'), `run npm run build:embed (${f})`).toBe(readFileSync(path.join(__dirname, 'client', f), 'utf8'))
    }
  })
  for (const { l, html } of pages) {
    it(`${l}: current site header and next step, tokens only`, () => {
      expect(html, 'run npm run build:embed').toContain(renderHeader(l))
      expect(html).toContain(renderNextStep(l))
      expect(literalColours(html)).toEqual([])
      expect(applyChrome(html)).toBe(html)
    })
    it(`${l}: listing fits, one h1, every internal link exists`, () => {
      const doc = new DOMParser().parseFromString(html, 'text/html')
      expect(serpWidth(doc.title), doc.title).toBeLessThanOrEqual(60)
      expect(serpWidth(doc.querySelector('meta[name=description]')!.getAttribute('content')!)).toBeLessThanOrEqual(160)
      expect(doc.querySelectorAll('h1')).toHaveLength(1)
      expect(doc.querySelectorAll('link[hreflang]')).toHaveLength(LANGS.length + 1)
      for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) JSON.parse(s.textContent!)
      for (const a of doc.querySelectorAll('main a[href^="/"], footer a[href^="/"]')) {
        const [href, query] = a.getAttribute('href')!.split('?')
        // The footer's demo models open in the app: the model itself must exist.
        const model = new URLSearchParams(query).get('model')
        if (model) for (const m of model.split(',')) if (m.startsWith('/')) expect(existsSync(path.join(PUBLIC, m)), m).toBe(true)
        // Built into dist/ (posts, fix guides, handbook), not in public/; the homes and the legal pages are React's.
        if (/\/(blog|fix|ebook)\//.test(href) || /^\/(?:[a-z]{2}\/|privacy\/|terms\/)?$/.test(href)) continue
        expect(existsSync(path.join(PUBLIC, href, /\.\w+$/.test(href) ? '' : 'index.html')), href).toBe(true)
      }
      for (const img of doc.querySelectorAll('main img')) expect(existsSync(path.join(PUBLIC, img.getAttribute('src')!))).toBe(true)
    })
  }
})
