// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { expect, it } from 'vitest'
import { DICT, optionT } from './strings'

const dir = 'src/components/workspace/sections/round/', read = (d: string): string[] => readdirSync(d).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => readFileSync(d + f, 'utf8'))
const source = [...read(`${dir}options/`), ...read(`${dir}history/`), ...read(dir), readFileSync('src/components/workspace/sections/RealActivity.tsx', 'utf8')].join('\n')
const said = new Set([...source.matchAll(/(?:\bo\(|\/\* o \*\/ )'((?:[^'\\]|\\.)*)'/g)].map((m) => m[1]))
it('each one in the ten languages, with the same blanks', () => {
  const blanks = (s: string): string => [...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]).sort().join()
  for (const [en, l] of Object.entries(DICT)) {
    expect(l, en).toHaveLength(9)
    // The word for one and the word for several: two in every language that has them.
    const [one, several = one] = en.split('/')
    for (const t of l) { expect(t.trim(), en).toBeTruthy(); const [a, b = a] = en.includes('/') ? t.split('/') : [t]; expect(blanks(a), `${en} / ${t}`).toBe(blanks(one)); expect(blanks(b), `${en} / ${t}`).toBe(blanks(several)) }
  }
})
it('none is missing and none is left over', () => { expect([...said].filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !said.has(k))).toEqual([]) })
it('in German they are said with respect, and nowhere with the words of programmers', () => {
  for (const l of Object.values(DICT)) expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i)
  for (const t of Object.entries(DICT).flatMap(([en, l]) => [en, ...l])) expect(t).not.toMatch(/\b(merge|branch|commit|fusionar|rama|ganador\w*|winner|recommend\w*|recomend\w*)\b/i)
  expect(optionT('es-ES', 'chosen')).toBe('elegida')
})
