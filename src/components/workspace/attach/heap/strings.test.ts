// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { DICT, heapMany, heapT } from './strings'

const dir = join(process.env.R ?? process.cwd(), 'src/components/workspace/attach/heap'), source = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(join(dir, f), 'utf8')).join('\n')
const said = new Set([...source.matchAll(/(?:\b(?:t|many)\(|\/\* t \*\/ )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
const counted = new Set([...source.matchAll(/\bmany\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
describe('the words of a heap', () => {
  it('each one in the ten languages, with the same blanks', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join()
      for (const t of l) { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)); if (counted.has(en)) expect(t.split('/').length, t).toBeLessThanOrEqual(2) }
    }
  })
  it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
  it('in German they are said with respect', () => { for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i) })
  it('one and many', () => { expect(heapMany('es-ES', '{{n}} thing came/{{n}} things came', 1)).toBe('Ha llegado 1 cosa'); expect(heapMany('es-ES', '{{n}} thing came/{{n}} things came', 60)).toBe('Han llegado 60 cosas'); expect(heapT('ja', 'Stop')).toBe('停止') })
})
