// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, thT } from './strings'

const own = (d: string): string => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(d + f, 'utf8')).join('\n')
const dirs = ['src/components/workspace/sections/ours/', 'src/components/workspace/theirs/'], source = dirs.map(own).join('\n') + ['src/components/workspace/sections/all-work/Sheet.tsx', 'src/components/workspace/sections/all-work/Files.tsx', 'src/components/workspace/sections/all-work/AllWork.tsx', 'src/components/workspace/sections/Settings.tsx', 'src/components/workspace/sections/round/TodayPage.tsx', 'src/components/workspace/sections/brand/YourBrand.tsx'].map((f) => readFileSync(f, 'utf8')).join('\n')
const said = new Set([...[...source.matchAll(/\b(?:t|many|say|th|thT)\((?:lang, )?'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]), ...[.../const SEEN: [^=]*= \{([^}]*)\}/.exec(source)![1].matchAll(/: '([^']+)'/g)].map((m) => m[1])])
describe('the words of “How you work”', () => {
  it('each one in the ten languages, with the same blanks and both of its numbers', () => {
    for (const [en, l] of Object.entries(DICT)) {
      expect(l, en).toHaveLength(9)
      const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join(), parts = (s: string): number => s.split(/\/(?=\S)/).length
      l.forEach((t, k) => { expect(t.trim(), en).toBeTruthy(); expect(blanks(t), `${en} / ${t}`).toBe(blanks(en)); if (k < 6) expect(parts(t), `${en} / ${t}`).toBe(parts(en)) })
    }
  })
  it('none is missing and none is left over', () => { expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) ; expect([...dirs.map(own).join('\n').matchAll(/\b(?:t|many|say)\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]).filter((k) => !DICT[k])).toEqual([]) })
  it('in German they are said with respect, and in Spanish by tú', () => { for (const l of Object.values(DICT)) { expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i); expect(l[0]).not.toMatch(/vuestr|vosotr|\bos\b/i) } })
  it('follows the language', () => { expect(thT('es-ES', 'Your fields')).toBe('Tus campos'); expect(thT('xx', 'Your fields')).toBe('Your fields') })
})
