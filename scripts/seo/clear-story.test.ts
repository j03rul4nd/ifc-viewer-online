import { describe, expect, it } from 'vitest'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import { ALL_STEPS, CLEAR_STORY, phoneSrc, storySection, storySrc, type StoryLang } from './clear-story'
import { clearStep, FEATURE_MEDIA, HERO, PROJECT_STORY } from './generate-plan-pages'
import { COPY as CORE_COPY, STORY_OF } from './generate-core-landings'
import { COPY as OFFER_COPY, DELIVERY_STORY } from './generate-offer-landings'
import { NOT_YET } from './not-yet'
import { COPY as SECTOR_COPY } from './solution-landings/copy'
import { ON_SALE_COPY } from './pricing/on-sale-copy'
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
  it('shows no picture of the workspace twice, on a page or between pages', () => {
    const shots = (f: 'cde' | 'tender' | 'workflows') => [...FAMILY_SHOTS[f].map((id) => SHOTS[id].clear!), ...(STORY_OF[f] ?? [])]
    const pages: Record<string, readonly string[]> = {
      project: [...[HERO.project, ...FEATURE_MEDIA.project].flatMap((m) => (m ? [clearStep(m)!] : [])), ...PROJECT_STORY],
      contractors: [SECTOR_HERO.contractors, ...STORY.contractors], engineering: [SECTOR_HERO.engineering, ...STORY.engineering],
      cde: shots('cde'), tender: shots('tender'), workflows: shots('workflows'), delivery: ['reply', ...DELIVERY_STORY], pricing: ['building', 'beam'],
    }
    const seen = new Map<string, string>()
    for (const [name, steps] of Object.entries(pages)) for (const s of steps) { expect(s, name).toBeTruthy(); expect(seen.get(s), `${s} is on ${name} and on ${seen.get(s)}`).toBeUndefined(); seen.set(s, name) }
  })
  it('does not say on any of those pages that the plans are still to open', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) {
      const said = JSON.stringify([CORE_COPY[l].cde, CORE_COPY[l].workflows, OFFER_COPY[l], SECTOR_COPY[l], CLEAR_STORY[l], ON_SALE_COPY[l].notifySub, ON_SALE_COPY[l].workspaceSub])
      expect(said.match(NOT_YET[l])?.[0], l).toBeUndefined()
    }
  })
  it('says what it does without the words of the trade', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l, ALL_STEPS).replace(/<[^>]+>/g, ' '), l).not.toMatch(/\b(IFC|IDS|BCF|BIM|CDE|MEP|ISO|LOD|GUID|Pset|Health Score)\b/)
  })
  it('says what plan the screens belong to', () => {
    for (const l of PRICING_LANGS as readonly StoryLang[]) expect(storySection(l)).toContain(CLEAR_STORY[l].note)
  })
})
