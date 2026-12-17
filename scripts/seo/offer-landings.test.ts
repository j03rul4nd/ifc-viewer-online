// The paid-direction pages (scripts/seo/generate-offer-landings.ts) are in sync
// with their generator, say the same thing in every language, link only to
// pages that exist and send the funnel events the business docs measure.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import {
  captionsSrc, COPY, demoHref, page, pagePath, posterSrc, render, stepSrc, videoSrc, vtt, SITEMAP_START,
} from './generate-offer-landings'
import { LANGS, OFFERS, PRICE, SLUGS, video } from './offer-landings/pages'
import type { Lang, Offer } from './offer-landings/types'
import { SLUGS as SOLUTION_SLUGS } from './solution-landings/pages'
import { DETAILS } from './offer-landings/details'

const ROOT = resolve(__dirname, '../..')
const PUBLIC = join(ROOT, 'public')
// Compare line endings out: a CRLF checkout (core.autocrlf) must not fail the guard.
const lf = (s: string) => s.replace(/\r\n/g, '\n')
const file = (o: Offer, l: Lang) => join(PUBLIC, SLUGS[o][l], 'index.html')
const each = (fn: (o: Offer, l: Lang) => void) => { for (const o of OFFERS) for (const l of LANGS) fn(o, l) }

/** Same keys and array lengths, recursively. */
function shape(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(shape)
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, shape(x)]))
  return typeof v
}

describe('offer landings: copy', () => {
  it('every language has the shape of English', () => {
    for (const l of LANGS) expect(shape(COPY[l]), l).toEqual(shape(COPY.en))
  })
  it('titles and descriptions fit search results', () => {
    each((o, l) => {
      const p = page(o, l)
      expect([...p.title].length, `${o}/${l} title`).toBeLessThanOrEqual(60)
      expect([...p.desc].length, `${o}/${l} desc`).toBeLessThanOrEqual(160)
    })
  })
  it('never mentions artificial intelligence', () => {
    for (const l of LANGS) expect(JSON.stringify(COPY[l]), l).not.toMatch(/\bAI\b|\bIA\b|\bKI\b|[Aa]rtificial|[Kk]ünstlich|人工智能|人工知能|ปัญญาประดิษฐ์/)
  })
  it('quotes the D-370 prices', () => {
    for (const l of LANGS) {
      const d = JSON.stringify(page('delivery', l).price), r = JSON.stringify(page('report', l).price)
      expect(d, l).toContain(String(PRICE.project))
      expect(d, l).toContain(String(PRICE.projectAnnual))
      expect(r, l).toContain(String(PRICE.report))
      expect(r, l).toContain(String(PRICE.pack5))
    }
  })
  it('the slugs do not reuse the buyer pages or each other', () => {
    const all = OFFERS.flatMap((o) => LANGS.map((l) => SLUGS[o][l]))
    expect(new Set(all).size).toBe(all.length)
    for (const l of LANGS) for (const s of ['contractors', 'engineering'] as const) expect(all).not.toContain(SOLUTION_SLUGS[s][l])
  })
})

describe('offer landings: pages on disk', () => {
  it('public/ is what the generator writes (run npm run seo:offers)', () => {
    each((o, l) => {
      expect(existsSync(file(o, l)), `${o}/${l}`).toBe(true)
      expect(lf(readFileSync(file(o, l), 'utf8')) === lf(render(o, l)), `${o}/${l}`).toBe(true)
      expect(lf(readFileSync(join(PUBLIC, captionsSrc(o, l)), 'utf8')), `${o}/${l} vtt`).toBe(lf(vtt(o, l)))
    })
  })
  it('the video, poster and step pictures exist, and the video never autoplays', () => {
    each((o, l) => {
      for (const f of [videoSrc(o, 'webm', l), posterSrc(o, l), ...[0, 1, 2, 3].flatMap((i) => [stepSrc(o, i, l), stepSrc(o, i, l, true)])]) expect(existsSync(join(PUBLIC, f)), f).toBe(true)
    })
    each((o, l) => {
      const html = readFileSync(file(o, l), 'utf8')
      expect(html).toMatch(/<video controls playsinline preload="none"/)
      expect(html).not.toMatch(/autoplay/)
      expect(html).toContain(`<track kind="captions" src="${captionsSrc(o, l)}" srclang="${l}"`)
    })
  })
  it('captions have one cue per line of the script', () => {
    each((o, l) => {
      expect(vtt(o, l).split('-->').length - 1).toBe(video(o, l).cues.length)
      expect(page(o, l).video.cues.length).toBe(video(o, l).cues.length)
    })
  })
  it('every internal link leads to a page that exists', () => {
    each((o, l) => {
      const html = readFileSync(file(o, l), 'utf8')
      const main = html.slice(html.indexOf('<main>'), html.indexOf('</main>'))
      for (const [, href] of main.matchAll(/href="(\/[^"#?]*)/g)) {
        if (href === '/privacy/' || href.endsWith('.jpg')) continue
        const p = join(PUBLIC, href, 'index.html')
        if (href.match(/pricing/)) continue // written by the pricing generator
        if (href.startsWith('/delivery/')) continue // the delivery-control app route (T-372)
        expect(existsSync(p), `${o}/${l}: ${href}`).toBe(true)
      }
      expect(demoHref(o, l).startsWith('/')).toBe(true)
    })
  })
  it('sends the funnel events and captures email for early access', () => {
    const html = readFileSync(file('delivery', 'en'), 'utf8')
    for (const e of ['landing_viewed', 'demo_video_played', 'roi_calculated', 'cta_clicked', 'email_captured', 'lead_submitted', 'interactive_demo_step']) expect(html, e).toContain(`'${e}'`)
    expect(html).toContain('id="early-access"')
    expect(html).toContain("source='offer:'+D.page+':early_access'")
    expect(html).not.toMatch(/checkout|stripe/i)
  })
  it('only the delivery page has the ROI calculator', () => {
    for (const l of LANGS) {
      expect(readFileSync(file('delivery', l), 'utf8')).toContain('id="roi"')
      expect(readFileSync(file('report', l), 'utf8')).not.toContain('id="roi"')
    }
  })
  it('working-sheet layout: no pill, one FAQ, callouts, spec table, single CTA', () => {
    each((o, l) => {
      const html = readFileSync(file(o, l), 'utf8')
      expect(html).not.toContain('class="badge"')
      expect(html).toContain('class="eyebrow"')
      expect(html.match(/class="qa"/g)?.length, `${o}/${l}`).toBe(1)
      // One set per theme: the light stills are another take.
      for (const t of ['dk', 'lt']) expect(html.match(new RegExp(`class="co ${t}"`, 'g'))?.length, `${o}/${l} ${t}`).toBe(8)
      expect(html).toContain('class="spec"')
      expect(html).not.toContain('class="bottom"')
      expect(html.match(/href="#early-access"/g)?.length).toBe(1)
      expect(html).toContain(`data-cta="${o}_bottom"`)
    })
  })
  it('details copy has the same shape in every language', () => {
    for (const l of LANGS) expect(shape(DETAILS[l]), l).toEqual(shape(DETAILS.en))
  })
  it('is in the sitemap in every language', () => {
    const xml = readFileSync(join(PUBLIC, 'sitemap.xml'), 'utf8')
    expect(xml).toContain(SITEMAP_START)
    each((o, l) => expect(xml).toContain(`<loc>https://www.ifcvieweronline.eu${pagePath(o, l)}</loc>`))
  })
})

describe('offer landings: home link', () => {
  it('the home card links to the same delivery page', async () => {
    const { DELIVERY_SLUG } = await import('../../src/components/landing/home-showcase')
    for (const l of LANGS) expect(DELIVERY_SLUG[l]).toBe(SLUGS.delivery[l])
  })
})
