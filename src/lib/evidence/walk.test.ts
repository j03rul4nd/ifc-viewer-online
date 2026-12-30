// The truth here is a walker who does not go at an even pace: they stop, go
// back and take several photos of one thing. What is said is held against where
// they really were.
import { describe, expect, it } from 'vitest'
import type { PlanPoint, Proof, Said } from './types'
import { alongWalk, STOP_S, walkPlaces, type Step } from './walk'

const clock = (s: number): string => new Date(Date.UTC(2026, 0, 5, 9) + s * 1000).toISOString().slice(0, 19)
const away = (a: PlanPoint, b: PlanPoint): number => Math.hypot(a.x - b.x, a.y - b.y)
/** Always the same "random" numbers. */
const dice = (seed: number) => (): number => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296 }

describe('photos along a walk', () => {
  const L: PlanPoint[] = [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }]
  const steps = (...at: number[]): Step[] => at.map((s, i) => ({ id: `${i}`, at: clock(s), sure: null }))
  it('an even walk is spread by the hour, from one end to the other', () => {
    const w = alongWalk(L, steps(0, 30, 60, 90, 120))
    expect([...w.values()].map((x) => [x.at.x, x.at.y])).toEqual([[0, 0], [5, 0], [10, 0], [10, 5], [10, 10]])
    // The ends are the surest, and the middle is the least.
    expect(w.get('2')!.margin).toBeGreaterThan(w.get('1')!.margin); expect(w.get('1')!.margin).toBeGreaterThan(w.get('0')!.margin)
  })
  it('an hour of lunch does not take the whole plan', () => {
    const w = alongWalk(L, steps(0, STOP_S, 3600, 3600 + STOP_S))
    expect([...w.values()].map((x) => Math.round(x.at.x + x.at.y))).toEqual([0, 7, 13, 20])
  })
  it('one put by hand stays, and pulls its neighbours', () => {
    const list = steps(0, 30, 60, 90, 120); list[2].sure = { x: 4, y: 0.5 }
    const w = alongWalk(L, list)
    expect(w.has('2')).toBe(false); expect(w.get('1')!.at).toEqual({ x: 2, y: 0 }); expect(w.get('3')!.at.x + w.get('3')!.at.y).toBeCloseTo(12, 6)
  })
  it('a way that passes twice by the same door: the hour says which time it was', () => {
    const there: PlanPoint[] = [{ x: 0, y: 0 }, { x: 20, y: 0 }, { x: 0, y: 0 }], list = steps(0, 30, 60, 90, 120)
    list[1].sure = { x: 10, y: 0 }; list[3].sure = { x: 10, y: 0 }
    expect(alongWalk(there, list).get('2')!.at).toEqual({ x: 20, y: 0 })
  })
  it('all in the same second, one alone, and no way at all', () => {
    expect([...alongWalk(L, steps(5, 5, 5)).values()].map((x) => x.at.x + x.at.y)).toEqual([0, 10, 20])
    expect(alongWalk(L, steps(5)).get('0')!.at).toEqual({ x: 0, y: 0 }); expect(alongWalk([L[0]], steps(5)).size).toBe(0); expect(alongWalk(L, []).size).toBe(0)
  })
  // Two photos of a round of an hour: neither was at the end of it.
  it.each([['every photo', 99], ['two or three photos of the whole way', 0]] as const)('against walkers who stop and hurry, what it says of its error holds: %s', (_, keep) => {
    let inside = 0, all = 0, sum = 0
    for (let seed = 1; seed <= 40; seed++) {
      const r = dice(seed), way: PlanPoint[] = [{ x: 0, y: 0 }]; for (let i = 0; i < 9; i++) { const p = way[way.length - 1]; way.push(i % 2 ? { x: p.x, y: p.y + (r() - 0.3) * 9 } : { x: p.x + (r() - 0.3) * 12, y: p.y }) }
      const l = [0]; for (let i = 1; i < way.length; i++) l.push(l[i - 1] + away(way[i - 1], way[i]))
      const put = (s: number): PlanPoint => { let i = 1; while (i < way.length - 1 && l[i] < s) i++; const u = l[i] > l[i - 1] ? (s - l[i - 1]) / (l[i] - l[i - 1]) : 0; return { x: way[i - 1].x + (way[i].x - way[i - 1].x) * u, y: way[i - 1].y + (way[i].y - way[i - 1].y) * u } }
      const truth: Array<{ at: string; p: PlanPoint }> = []
      let s = 0, t = 0
      while (s < l[l.length - 1]) { truth.push({ at: clock(t), p: put(s) }); const go = r() < 0.35 ? 0 : r() * 5; s += go; t += 5 + go / (0.4 + r()) + (r() < 0.2 ? r() * 200 : 0) }
      if (!keep) { const few = new Set([r(), r(), r()].map((x) => Math.floor(x * truth.length))); truth.splice(0, truth.length, ...truth.filter((_, i) => few.has(i))) }
      // Drawn by hand: every corner off by up to a metre.
      const drawn = way.map((p) => ({ x: p.x + (r() - 0.5) * 2, y: p.y + (r() - 0.5) * 2 })), w = alongWalk(drawn, truth.map((x, i) => ({ id: `${i}`, at: x.at, sure: null })))
      truth.forEach((x, i) => { const g = w.get(`${i}`)!, d = away(g.at, x.p); all++; sum += d; if (d <= g.margin) inside++ })
    }
    console.info(`walk: ${all} photos, ${(sum / all).toFixed(1)} m off on average, ${Math.round((100 * inside) / all)} % inside what it says`)
    expect(inside / all).toBeGreaterThan(0.9)
  })
  it('from what is written of each photo: another floor, no hour and taken back are not on it', () => {
    const by = { id: 'w', at: '', by: 'Ana' }, walk: Said = { ...by, what: 'walk', value: { path: L, storey: 'P1' }, d: 'v1' }
    const p = (id: string, at: string | null, said: Said[] = [walk]): Proof => ({ id, name: id, read: { at }, said } as unknown as Proof)
    const w = walkPlaces([p('a', clock(0)), p('b', clock(60)), p('c', clock(120)), p('day', '2026-01-05'), p('up', clock(30), [walk, { ...by, id: 's', what: 'storey', value: 'P2', how: 'by-hand' }]), p('back', clock(10), [{ ...walk, undone: 'x' } as Said]), p('hand', clock(90), [walk, { ...by, id: 'h', what: 'where', value: { x: 10, y: 5 }, d: 'v1', margin: 0.5 }])])
    expect([...w.keys()]).toEqual(['a', 'b', 'c']); expect(w.get('b')).toMatchObject({ value: { x: 10, y: 0 }, from: 'deduced', how: 'walk' })
  })
})

describe('a walk and what the phones said', () => {
  const by = { at: '', by: '' }, walk = { ...by, id: 'w', what: 'walk', value: { path: [{ x: 0, y: 0 }, { x: 10, y: 0 }], storey: 'g' }, d: 'v' }
  const p = (id: string, m: number): Proof => ({ id, name: '', read: { at: `2026-01-05T09:0${m}:00` }, said: [walk] }) as unknown as Proof
  const all = [p('a', 0), p('b', 1), p('c', 2)], phone = (x: number, y: number, margin: number | null) => (q: Proof) => (q.id === 'b' ? { value: { x, y }, from: 'file' as const, how: 'device-place' as const, margin } : null)
  it('a phone that says somewhere else keeps its place', () => expect([...walkPlaces(all, phone(5, 30, 4)).keys()]).toEqual(['a', 'c']))
  it('a phone that agrees and is coarser gives way', () => expect([...walkPlaces(all, phone(6, 2, 20)).keys()]).toEqual(['a', 'b', 'c']))
  it('a phone that is finer stays', () => expect([...walkPlaces(all, phone(5, 0, 0.5)).keys()]).toEqual(['a', 'c']))
})
