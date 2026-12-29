// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { brandT, DICT } from './strings'

const dir = 'src/components/workspace/sections/brand/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\b(?:t|many)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of “Your brand”', () => {
  it('each one in the ten languages, with the same blanks and both of its numbers', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join(), parts = (s: string): number => s.split(/\/(?=\S)/).length
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)); expect(parts(t), `${en} / ${t}`).toBe(parts(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('follows the language', () => { expect(brandT('es-ES', 'Another')).toBe('Otra'); expect(brandT('xx', 'Another')).toBe('Another') })
})
