// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { deskIn, shelfOf } from '../../../lib/workspace/acts/desk.kit'
import { KEYS } from '../../../lib/workspace/acts/keys'
import { read } from '../../../lib/workspace/acts/read'
import { NOW, PEOPLE, PROJECTS, THINGS } from '../../../lib/workspace/acts/sentences-fixture'
import { actT, DICT } from './strings'

const dir = 'src/components/workspace/', files = [...readdirSync(`${dir}acts`).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => `acts/${f}`), 'search/CommandPalette.tsx', 'sections/all-work/AllWork.tsx'], source = files.map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\by\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of saying it and of giving it', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('the line that is given as an example is read, in the ten languages', () => {
    const w = deskIn(shelfOf(THINGS, 'Julia'), { me: 'Julia', today: '2026-12-27', people: PEOPLE, projects: PROJECTS }).world()
    for (const lang of ['en', 'es', 'ca', 'fr', 'de', 'it', 'pt', 'ja', 'zh', 'th']) { const line = actT(lang, 'door plans for Friday Rosa'); expect(read(line, { world: w, lang, today: '2026-12-27', now: NOW }), line).toMatchObject({ is: 'do', act: 'make', input: { who: ['Rosa'], day: '2027-01-01' } }) }
  })
})
describe('the page of the shortcuts', () => {
  it('has every key that a screen of the work answers to', () => {
    const shown = new Set(KEYS.flatMap((k) => k.press.map((p) => p[p.length - 1].toLowerCase())))
    for (const f of ['search/CommandPalette.tsx', 'sections/all-work/AllWork.tsx', 'links/key.ts', 'studio/Studio.tsx', 'sections/round/review/ReviewPage.tsx']) for (const m of readFileSync(dir + f, 'utf8').matchAll(/(?:\.key(?:\.toLowerCase\(\))?|\bk) ===? '([a-z/?0-9])'/g)) expect(shown.has(m[1]), `${f}: ${m[1]}`).toBe(true)
  })
})
