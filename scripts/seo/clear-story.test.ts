import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { CLEAR_STORY, STORY_STEPS, storySection, storySrc, type StoryLang } from './clear-story'
import { PRICING_LANGS } from '../../src/lib/pricing/pricing-paths'

const PUBLIC = join(process.cwd(), 'public')
describe('one problem, from start to finish', () => {
  it('is told in the ten languages, each in its own words and with its own pictures', () => {
    expect(Object.keys(CLEAR_STORY).sort()).toEqual([...PRICING_LANGS].sort())
    for (const l of PRICING_LANGS as readonly StoryLang[]) for (const id of STORY_STEPS) {
      const s = CLEAR_STORY[l].steps[id]
      if (l !== 'en') for (const k of ['h', 'p', 'alt'] as const) expect(s[k], `${l} ${id} ${k}`).not.toBe(CLEAR_STORY.en.steps[id][k])
      for (const f of [storySrc(id, l), storySrc(id, l).replace(/\.jpg$/, '.webp')]) expect(existsSync(join(PUBLIC, f)), f).toBe(true)
    }
  })
  it('says what it does without the words of the trade', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l).replace(/<[^>]+>/g, ' '), l).not.toMatch(/\b(IFC|IDS|BCF|BIM|CDE|MEP|ISO|LOD|GUID|Pset|Health Score)\b/)
  })
  it('says that the screens are of what is still to come', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l)).toContain(CLEAR_STORY[l].note)
  })
})
