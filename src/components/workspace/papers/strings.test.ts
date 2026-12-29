// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, paperT } from './strings'

const dir = 'src/components/workspace/papers/', source = readdirSync(dir, { recursive: true }).map(String).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n') + readFileSync('src/components/workspace/search/papers-say.ts', 'utf8')
const said = new Set([...source.matchAll(/(?:\by\(|\/\* y \*\/ )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of the papers', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('says it in the language of the page', () => { expect(paperT('es-ES', '{{n}} pages', { n: 3 })).toBe('3 páginas'); expect(paperT('xx', '{{n}} pages', { n: 3 })).toBe('3 pages') })
})
