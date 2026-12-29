// @vitest-environment node
import { readdirSync, readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { DICT, figOf, figT } from './strings'

const dir = 'src/components/workspace/figures/', ours = readdirSync(dir).filter((f) => /\.tsx?$/.test(f) && !/^strings|\.test\.|fixture/.test(f)).map((f) => readFileSync(dir + f, 'utf8')).join('\n')
const said = [...ours.matchAll(/\bt\('((?:[^'\\]|\\.)*)'/g)].map((m) => m[1])
describe('the words of the graphs', () => {
  it('each one in the ten languages, with the same blanks', () => {
    const blanks = (s: string): string => [...new Set([...s.matchAll(/\{\{\w+\}\}/g)].map((m) => m[0]))].sort().join()
    for (const [en, l] of Object.entries(DICT)) { expect(l, en).toHaveLength(9); for (const t of l) { expect(t.trim(), en).toBeTruthy(); for (const one of t.split('/')) expect(blanks(one), `${en} / ${t}`).toBe(blanks(en)) } }
  })
  it('none is missing and none is left over', () => { expect(said.filter((k) => !DICT[k])).toEqual([]); expect(Object.keys(DICT).filter((k) => !ours.includes(`'${k}'`))).toEqual([]) })
  it('in German they are said with respect, and in Spanish with “tú”', () => { for (const l of Object.values(DICT)) { expect(l[3]).not.toMatch(/\b(du|dich|dir|dein\w*)\b/i); expect(l[0]).not.toMatch(/\b(usted|su)\b/i) } })
  it('one and several', () => { const es = figOf('es-ES'); expect([es.many(es.t('{{n}} open issue/{{n}} open issues'), 1), es.many(es.t('{{n}} open issue/{{n}} open issues'), 1200), figT('ja', 'so far')]).toEqual(['1 incidencia abierta', `${(1200).toLocaleString('es')} incidencias abiertas`, 'ここまで']) })
})
