// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, hoursT } from './strings'

const dir = 'src/components/workspace/hours/'
const source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).concat(readFileSync('src/components/workspace/sections/round/TeamPage.tsx', 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\bh\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")))
describe('the words of the hours', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const [en, l] of Object.entries(DICT)) expect(l[3], en).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('promise no hours saved, and put nobody before another', () => { for (const t of Object.entries(DICT).flatMap(([en, l]) => [en, ...l])) expect(t).not.toMatch(/saved hours|hours saved|horas ahorradas|best|ranking|%/i) })
  it('says it in the language of the person', () => { expect(hoursT('es-ES', 'Booked')).toBe('Imputadas'); expect(hoursT('xx', '{{n}} h', { n: 3 })).toBe('3 h') })
})
