// T-951: the Blender story clip in the proof section of /pricing/.

import { existsSync, statSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { JSDOM } from 'jsdom'
import { PRICING_LANGS } from '../../src/lib/pricing/pricing-paths'
import { renderPricingPage, STORY_CLIP } from './generate-pricing-pages'
import { FUNNEL_COPY } from './pricing/funnel-copy'

const file = (p: string) => path.join(process.cwd(), 'public', p)

describe('pricing story clip', () => {
  it('ships both cuts with posters, each mp4 under 2.6 MB', () => {
    for (const cut of [STORY_CLIP.wide, STORY_CLIP.tall]) {
      expect(existsSync(file(cut.poster))).toBe(true)
      expect(statSync(file(cut.mp4)).size).toBeLessThan(2.6 * 1024 * 1024)
    }
  })

  it.each(PRICING_LANGS)('%s: lazy, muted, looped clip in the proof section with a localized caption', (lang) => {
    const doc = new JSDOM(renderPricingPage(lang)).window.document
    const v = doc.querySelector('#story video[data-clip]') as HTMLVideoElement
    expect(v).not.toBeNull()
    for (const a of ['muted', 'loop', 'playsinline']) expect(v.hasAttribute(a)).toBe(true)
    expect(v.hasAttribute('autoplay')).toBe(false)
    expect(v.getAttribute('src')).toBeNull()
    expect(v.getAttribute('preload')).toBe('none')
    expect(v.getAttribute('poster')).toBe(STORY_CLIP.wide.poster)
    expect(v.getAttribute('data-tall')).toBe(STORY_CLIP.tall.mp4)
    const cap = FUNNEL_COPY[lang].clip
    expect(cap).toMatch(/Hotel Vela/)
    expect(doc.querySelector('#story .story-clip figcaption')?.textContent).toBe(cap)
    expect(v.getAttribute('aria-label')).toBe(cap)
  })

  it('page script respects prefers-reduced-motion before loading the clip', () => {
    const html = renderPricingPage('en')
    const i = html.indexOf('video[data-clip]', html.indexOf('<script>'))
    expect(i).toBeGreaterThan(0)
    expect(html.slice(i, i + 600)).toMatch(/prefers-reduced-motion: reduce\)'\)\.matches[^;]*return/)
  })
})
