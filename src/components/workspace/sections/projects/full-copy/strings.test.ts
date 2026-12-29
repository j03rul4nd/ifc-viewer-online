// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { copyT, DICT } from './strings'

const dir = 'src/components/workspace/sections/projects/full-copy/', files = [...readdirSync(dir).filter((x) => /\.tsx?$/.test(x) && !/strings|\.test\./.test(x)).map((x) => dir + x), 'src/components/workspace/sections/projects/RealProjects.tsx', 'src/components/workspace/sections/round/GiveCopy.tsx'], source = files.map((x) => readFileSync(x, 'utf8')).join('\n')
const said = new Set([...source.matchAll(/\bc\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of the full copy', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('are said in the language of the app', () => { expect(copyT('es-ES', 'File {{n}} of {{of}} is missing', { n: 2, of: 3 })).toBe('Falta el archivo 2 de 3') })
})
