import { describe, expect, it } from 'vitest'
import { clipPrism, project, renderPrisms, type Prism } from './iso-render'
import { overlap } from './geometry'
import { buildScene, type SceneId } from './scenes'
import { explainerCss, explainerFigure, explainerFragment, explainerSvgFile } from './figure'
import { VARIANTS } from './variants'
import { BLOG_SCENES } from './build-explainers'
import { ISO_STRINGS } from './strings'
import { ALL_BLOG_POSTS } from '../../src/lib/blog-posts'

const box = (x: number, y: number, w: number, d: number, z0: number, z1: number, mat = 'w'): Prism => ({
  pts: [[x, y], [x + w, y], [x + w, y + d], [x, y + d]], z0, z1, mat,
})

describe('projection', () => {
  it('puts higher points higher on screen and nearer the camera', () => {
    const v = { az: -78, el: 33 }
    const a = project([0, 0, 0], v), b = project([0, 0, 3], v)
    expect(b.y).toBeLessThan(a.y)
    expect(b.d).toBeLessThan(a.d)
  })
})

describe('renderPrisms', () => {
  it('is deterministic, draws top + two sides of a box and no NaN', () => {
    const r1 = renderPrisms([box(0, 0, 2, 1, 0, 1)], { az: 30, el: 30 }, 10)
    const r2 = renderPrisms([box(0, 0, 2, 1, 0, 1)], { az: 30, el: 30 }, 10)
    expect(r1.svg).toBe(r2.svg)
    expect(r1.faces).toBe(3)
    expect(r1.svg).not.toMatch(/NaN|Infinity/)
    expect(r1.svg).toMatch(/class="w0"/)
  })
  it('handles either winding the same way', () => {
    const p = box(0, 0, 1, 1, 0, 1)
    const rev = { ...p, pts: [...p.pts].reverse() }
    expect(renderPrisms([rev], { az: 20, el: 30 }).faces).toBe(3)
  })
})

describe('clipPrism', () => {
  it('cuts a box in half and marks the cut face', () => {
    const c = clipPrism(box(0, 0, 2, 2, 0, 1), 1, 0, 1)!
    expect(Math.max(...c.pts.map((p) => p[0]))).toBeCloseTo(1)
    expect(c.cutEdges!.length).toBe(1)
    expect(clipPrism(box(0, 0, 2, 2, 0, 1), 1, 0, -1)).toBeNull()
  })
  it('measures overlap depth', () => {
    expect(overlap(box(0, 0, 2, 2, 0, 1), box(1.5, 0, 2, 2, 0, 1))).toBeCloseTo(0.5)
    expect(overlap(box(0, 0, 1, 1, 0, 1), box(2, 0, 1, 1, 0, 1))).toBe(0)
  })
})

describe('scenes', () => {
  for (const id of ['clash', 'ids', 'bcf', 'flow', ...VARIANTS] as SceneId[]) {
    it(`${id}: valid viewBox, no NaN, small enough`, () => {
      const s = buildScene(id)
      const vb = s.drawing.viewBox
      expect(vb.every(Number.isFinite)).toBe(true)
      expect(vb[2]).toBeGreaterThan(100)
      expect(vb[3]).toBeGreaterThan(100)
      const fig = explainerFigure(id)
      const file = explainerSvgFile(id)
      expect(fig + file).not.toMatch(/NaN|undefined|Infinity/)
      expect(file).toMatch(/<title id=/)
      expect(fig.length).toBeLessThan(60_000)
      expect(file.length).toBeLessThan(80_000)
    })
  }
  it('clash scene finds real duct × beam overlaps', () => {
    const s = buildScene('clash')
    expect(s.legend.find((l) => l.mat === 'F')!.count).toBeGreaterThan(0)
  })
  it('every variant renders in every language with its own words', () => {
    for (const id of VARIANTS) {
      const en = buildScene(id, 'en')
      for (const lang of Object.keys(ISO_STRINGS)) {
        const s = buildScene(id, lang)
        const html = explainerFragment(id, lang)
        expect(html, `${id}/${lang}`).not.toMatch(/NaN|undefined|Infinity|\{[a-z0-9]+\}/)
        if (lang !== 'en') expect(s.title, `${id}/${lang}`).not.toBe(en.title)
      }
    }
  })
  it('the blog fragments carry no literal colour', () => {
    for (const id of BLOG_SCENES) expect(explainerFragment(id)).not.toMatch(/#[0-9a-f]{3,8}|rgba?\(/i)
  })
})

describe('explainers in the blog', () => {
  const used = ALL_BLOG_POSTS.flatMap((p) => p.content.filter((b) => b.type === 'explainer').map((b) => ({ slug: p.slug, scene: (b as { scene: string }).scene })))
  it('use scenes that have blog fragments', () => {
    expect(used.length).toBeGreaterThanOrEqual(9)
    for (const u of used) expect(BLOG_SCENES, u.slug).toContain(u.scene)
  })
  it('never repeat a picture across posts', () => {
    const scenes = used.map((u) => u.scene)
    expect(new Set(scenes).size).toBe(scenes.length)
  })
})

describe('motion', () => {
  const css = explainerCss()
  const open = '@media (prefers-reduced-motion:no-preference){'
  it('animates only behind prefers-reduced-motion: no-preference', () => {
    const a = css.indexOf(open), b = css.indexOf('}@keyframes isx-rise', a)
    expect(a).toBeGreaterThan(0)
    const outside = css.slice(0, a) + css.slice(b + 1)
    expect(outside).not.toMatch(/animation\s*:/)
    expect(css).toContain('@media (prefers-reduced-motion:reduce){.isx-ctl{display:none}}')
  })
  it('animates opacity, translate and scale only, never transform', () => {
    const frames = css.match(/@keyframes [^{]+\{(?:[^{}]*\{[^}]*\})+\}/g) ?? []
    expect(frames.length).toBeGreaterThanOrEqual(3)
    for (const f of frames) expect(f).not.toMatch(/transform\s*:/)
  })
  for (const id of ['clash', 'ids', 'bcf', 'flow', ...VARIANTS] as SceneId[]) {
    it(`${id}: the static render is the end state, with keyboard controls`, () => {
      const s = buildScene(id)
      const fig = explainerFigure(id).replace(/<script>[\s\S]*?<\/script>/g, '')
      // the drawing markup is untouched: motion lives in CSS keyed on .isx-on
      for (const d of s.steps ? s.steps.map((x) => x.drawing) : [s.drawing]) expect(fig).toContain(d.body)
      expect(fig).not.toContain('isx-on')
      expect(fig).toMatch(/<button type="button" data-isx-act="replay" aria-label="Replay">/)
      expect(fig).toMatch(/data-isx-act="toggle" aria-pressed="false" aria-label="Pause"/)
      expect(explainerSvgFile(id)).not.toMatch(/isx-rise|<script/)
    })
  }
})
