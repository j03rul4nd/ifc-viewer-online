// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { CLASS_ROWS } from '../sections/round/viewer/clash-strings'
import { DATA_ROWS, dataSentence, KIND_ROWS } from '../../../lib/workspace/what/words'
import { DICT, whatT } from './strings'

const dir = 'src/components/workspace/what/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/(?:\bq\(|\/\* q \*\/ )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of “What is this?”', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of [...Object.values(DICT).map((x) => x[3]), ...Object.values(KIND_ROWS).map((x) => x[4]), ...Object.values(DATA_ROWS).map((x) => x[4])]) expect(l).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('every kind that has a name has its sentence, in the ten languages', () => {
    expect(Object.keys(CLASS_ROWS).filter((k) => !KIND_ROWS[k])).toEqual([])
    for (const [k, row] of Object.entries({ ...KIND_ROWS, ...DATA_ROWS })) { expect(row, k).toHaveLength(10); for (const t of row) expect(t.trim(), k).toBeTruthy() }
  })
  it('knows a datum by its other names, and says nothing of one that nobody explained', () => {
    expect(dataSentence('es', 'Pset_WallCommon.FireRating')).toContain('fuego'); expect(dataSentence('es', 'Fire Rating')).toContain('fuego'); expect(dataSentence('en', 'NetVolume')).toContain('space'); expect(dataSentence('es', 'CosaRara_7')).toBeNull()
    expect(whatT('es-ES', 'What is this?')).toBe('¿Qué es esto?')
  })
})
