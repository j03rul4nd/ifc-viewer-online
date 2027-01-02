import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ALL_STEPS, CLEAR_STORY, phoneSrc, storySection, storySrc, type StoryLang } from './clear-story'
import { clearStep, FEATURE_MEDIA, HERO } from './generate-plan-pages'
import { HERO as SECTOR_HERO, STORY } from './solution-landings/pages'
import { FAMILY_SHOTS, SHOTS } from './core-landings/pages'
import { PRICING_LANGS } from '../../src/lib/pricing/pricing-paths'

const PUBLIC = join(process.cwd(), 'public')
describe('one problem, from start to finish', () => {
  it('is told in the ten languages, each in its own words and with its own pictures', () => {
    expect(Object.keys(CLEAR_STORY).sort()).toEqual([...PRICING_LANGS].sort())
    for (const l of PRICING_LANGS as readonly StoryLang[]) for (const id of ALL_STEPS) {
      const s = CLEAR_STORY[l].steps[id]
      if (l !== 'en') for (const k of ['h', 'p', 'alt'] as const) expect(s[k], `${l} ${id} ${k}`).not.toBe(CLEAR_STORY.en.steps[id][k])
      for (const f of [storySrc(id, l), storySrc(id, l).replace(/\.jpg$/, '.webp'), phoneSrc(id, l)]) expect(existsSync(join(PUBLIC, f)), f).toBe(true)
    }
  })
  it('shows no picture twice on a page, nor the same one on two pages for companies', () => {
    const pages = { project: [HERO.project, ...FEATURE_MEDIA.project].map((m) => clearStep(m)!), contractors: [SECTOR_HERO.contractors, ...STORY.contractors], engineering: [SECTOR_HERO.engineering, ...STORY.engineering], ...Object.fromEntries((['cde', 'tender', 'workflows'] as const).map((f) => [f, FAMILY_SHOTS[f].map((id) => SHOTS[id].clear!)])) }
    for (const [name, steps] of Object.entries(pages)) expect(new Set(steps).size, name).toBe(steps.length)
    const sectors = [...pages.contractors, ...pages.engineering]
    expect(new Set(sectors).size).toBe(sectors.length)
  })
  it('says what it does without the words of the trade', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l, ALL_STEPS).replace(/<[^>]+>/g, ' '), l).not.toMatch(/\b(IFC|IDS|BCF|BIM|CDE|MEP|ISO|LOD|GUID|Pset|Health Score)\b/)
  })
  it('says that the screens are of what is still to come', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l)).toContain(CLEAR_STORY[l].note)
  })
})
