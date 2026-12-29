import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { shortNames } from './look'
import { DICT, many, wordsIn } from './strings'

const here = __dirname, asks = join(here, '../../workspace/sections/round/ask')
const code = [here, asks].flatMap((d) => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !/test|strings/.test(f)).map((f) => readFileSync(join(d, f), 'utf8'))).join('\n')

describe('the words of comparing', () => {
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
  it('says only what is different in each name', () => {
    expect(shortNames(['CASA-IVO-0001-P01', 'CASA-IVO-0001-P02', 'CASA-IVO-0001-P02-otros'])).toEqual(['P01', 'P02', 'P02-otros'])
    expect(shortNames(['a-1', 'a-2'])).toEqual(['a-1', 'a-2']); expect(shortNames(['CASA-P1', 'CASA-P1'])).toEqual(['P1', 'P1']); expect(shortNames(['Torre A', 'Hospital'])).toEqual(['Torre A', 'Hospital'])
  })
  it('speaks to people in German as Sie, and counts', () => {
    expect(Object.values(DICT).map((l) => l[3]).filter((s) => /\b(du|dein\w*|dir|dich)\b/i.test(s))).toEqual([])
    expect(many(wordsIn('es')('{{n}} change/{{n}} changes'), 1, 'es')).toBe('1 cambio'); expect(many(wordsIn('fr')('{{n}} change/{{n}} changes'), 0, 'fr')).toBe('0 changement')
  })
})
