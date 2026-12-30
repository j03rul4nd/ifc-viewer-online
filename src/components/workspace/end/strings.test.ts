// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, handT } from './strings'

const dir = 'src/components/workspace/end/', source = [...readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => dir + f), 'src/components/workspace/sections/round/ProjectPage.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\bend\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of “Hand over the job”', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('follows the language with its region', () => { expect(handT('es-ES', 'Hand over the job')).toBe('Entregar la obra') })
})
