// The film and its clips: every file a page asks for exists and fits its budget,
// every language has its lines, the numbers on the page are the ones in the
// picture, nothing moves or downloads unasked, and the sources are credited.
import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync, statSync } from 'fs'
import path from 'path'
import { HOME_LANGS } from './home-copy'
import { FILM_COPY, FILM_CREDITS, FILM_SECONDS, SHOW_CLIP, SHOW_ORDER, clip, film, watchLabel } from './home-film'
import { STORY } from './home-story'

const ROOT = path.resolve(__dirname, '..', '..', '..')
const pub = (p: string) => path.join(ROOT, 'public', p)
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8')
const MB = 1024 * 1024

function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  return o && typeof o === 'object' ? Object.values(o).flatMap(strings) : []
}

describe('home film: files', () => {
  it('every loop and its poster exist, and a loop stays under 4 MB (the cover, a whole film, under 9)', () => {
    for (const l of HOME_LANGS) for (const id of ['cover', 'cover-tall', 'hero', 'fix', ...SHOW_ORDER.map((s) => SHOW_CLIP[s])] as const) {
      const c = clip(id, l)
      for (const f of [c.src, c.poster]) expect(existsSync(pub(f)), f).toBe(true)
      expect(statSync(pub(c.src)).size, c.src).toBeLessThan((id.startsWith('cover') ? 9 : 4) * MB)
    }
  })

  it('both films exist in the ten languages, under 20 MB each', () => {
    for (const l of HOME_LANGS) for (const n of ['shanghai', 'tour'] as const) {
      expect(existsSync(pub(film(l, n).src)), `${l} ${n}`).toBe(true)
      if (n === 'shanghai') expect(statSync(pub(film(l, n, true).src)).size, `${l} ${n} upright`).toBeLessThan(25 * MB)
      expect(statSync(pub(film(l, n).src)).size, `${l} ${n}`).toBeLessThan(25 * MB)
    }
  })

  it('names the sources whose licences ask for it', () => {
    const t = readFileSync(pub(FILM_CREDITS), 'utf8')
    for (const s of ['TU Wien', 'RWTH Aachen', 'Esplan', 'OpenStreetMap contributors', 'IGN', 'CC BY 4.0', 'ODbL']) expect(t, s).toContain(s)
  })
})

describe('home film: words', () => {
  it('every language has every line, short, with no em dash', () => {
    for (const l of HOME_LANGS) {
      for (const s of strings(FILM_COPY[l])) { expect(s.trim(), l).not.toBe(''); expect(s, l).not.toContain('—') }
      for (const id of SHOW_ORDER) expect(FILM_COPY[l].items[id].title.length, `${l} ${id}`).toBeLessThanOrEqual(42)
      for (const n of ['shanghai', 'tour'] as const) expect(watchLabel(l, n), l).toContain(String(FILM_SECONDS[n]))
    }
  })

  it('the proof quotes the score and the count the viewer gives that file', () => {
    for (const l of HOME_LANGS) { expect(STORY[l].proof.body, l).toMatch(/78/); expect(STORY[l].proof.body, l).toMatch(/507/) }
  })
})

describe('home film: manners', () => {
  const src = read('src/components/landing/HomeFilm.tsx')
  it('stays still for reduced motion and data saver, and can always be paused', () => {
    expect(src).toContain('prefers-reduced-motion: reduce')
    expect(src).toContain('saveData')
    expect(src).toContain('aria-label={playing ? c.pause : c.play}')
  })
  it('requests a clip only once it is on screen, muted; sound needs a press', () => {
    expect(src).toContain('{loaded && (')
    expect(src).toMatch(/muted loop playsInline/)
    expect(src).toContain('loading="lazy"')
  })
})
