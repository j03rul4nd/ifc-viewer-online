// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT } from './words'

const dir = 'src/lib/workspace/end/', source = readdirSync(dir).filter((f) => /\.ts$/.test(f) && !/words|made-up|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of the folder', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('the six kinds are six folders in every language', () => { for (let i = 0; i < 9; i++) expect(new Set(['Models', 'Photos', 'Documents', 'Issues', 'Rules', 'Plans'].map((k) => DICT[k][i])).size).toBe(6) })
  it('it promises nothing that it is not', () => { for (const [en, l] of Object.entries(DICT)) for (const t of [en, ...l]) expect(t).not.toMatch(/\bISO\b|legal|jurídic|rechtlich|certif|zertifi|probat|proof|prueba|Beweis/i) })
})
