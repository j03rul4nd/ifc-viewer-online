// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, kitT } from './strings'

// The page of the pieces is only for who builds this: it is in English.
const dir = 'src/components/workspace/kit/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\.|^Kit/.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = [...source.matchAll(/\bk\(([^()]*(?:\([^()]*\))?[^()]*)\)/g)].flatMap((m) => [...m[1].matchAll(/'((?:[^'\\]|\\.)*)'/g)].map((x) => x[1]))
describe('the words of the pieces', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect(said.filter((x) => !DICT[x])).toEqual([]); expect(Object.keys(DICT).filter((x) => !source.includes(`'${x}'`))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('follows the language', () => expect(kitT('es-ES', 'Search')).toBe('Buscar'))
})
