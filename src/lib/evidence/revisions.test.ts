// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { layPairs, type Pair } from './place'
import { chainsOf, dayIn, inherit, lift, olderOf, sinceOf, stemOf, validOn } from './revisions'
import type { Over } from './types'

const over = (id: string, name: string, day: string, more: Partial<Over> = {}): Over => ({ id, name, proof: id, page: 1, storey: 'P1', d: 'v1', pairs: [], opacity: 0.6, on: true, at: `${day}T10:00:00Z`, by: 'x', ...more })

describe('the versions of a plan', () => {
  it('the name says of which sheet it is, and its day', () => {
    for (const n of ['A-101 Planta 1.pdf', 'A-101_Planta_1_revB.pdf', 'A-101 Planta 1 rev. 03.pdf', 'a-101-planta-1-v2.pdf', 'A-101 Planta 1 (2).pdf', 'A-101 Planta 1 2026-11-03.pdf', 'A-101 Planta 1_20261103_rev C.dxf']) expect([n, stemOf(n)]).toEqual([n, 'a 101 planta 1'])
    expect(new Set(['planta-1.pdf', 'planta-2.pdf', 'planta-1-a-50.pdf', 'planta-1-a-100.pdf'].map(stemOf)).size).toBe(4)
    expect(['x 2026-11-03.pdf', 'x_20261103.pdf', 'x 2026-02-31.pdf', 'x 12345678901.pdf', 'x.pdf'].map(dayIn)).toEqual(['2026-11-03', '2026-11-03', null, null, null])
  })
  it('each day has its version, also when they came in another order', () => {
    const l = [over('a', 'p.pdf', '2026-12-05', { since: '2026-12-01' }), over('c', 'p rev C.pdf', '2026-12-20', { doc: 'a', since: '2026-12-20' }), over('b', 'p rev B.pdf', '2026-12-22', { doc: 'a', since: '2026-12-10' }), over('z', 'z.pdf', '2026-12-02')], [chain, other] = chainsOf(l)
    expect(chain.map((o) => o.id)).toEqual(['a', 'b', 'c']); expect(other).toHaveLength(1); expect(sinceOf(l[2])).toBe('2026-12-10')
    expect(['2026-11-30', '2026-12-01', '2026-12-10', '2026-12-19', '2027-01-01'].map((d) => { const v = validOn(chain, d); return v.o.id + (v.doubt ? '?' : '') })).toEqual(['a?', 'a', 'b', 'b', 'c'])
    // Brought on the 20th without a day: on the 12th it could be the one already.
    const loose = [l[0], over('n', 'p v9.pdf', '2026-12-20', { doc: 'a' })]
    expect(['2026-12-12', '2026-12-21'].map((d) => { const v = validOn(loose, d); return [v.o.id, v.doubt, v.who.id] })).toEqual([['a', 'undated', 'n'], ['n', null, 'n']]); expect(validOn([over('x', 'x.pdf', '2026-12-20')], '2026-12-01').doubt).toBe('undated')
  })
  it('two sheets of the same name: it does not choose', () => {
    const l = [over('a', 'planta.pdf', '2026-12-01'), over('b', 'planta v2.pdf', '2026-12-02', { storey: 'P2' })]
    expect(olderOf(l, 'planta v3.pdf', 'P2')?.id).toBe('b'); expect(olderOf(l, 'planta v3.pdf', 'P3')).toBeNull(); expect(olderOf(l, 'techo.pdf', 'P1')).toBeNull()
  })
  it('goes up with all its versions, and only among the ones of its floor', () => { const l = [over('a', 'a', '2026-12-01'), over('a2', 'a', '2026-12-02', { doc: 'a' }), over('q', 'q', '2026-12-01', { storey: 'P2' }), over('b', 'b', '2026-12-01')]; expect(lift(l, 'a').map((o) => o.id)).toEqual(['b', 'q', 'a', 'a2']); expect(lift(l, 'b').map((o) => o.id)).toEqual(['a', 'a2', 'q', 'b']) })

  // A floor of rooms, and its sheet at 1:50 on 0.84 m of paper, far from the origin.
  const rooms = (seed: number, moved = 0): number[] => { const out: number[] = []; let s = seed; const r = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 24; i++) { const x = 2 + r() * 30, y = -2 - r() * 18, w = 1 + r() * 4, h = 1 + r() * 3, d = i < 3 ? moved : 0; out.push(x + d, y, x + w + d, y, x + w + d, y, x + w + d, y - h, x + w + d, y - h, x + d, y - h, x + d, y - h, x + d, y) } return out }
  const WIDE = 42, paper = (m: number[], dx = 0): Float32Array => Float32Array.from(m.map((v, i) => (i % 2 ? v / WIDE : (v + dx) / WIDE))), at = (x: number, y: number): Pair => ({ from: { x: x / WIDE, y: y / WIDE }, to: { x: x + 500, y: y + 900 } }), OLD = [at(5, -4), at(30, -18)], floor = { lines: Float32Array.from(rooms(7)), origin: [500, 900] as const }
  /** The model says other walls: what is drawn on the paper are pipes. */
  const other = { lines: Float32Array.from(rooms(1234)), origin: [500, 900] as const }, frame = (n: number): number[] => Array.from({ length: n }, (_, i) => [36 + (i % 9) * 0.6, -1 - i * 0.2, 36.4 + (i % 9) * 0.6, -1 - i * 0.2]).flat()
  it('takes the place of the one before when its lines agree, with three walls moved', () => {
    const r = inherit(OLD, paper(rooms(7)), paper(rooms(7, 1.5)), floor)!; expect(r.share).toBeGreaterThan(0.7); const p = layPairs(r.pairs)!.placement; expect(p.scale).toBeCloseTo(WIDE, 1); expect(p.x).toBeCloseTo(500, 1); expect(p.y).toBeCloseTo(900, 1)
    // Pipes: it is told by the sheet before.
    expect(layPairs(inherit(OLD, paper(rooms(7)), paper(rooms(7, 1.5)), other)!.pairs)!.placement.x).toBeCloseTo(500, 1)
  })
  it('asks when the drawing moved on its paper, is another one, or has no lines', () => {
    expect(inherit(OLD, paper(rooms(7)), paper(rooms(7), 6), floor)).toBeNull(); expect(inherit(OLD, paper([...rooms(7), ...frame(300)]), Float32Array.from([...paper(rooms(7), 6), ...paper(frame(300))]), other)).toBeNull(); expect(inherit(OLD, paper(rooms(7)), paper(rooms(99)), floor)).toBeNull(); expect(inherit(OLD, paper(rooms(7)), new Float32Array(0), floor)).toBeNull()
  })
})
