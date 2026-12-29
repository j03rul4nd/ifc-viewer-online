// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { allT, DICT, ONE } from './strings'

const dir = 'src/components/workspace/sections/all-work/'
const source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).concat(['sections/round/TeamPage.tsx', 'search/work-asked.ts'].map((f) => readFileSync(`src/components/workspace/${f}`, 'utf8'))).join('\n')
const said = new Set([...source.matchAll(/\ba\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1].replace(/\\'/g, "'")))
describe('the words of the list', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const [en, l] of Object.entries(DICT)) expect(l[3], en).not.toMatch(/\b(du|dich|dir|dein\w*|deine)\b/i) })
  it('one hour is one hour, in each language that says it apart', () => {
    for (const [en, l] of Object.entries(ONE)) { expect(DICT[en], en).toBeTruthy(); expect(l, en).toHaveLength(7); for (const t of l) expect([...t.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort(), t).toEqual([...en.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort()) }
    expect(Object.keys(DICT).filter((k) => /\{\{n\}\} hours/.test(k) && !ONE[k])).toEqual([])
    expect(allT('es', '{{n}} hours', { n: 1 })).toBe('1 hora'); expect(allT('es', '{{n}} hours', { n: 2 })).toBe('2 horas'); expect(allT('en', '{{n}} hours free', { n: '1' })).toBe('1 hour free'); expect(allT('fr', '{{n}} hours', { n: '1,5' })).toBe('1,5 heure'); expect(allT('ja', '{{n}} hours', { n: 1 })).toBe('1時間'); expect(allT('de', '{{n}} hours', { n: 0.5 })).toBe('0,5 Stunden')
  })
  it('says it in the language of the person', () => { expect(allT('es-ES', 'If this is late by')).toBe('Si esto se retrasa'); expect(allT('xx', 'Show more ({{n}})', { n: 3 })).toBe('Show more (3)') })
})
