// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DICT, wordsOf } from './strings'

const src = readdirSync(__dirname).filter((f) => /\.tsx?$/.test(f) && !/test|strings/.test(f)).map((f) => readFileSync(join(__dirname, f), 'utf8')).join('\n')
const asked = new Set([...src.matchAll(/\b(?:t|many)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])), holes = (s: string): string => [...new Set([...s.matchAll(/\{\{(\w+)\}\}/g)].map((m) => m[1]))].sort().join()
describe('the words of the tables', () => {
  it('each text that is asked has its row, and there is no other', () => { expect([...asked].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !asked.has(k))).toEqual([]) })
  it('each one in the ten languages, with the same blanks in the one and in the several', () => {
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const x of l) { expect(x.trim(), en).toBeTruthy(); for (const half of x.split('/')) expect(holes(half), `${en} / ${x}`).toBe(holes(en)) } expect(l.slice(0, 6).every((x) => x.split('/').length === en.split('/').length), en).toBe(true) }
  })
  it('in German they are said with respect, and in Spanish to one person', () => { for (const l of Object.values(DICT)) { expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i); expect(l[0]).not.toMatch(/\b(usted|abra|guarde|traiga)\b/i) } })
  it('the sentence of the match', () => { expect(wordsOf('es').many('{{found}} of {{n}} row is in the model/{{found}} of {{n}} rows are in the model', 230, { found: '212' })).toBe('212 de 230 filas están en el modelo') })
})
