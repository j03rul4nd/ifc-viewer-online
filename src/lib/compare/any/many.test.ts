// @vitest-environment node
// Four versions at once against fixtures/several/truth.json, written by hand
// before this code, which a reader in Python that shares nothing with it also gives.
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { buildSnapshot } from '../snapshot'
import type { ModelSnapshot } from '../types'
import { pairOf } from './chain'
import { alikeOf, cellOf, manyOf, patternsOf, told, type Many } from './many'

const DIR = 'fixtures/several/', T = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8')), S: Record<string, ModelSnapshot> = {}, M: Record<string, Many> = {}
const many = (files: string[]): Many => manyOf(files.map((f) => S[f]), (i, j, known) => pairOf(S[files[i]], S[files[j]], known), (i, j) => files[i] === files[j])
beforeAll(async () => {
  const api = new IfcAPI(); await api.Init()
  for (const k of ['S', 'A', 'I']) {
    for (const f of T[k].versions as string[]) {
      const b = new Uint8Array(readFileSync(DIR + f)), id = api.OpenModel(b)
      S[f] = await buildSnapshot(api, id, { id: f, fileName: f, sourceBytes: b.length, geometry: true, exact: true }); api.CloseModel(id)
    }
    M[k] = many(T[k].versions)
  }
}, 60_000)

describe.each(['S', 'A', 'I'])('four versions of %s', (k) => {
  it('have the pieces, the same ones and the letters of the truth', () => {
    const m = M[k], t = T[k], pieces = m.rows.filter((r) => r.piece)
    expect({ all: m.all, same: m.same, each: m.each, shapeless: m.left.shapeless.map((r) => r.el.n), unknown: m.left.unknown.length }).toEqual({ all: t.all, same: t.same, each: t.pieces, shapeless: t.unmeasured, unknown: 0 })
    expect(Object.fromEntries(pieces.filter((r) => !r.little).map((r) => [r.el.n, r.mark]))).toEqual(t.rows)
    expect(pieces.filter((r) => r.little).map((r) => r.el.n)).toEqual(Object.keys(t.steps))
  })
  it('each two of them differ in as many as the truth, and the last from the first is not the sum of the steps', () => {
    const m = M[k], n = (i: number, j: number): number => m.rows.filter((r) => r.piece && !['same', 'away'].includes(cellOf(m, r, j, i).is)).length
    expect(Object.fromEntries(Object.keys(T[k].pairs).map((p) => { const [i, j] = p.split('-').map((x) => Number(x) - 1); return [p, n(i, j)] }))).toEqual(T[k].pairs)
  })
  it('the whole model that moved is said of the model', () => { for (const [p, d] of Object.entries(T[k].whole_moved ?? {})) { const [i, j] = p.split('-').map((x) => Number(x) - 1); expect(Math.hypot(...M[k].pair(i, j)!.model.originShift!)).toBeCloseTo(d as number, 3) } })
})

describe('what is said of it', () => {
  const cell = (n: string, v: number, a: Parameters<typeof cellOf>[3] = 'first'): unknown => { const r = M.S.rows.find((x) => x.el.n === n)!, c = cellOf(M.S, r, v, a); return c.is === 'other' ? [c.kind, c.change?.summary.params] : c.is }
  it('a cell is of the two files, with its measure', () => {
    expect([1, 2, 3].map((v) => cell('P-03', v))).toEqual([20, 20, 20].map((mm) => ['moved', expect.objectContaining({ mm })]))
    expect(cell('P-09', 3)).toEqual(['moved', expect.objectContaining({ mm: 50 })]); expect(cell('P-09', 3, 'before')).toEqual(['moved', expect.objectContaining({ mm: 30 })]); expect(cell('P-09', 2, 'before')).toBe('same')
    expect([1, 2, 3].map((v) => cell('P-07', v, 'before'))).toEqual(['same', 'same', 'same']); expect(cell('P-07', 3)).toEqual(['moved', expect.objectContaining({ mm: 9 })])
    expect([1, 2, 3].map((v) => cell('P-13', v))).toEqual(['same', ['properties_changed', { key: 'Pset_ColumnCommon.FireRating', before: 'R60', after: 'R90' }], ['properties_changed', { key: 'Pset_ColumnCommon.FireRating', before: 'R60', after: 'R90' }]])
    expect([0, 1, 2, 3].map((v) => cell('Z-05', v))).toEqual(['base', 'same', 'gone', 'same']); expect([0, 1, 2, 3].map((v) => cell('Apeo', v))).toEqual(['away', 'new', 'away', 'away'])
    // Against a version that comes after it: it is there and in the other one it is not.
    expect(cell('P-12', 0, 3)).toBe('new'); expect(cell('P-25', 0, 3)).toBe('gone')
  })
  it('the letters in a word', () => {
    const say = (mark: string, little?: true): string => { const x = told({ mark, little }); return `${x.way} ${x.at.map((v) => v + 1).join()}${x.stays ? ' stays' : ''}`.trim() }
    expect(Object.fromEntries(['ABBB', 'ABB.', '.ABB', 'AABB', 'AAAB', 'AAA-', 'AA--', 'A---', '---A', '--AA', '-A--', 'AA-A', 'ABAA', 'ABBA', 'A--A', 'ABCD', 'ABBC', 'AB-B', '-AAB', '-AB', 'AB-', '-AB-', 'AB', '-A', 'A-', '.AAB', 'A?BB'].map((m) => [m, say(m)]))).toEqual({
      ABBB: 'changes 2 stays', 'ABB.': 'changes 2', '.ABB': 'changes 3 stays', AABB: 'changes 3 stays', AAAB: 'changes 4', 'AAA-': 'gone 4', 'AA--': 'gone 3 stays', 'A---': 'gone 2', '---A': 'new 4', '--AA': 'new 3 stays', '-A--': 'only 2', 'AA-A': 'missing 3', ABAA: 'other 2', ABBA: 'other 2,3', 'A--A': 'missing 2,3',
      ABCD: 'each 2,3,4', ABBC: 'several 2,4', 'AB-B': 'several 2,3,4', '-AAB': 'born 2,4', '-AB': 'born 2,3', 'AB-': 'ended 2,3', '-AB-': 'only 2,3', AB: 'changes 2', '-A': 'new 2', 'A-': 'gone 2', '.AAB': 'changes 4', 'A?BB': 'dark 2',
    })
    expect(say('AABB', true)).toBe('little'); expect(patternsOf(M.S.rows).map((p) => `${p.key} ${p.rows.length}`)).toEqual(['AABB 6', '--AA 2', '-A-- 1', 'AA-A 1', 'AAA- 1', 'ABAA 1', 'ABBB 1', 'ABBC 1', 'ABCD 1', 'little 1'])
    expect(alikeOf({ mark: 'ABBA' }, 3)).toEqual([0, 3])
  })
  it('two versions, and one that came again untouched, say no more than there is', () => {
    const s = T.sets.says.S, two = many(['S-v2.ifc', 'S-v3.ifc']); expect({ changed: two.rows.filter((r) => r.piece).length, same: two.same, unmeasured: two.left.shapeless.length, all: two.all }).toEqual(s)
    // The very same file: even what cannot be measured is the same.
    expect(many(['S-v1.ifc', 'S-v1.ifc'])).toMatchObject({ all: 47, same: 47, rows: [] })
    // Two that have nothing to do: nothing is counted as gone nor as new.
    const other = many(['S-v1.ifc', 'I-v1.ifc']); expect(other.apart).toEqual([[0, 1]]); expect(other.same).toBe(0); expect(other.rows).toEqual([]); expect(other.left.unknown).toHaveLength(53)
  })
})
