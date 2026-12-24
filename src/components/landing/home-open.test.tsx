// Pins the four «open an IFC» sections: every language has them, the page and
// the static HTML say the same in the same order, and what they link to exists.
import { describe, expect, it } from 'vitest'
import { renderToStaticMarkup } from 'react-dom/server'
import { existsSync, readFileSync, statSync } from 'fs'
import path from 'path'
import { HOME_LANGS } from './home-copy'
import { guideHref } from './home-guide'
import { STORY, STORY_ORDER } from './home-story'
import { OPEN_COPY, PROGRAMS, SAMPLES, SPEED, SPEED_PUBLISHED, USE_ORDER, num, sampleHref } from './home-open'
import { HOME_IMAGE_DIR, SHOT_IMAGES, SHOWCASE_COPY, SHOT_ORDER, imageIn } from './home-showcase'
import { clip } from './home-film'
import { ProgramsSection, SamplesSection, SpeedSection, UseSection } from './HomeOpen'
import { storySectionsHtml } from '../../../scripts/seo/home-story-html'
import { openSectionsHtml } from '../../../scripts/seo/home-open-html'

const ROOT = path.resolve(__dirname, '..', '..', '..')
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8')
const pub = (p: string) => path.join(ROOT, 'public', p)

function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  return o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []
}
const decode = (s: string) => s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
/** The text of an HTML string, tag by tag, and its headings. */
const texts = (html: string) => decode(html.replace(/<[^>]+>/g, '\n')).split('\n').map((t) => t.trim()).filter(Boolean)
const headings = (html: string) => [...html.matchAll(/<h([23])[^>]*>(.*?)<\/h\1>/g)].map((m) => decode(m[2].replace(/<[^>]+>/g, '')))

const app = (l: string) => renderToStaticMarkup(<><UseSection lang={l} /><ProgramsSection lang={l} /><SamplesSection lang={l} />{SPEED_PUBLISHED && <SpeedSection lang={l} />}</>)
/** The copy that is on the page: all but the opening times while they are off. */
const shown = (l: (typeof HOME_LANGS)[number]) => { const { speed, ...rest } = OPEN_COPY[l]; return SPEED_PUBLISHED ? { ...rest, speed } : rest }

describe('home page: open an IFC', () => {
  it('comes right after the hero, before the score', () => {
    expect(STORY_ORDER.slice(0, SPEED_PUBLISHED ? 6 : 5)).toEqual(['hero', 'use', 'programs', 'samples', ...(SPEED_PUBLISHED ? ['speed'] : []), 'proof'])
    expect(SHOT_ORDER.slice(0, 4)).toEqual(USE_ORDER)
    const src = read('src/components/Landing.tsx')
    const at = ['</header>', '<UseSection', '<ProgramsSection', '<SamplesSection', '<SpeedSection', '<ProofSection'].map((t) => src.indexOf(t))
    expect(at.every((n) => n > 0)).toBe(true)
    expect([...at].sort((a, b) => a - b)).toEqual(at)
  })

  for (const l of HOME_LANGS) {
    it(`${l}: the page and the static HTML say the same, in the same order`, () => {
      const page = app(l), html = openSectionsHtml(l)
      const inPage = headings(page).filter((h) => !SAMPLES.some((s) => OPEN_COPY[l].samples.items[s.id].name === h))
      expect(inPage).toEqual(headings(html))
      const both = (s: string) => { expect(texts(page).join(' '), s).toContain(s); expect(texts(html).join(' '), s).toContain(s) }
      for (const s of strings(shown(l))) if (s !== OPEN_COPY[l].samples.open && !page.includes(`alt="${s.replace(/&/g, '&amp;')}"`)) both(s)
      if (SPEED_PUBLISHED) for (const r of SPEED) { both(r.file); both(num(l, r.elements)); both(num(l, r.seconds, 1)) }
      const story = storySectionsHtml(l)
      if (!SPEED_PUBLISHED) for (const out of [page, story]) {
        expect(out).not.toMatch(/id="speed"|#speed/)
        for (const s of [OPEN_COPY[l].speed.title, OPEN_COPY[l].speed.body, OPEN_COPY[l].speed.machine, 'shanghai-tower.ifc']) expect(decode(out), s).not.toContain(s)
      }
      expect(story.startsWith(html)).toBe(true)
      expect(story.indexOf(`<h2>${STORY[l].proof.title}`)).toBeGreaterThan(0)
    })

    it(`${l}: is written in the page's language, with the button it shows`, () => {
      const c = OPEN_COPY[l]
      if (l !== 'en') expect(c.use.title).not.toBe(OPEN_COPY.en.use.title)
      for (const s of strings(c)) {
        expect(s.trim(), l).not.toBe('')
        expect(s, l).not.toContain('—')
        expect(s, l).not.toMatch(/\p{Extended_Pictographic}/u)
      }
      const button = JSON.parse(read(`src/locales/${l}/landing.json`)).actions.openAnIfc as string
      expect(c.programs.then).toContain(button)
      expect(c.programs.limits).toMatch(/1[.,]5[\s\S]*200/)
      expect(c.programs.intro).toMatch(/\.ifc[\s\S]*\.ifczip/)
    })

    it(`${l}: its links and recordings exist`, () => {
      for (const to of ['examples', 'validator', 'pricing'] as const) expect(existsSync(pub(path.join(guideHref(l, to), 'index.html'))), to).toBe(true)
      for (const c of [clip('drop', l), clip('drop-tall', l)]) {
        for (const f of [c.src, c.poster]) expect(existsSync(pub(f)), f).toBe(true)
        expect(statSync(pub(c.src)).size).toBeLessThan(3_000_000)
      }
      // The part of each capture a phone gets, and the capture in this language.
      for (const id of USE_ORDER) {
        const img = imageIn(SHOT_IMAGES[id], l)
        for (const f of [`${img.file}.jpg`, `${img.file}-phone.webp`]) expect(existsSync(pub(`${HOME_IMAGE_DIR}${f}`)), f).toBe(true)
        expect(img.phone, id).toBe(true)
      }
    })
  }

  it('uses the words people search with', () => {
    const said = (l: 'es' | 'de' | 'fr' | 'pt' | 'it') => strings(OPEN_COPY[l]).join(' ').toLowerCase()
    for (const t of ['ifc-datei öffnen', 'kostenlos', 'online', 'ifc viewer', 'auf deutsch']) expect(said('de'), t).toContain(t)
    for (const t of ['ouvrir un fichier ifc', 'visionneuse ifc', 'lecteur ifc', 'gratuit', 'en ligne', 'logiciel']) expect(said('fr'), t).toContain(t)
    for (const t of ['abrir un archivo ifc', 'visor ifc', 'gratis', 'online', 'programa']) expect(said('es'), t).toContain(t)
    expect(said('pt')).toContain('abrir um ficheiro ifc')
    expect(said('it')).toContain('aprire un file ifc')
  })

  it('names five programs with their version, three steps each', () => {
    expect(PROGRAMS.map((p) => p.id)).toEqual(['revit', 'archicad', 'tekla', 'civil3d', 'allplan'])
    for (const p of PROGRAMS) { expect(p.name).toMatch(/\d/); expect(p.help).toMatch(/^https:\/\/help\./) }
    for (const l of HOME_LANGS) for (const p of PROGRAMS) expect(OPEN_COPY[l].programs.steps[p.id], `${l} ${p.id}`).toHaveLength(3)
  })

  it('states the size each sample really has', () => {
    for (const s of SAMPLES) {
      const bytes = s.files.reduce((n, f) => n + statSync(pub(f)).size, 0)
      expect(Number((bytes / 1048576).toFixed(1)), s.id).toBe(s.mb)
      expect(existsSync(pub(s.thumb)), s.thumb).toBe(true)
    }
    expect(sampleHref('es', 'steel')).toBe('es/?model=/models/steel-demo/steel-hall.ifc')
  })

  it('says each thing once: no capture or heading is repeated further down', () => {
    for (const l of HOME_LANGS) {
      const shots = SHOWCASE_COPY[l].shots
      expect(new Set(SHOT_ORDER.map((id) => shots[id].title)).size, l).toBe(SHOT_ORDER.length)
      const h = headings(storySectionsHtml(l))
      expect(h.filter((t, i) => h.indexOf(t) !== i), l).toEqual([])
    }
  })
})
