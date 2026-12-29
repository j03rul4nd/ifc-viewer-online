import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DICT, many, wordsIn } from './strings'

const here = __dirname
const code = readdirSync(here).filter((f) => /\.tsx?$/.test(f) && !/test|strings/.test(f)).map((f) => readFileSync(join(here, f), 'utf8')).join('\n')

describe('the words of opening what is mine', () => {
  it('every row has its nine languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const of = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join()
      for (const s of l) { expect(s.trim(), en).not.toBe(''); expect(of(s), `${en} → ${s}`).toBe(of(en)) }
    }
  })
  it('every text that is asked for is here, and nothing is left over', () => {
    const asked = new Set([...code.matchAll(/\ba\('((?:\\.|[^'\\])*)'/g)].map((m) => m[1]))
    expect([...asked].filter((k) => !DICT[k])).toEqual([])
    expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([])
  })
  it('speaks to people in German as Sie, and counts', () => {
    expect(Object.values(DICT).map((l) => l[3]).filter((s) => /\b(du|dein\w*|dir|dich)\b/i.test(s))).toEqual([])
    expect(many(wordsIn('es')('{{n}} element is not in this model./{{n}} elements are not in this model.'), 1, 'es')).toBe('1 elemento no está en este modelo.'); expect(many(wordsIn('fr')('{{n}} element is not in this model./{{n}} elements are not in this model.'), 0, 'fr')).toBe('0 élément n’est pas dans cette maquette.')
  })
})
