// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT } from './strings'

const dir = 'src/components/workspace/sections/own/', source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = new Set([...source.replace(/\br\('[^']*'\)/g, '').matchAll(/\b(?:t|many)\('((?:[^'\\]|\\.)*)'|'((?:\{\{|[A-Z])(?:[^'\\]|\\.)*)'/g)].map((m) => m[1] ?? m[2]).filter((k) => (k.includes(' ') || DICT[k]) && k !== 'OGC API'))
describe('the words of “Maps and drawings of the place”', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join(), two = en.includes('/')
      for (const [i, t] of l.entries()) {
        expect(t.trim(), en).toBeTruthy()
        for (const x of t.split('/')) expect(blanks(x), `${en} / ${t}`).toBe(blanks(en))
        // Two forms, or one in the languages that have no plural.
        expect(t.split('/').length, `${en} / ${t}`).toBe(two && i < 6 ? 2 : 1)
      }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dein\w*|dich|dir)\b/i) })
})
