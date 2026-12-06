import { describe, expect, it } from 'vitest'
import { clipPrism, project, renderPrisms, type Prism } from './iso-render'
import { overlap } from './geometry'
import { buildScene, type SceneId } from './scenes'
import { explainerCss, explainerFigure, explainerFragment, explainerSvgFile } from './figure'
import { VARIANTS } from './variants'
import { BLOG_SCENES } from './build-explainers'
import { ISO_STRINGS } from './strings'
import { ALL_BLOG_POSTS } from '../../src/lib/blog-posts'
import { unrole } from './stories'
import { createHash } from 'node:crypto'

const ALL = ['clash', 'ids', 'bcf', 'flow', ...VARIANTS] as SceneId[]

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

// sha256 (16 hex) of the still drawing of every scene before the stories were
// added: the roles and ghosts the stories add must leave exactly this picture.
const STILL: Record<string, string> = {
  clash: 'e46657139d6a0fab', ids: '9c7eecdf2e313726', bcf: 'bf8e550c760352c4', flow: '430608b5672a931b',
  'clash-void': 'aa7b5e0ca64e3859', 'clash-reroute': '5f3f29d85cb53f4a', 'clash-layers': 'e24a5cada70a94ed',
  'ids-sieve': '88409a816fb832b7', 'ids-inspector': '11ed9e3a3d1f488c', 'ids-heatmap': '58bfffc0032361e2',
  'bcf-viewpoints': '1bbe52fc7bffbd91', 'bcf-lifecycle': 'b436d960aa7e783d', 'bcf-roundtrip': 'e91b4c570786e855',
  'flow-versions': 'da75b63aa6fbc9a3', 'flow-gate': 'a31ea51acc38b952',
}
const sha = (s: string) => createHash('sha256').update(s).digest('hex').slice(0, 16)

describe('motion', () => {
  const css = explainerCss()
  const open = '@media (prefers-reduced-motion:no-preference){'
  /** The story <style> of a figure, split into what plays with motion and the rest. */
  const storyOf = (fig: string) => {
    const st = /<style>([\s\S]*?)<\/style>/.exec(fig)?.[1] ?? ''
    const a = st.indexOf(open)
    let depth = 0, b = a + open.length - 1
    for (; b < st.length; b++) { if (st[b] === '{') depth++; else if (st[b] === '}' && --depth === 0) break }
    return { st, inside: st.slice(a, b + 1), outside: st.slice(0, a) + st.slice(b + 1) }
  }
  it('the shared sheet holds keyframes and the controls, no timeline', () => {
    expect(css).not.toMatch(/animation\s*:/)
    expect(css).toContain('@media (prefers-reduced-motion:reduce){.isx-ctl{display:none}}')
  })
  it('animates opacity, translate, scale, dash offset and a counter only, never transform', () => {
    const all = css + ALL.map((id) => storyOf(explainerFigure(id)).st).join('')
    const frames = all.match(/@keyframes [^{]+\{(?:[^{}]*\{[^}]*\})+\}/g) ?? []
    expect(frames.length).toBeGreaterThanOrEqual(10)
    for (const f of frames) {
      expect(f).not.toMatch(/transform\s*:/)
      for (const [, prop] of f.matchAll(/[{;]\s*([a-z-]+)\s*:/g)) expect(['opacity', 'translate', 'scale', 'stroke-dasharray', 'stroke-dashoffset', '--isx-n']).toContain(prop)
    }
  })
  for (const id of ALL) {
    it(`${id}: its own story, behind no-preference, 6-10 s, still picture unchanged`, () => {
      const s = buildScene(id)
      const fig = explainerFigure(id).replace(/<script>[\s\S]*?<\/script>/g, '')
      expect(s.story, id).toBeTruthy()
      const { inside, outside } = storyOf(fig)
      expect(inside).toMatch(/animation:/)
      expect(outside).not.toMatch(/animation\s*:/)
      // each beat scoped to this figure, playing only while the player sets .isx-on
      for (const sel of inside.slice(open.length).match(/[^{}]+(?=\{)/g) ?? []) for (const one of sel.split(',')) expect(one.trim().startsWith(`.isx-on.isx-s-${id} `), one).toBe(true)
      const ends = [...inside.matchAll(/animation:\S+ ([\d.]+)s \S+ ([\d.]+)s/g)].map((m) => Number(m[1]) + Number(m[2]))
      const len = Math.max(...ends)
      expect(len, id).toBeGreaterThanOrEqual(6)
      expect(len, id).toBeLessThanOrEqual(10.5)
      // the still drawing (reduced motion, no script, .svg files) is the picture before the stories
      expect(sha((s.steps ? s.steps.map((x) => unrole(x.drawing.body)) : [unrole(s.drawing.body)]).join('\n')), id).toBe(STILL[id])
      expect(explainerSvgFile(id)).not.toMatch(/r-ghost|class="[^"]*\br-|<script|animation/)
      expect(fig).not.toMatch(/class="[^"]*isx-on/)
      expect(fig).toMatch(/<button type="button" data-isx-act="replay" aria-label="Replay">/)
      expect(fig).toMatch(/data-isx-act="toggle" aria-pressed="false" aria-label="Pause"/)
    })
  }
  it('unrole drops roles, empty wrappers and ghosts only', () => {
    expect(unrole('<g class="fc"><path class="d0 r-duct" d="M0 0"/><g class="r-h"><circle r="1"/></g><g class="r-ghost"><g><path/></g></g></g>')).toBe('<g class="fc"><path class="d0" d="M0 0"/><circle r="1"/></g>')
  })
})
