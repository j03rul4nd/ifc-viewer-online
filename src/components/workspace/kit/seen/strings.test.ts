// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, seenT } from './strings'

// Whoever uses these words is one of the pieces or a page that has them.
const dir = 'src/components/workspace/', PIECES = readdirSync(`${dir}kit/seen`).filter((f) => /\.tsx?$/.test(f) && !/strings|\.test\./.test(f)).map((f) => `kit/seen/${f}`), OURS = [...PIECES, 'sections/round/ToDecide.tsx', 'sections/round/ProjectPlaces.tsx', 'clean/ProjectList.tsx'], PAGES = ['sections/round/ProjectPage.tsx', 'sections/round/Lists.tsx']
const read = (l: string[]): string => l.map((f) => readFileSync(dir + f, 'utf8')).join('\n'), ours = read(OURS), pages = read(PAGES)
const said = [...ours.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g), ...pages.matchAll(/(?:\bseen\(|\/\* seen \*\/ )'([^']*)'/g)].map((m) => m[1])
describe('the words of what is seen', () => {
  it('each one in the ten languages, with the same blanks', () => {
    const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join()
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const t of l) { expect(t.trim(), en).toBeTruthy(); for (const one of t.split('/')) expect(blanks(one), `${en} / ${t}`).toBe(blanks(en)) } }
  })
  it('none is missing and none is left over', () => { expect(said.filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !`${ours}${pages}`.includes(`'${k}'`))).toEqual([]) })
  it('in German they are said with respect, and in Spanish with “tú”', () => { for (const l of Object.values(DICT)) { expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i); expect(l[0]).not.toMatch(/\b(usted|su)\b(?! elemento)/i) } })
  it('one and several', () => { expect(seenT('es-ES', 'What is inside')).toBe('Lo que hay dentro') })
})
