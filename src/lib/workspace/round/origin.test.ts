// @vitest-environment node
// Which version an option was drawn from is told by its elements, never by the day it came.
import { describe, expect, it } from 'vitest'
import type { ModelSnapshot } from '../../compare/types'
import { drawnFrom, printsOf, type Prints } from './origin'

const W = Array.from({ length: 12 }, (_, i) => `w${i + 1}`)
/** Twelve walls, each one as it was drawn; null = not there. */
const v = (o: Record<string, string | null> = {}): Prints => new Map(Object.entries({ ...Object.fromEntries(W.map((g) => [g, 'a'])), ...o }).flatMap(([g, p]) => (p === null ? [] : [[g, p] as const])))
const v1 = v(), v2 = v({ w1: 'b', w2: null, n1: 'a' }), v3 = v({ w1: 'b', w2: null, n1: 'b', w3: 'b' })

describe('which version it was drawn from', () => {
  it('drawn from v1 and sent when v3 was the current one', () => { expect(drawnFrom([v1, v2, v3], v({ w7: 'z', x: 'z' }))).toMatchObject({ from: 0, since: 0 }) })
  it('drawn from the current one, also when it takes something out', () => {
    expect(drawnFrom([v1, v2, v3], v({ w1: 'b', w2: null, n1: 'b', w3: 'b', w7: 'z' }))).toMatchObject({ from: 2, since: 2 })
    expect(drawnFrom([v1, v2, v3], v({ w1: 'b', w2: null, n1: null, w3: 'b', w7: 'z' }))).toMatchObject({ from: 2, since: 2 })
  })
  it('it puts back one wall as it was: made from v3, and looked at since v1', () => { expect(drawnFrom([v1, v2, v3], v({ w1: 'a', w2: null, n1: 'b', w3: 'b' }))).toMatchObject({ from: 2, since: 0 }) })
  it('as near to two that are not the same: it cannot be told, and it is looked at since the older one', () => { expect(drawnFrom([v1, v({ w1: 'b' })], v({ w1: 'c' }))).toMatchObject({ from: null, since: 0 }) })
  it('as near to two that are the same: the later one', () => { expect(drawnFrom([v1, v()], v({ w1: 'c' }))).toMatchObject({ from: 1, since: 1 }) })
  it('another building, or new identifiers: like none of them', () => {
    expect(drawnFrom([v1, v2], new Map(W.map((g) => [`z${g}`, 'a'])))).toBeNull(); expect(drawnFrom([], v1)).toBeNull(); expect(drawnFrom([v1], new Map())).toBeNull()
  })
})
it('what an element is does not depend on the order its data is written in, nor on its line in the file', () => {
  const m = (e: object): ModelSnapshot => ({ elements: [{ globalId: 'g', ifcClass: 'IFCWALL', name: 'W', attributes: {}, storey: 'L1', geo: { h: 'h', c: [0, 0, 0], s: [1, 1, 1], v: 1, m: [0, 0, 0] }, ...e }] }) as unknown as ModelSnapshot
  const p = (e: object, still?: boolean): string => printsOf(m(e), still).get('g')!
  expect(p({ expressId: 1, psets: { A: { x: 1, y: 2 } } })).toBe(p({ expressId: 9, psets: { A: { y: 2, x: 1 } } }))
  expect(p({ psets: { A: { x: 1 } } })).not.toBe(p({ psets: { A: { x: 2 } } }))
  const away = { geo: { h: 'k', c: [5, 0, 0], s: [1, 1, 1], v: 1, m: [5, 0, 0] } }
  expect(p({ psets: {} })).not.toBe(p({ psets: {}, ...away })); expect(p({ psets: {} }, true)).toBe(p({ psets: {}, ...away }, true))
})
