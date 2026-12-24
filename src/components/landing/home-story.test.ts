import { describe, expect, it } from 'vitest'
import { readFileSync } from 'fs'
import path from 'path'
import { HOME_COPY, HOME_LANGS } from './home-copy'
import { STORY, STORY_ORDER } from './home-story'
import { FILM_COPY } from './home-film'
import { storyFinalHtml, storyHeroHtml, storySectionsHtml } from '../../../scripts/seo/home-story-html'

const ROOT = path.resolve(__dirname, '..', '..', '..')
const read = (p: string) => readFileSync(path.join(ROOT, p), 'utf8')

/** Every string in a copy object. */
function strings(o: unknown): string[] {
  if (typeof o === 'string') return [o]
  if (Array.isArray(o)) return o.flatMap(strings)
  if (o && typeof o === 'object') return Object.values(o).flatMap(strings)
  return []
}

describe('home story copy', () => {
  it('every language has every line written', () => {
    for (const l of HOME_LANGS) for (const s of strings(STORY[l])) expect(s.trim(), l).not.toBe('')
    for (const l of HOME_LANGS) expect(STORY[l].how.steps, l).toHaveLength(3)
  })

  it('reads like a person wrote it: no buzzwords, no em dash, no emoji', () => {
    const buzz = /\b(seamless(ly)?|unlock|empower|revolutioni[sz]e|streamline|cutting-edge|game-chang|next-gen|supercharge|leverage)\b/i
    for (const l of HOME_LANGS) for (const s of [...strings(STORY[l]), HOME_COPY[l].kicker, HOME_COPY[l].promise]) {
      expect(s, l).not.toMatch(buzz)
      expect(s, l).not.toContain('—')
      expect(s, l).not.toMatch(/\p{Extended_Pictographic}/u)
    }
  })

  it('states the product facts the page is built on', () => {
    for (const l of HOME_LANGS) {
      const c = STORY[l]
      expect(c.how.steps[1].body, l).toContain('45')
      expect(c.facts, l).toMatch(/IFC2x3.*IFC4.*IFC4\.3/)
    }
  })

  it('the opening promise fits one line on a desktop', () => {
    for (const l of HOME_LANGS) expect(HOME_COPY[l].promise.length, l).toBeLessThanOrEqual(40)
  })

  it('the static first paint says the same, in the same order', () => {
    for (const l of HOME_LANGS) {
      const html = storyHeroHtml(l) + storySectionsHtml(l) + storyFinalHtml(l)
      const c = STORY[l]
      const at = [c.proof.title, FILM_COPY[l].onCity.title, FILM_COPY[l].title, c.how.title, c.jobs.title, FILM_COPY[l].tour, c.trust.title, c.paid.title, c.final.title]
        .map((t) => html.indexOf(t.replace(/&/g, '&amp;').replace(/"/g, '&quot;')))
      expect(at.every((n) => n >= 0), l).toBe(true)
      expect([...at].sort((a, b) => a - b), l).toEqual(at)
    }
  })

  it('every story section reports when it is seen', () => {
    const src = read('src/components/Landing.tsx') + read('src/components/landing/HomeStory.tsx') + read('src/components/landing/HomeFilm.tsx') + read('src/components/landing/HomeOpen.tsx')
    for (const id of STORY_ORDER) expect(src, id).toContain(`[SECTION_ATTR]: '${id}'`)
    expect(read('src/components/Landing.tsx')).toContain('observeSections(')
  })

  it('the hero has one filled button per breakpoint', () => {
    const src = read('src/components/Landing.tsx')
    const hero = src.slice(src.indexOf('<header'), src.indexOf('</header>'))
    const filled = hero.match(/bg-\[var\(--accent\)\]/g) ?? []
    expect(filled).toHaveLength(2) // sm:hidden sample + hidden sm:inline-flex open
  })
})
