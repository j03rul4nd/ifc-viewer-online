// The same versions in two orders: what one of them did is one thing.
import { expect, it } from 'vitest'
import type { ClashRun } from '../round-clash/types'
import { ofItself, wentWith } from './itself'
import type { ClashTrend } from './types'

const el = (d: number, g: string) => ({ d, g, n: g, c: 'IFCWALL' }), cross = (a: [number, string], b: [number, string]) => ({ a: el(...a), b: el(...b), kind: 'hard' as const, at: [0, 0, 0] as [number, number, number] })
/** Pipes v2 with the walls and the beams of today: it moved the drain and the riser. The beam that the riser met moved too, in its own version. */
const run = (o: Partial<ClashRun> = {}, a: object = {}): ClashRun => ({
  v: 1, id: 'S3', sides: [{ deliveryId: 'A3', stream: 'A' }, { deliveryId: 'P2', stream: 'P' }, { deliveryId: 'S3', stream: 'S' }], notChecked: [],
  clashes: [cross([0, 'wall'], [1, 'waste']), cross([0, 'new wall'], [1, 'cold']), cross([0, 'post'], [1, 'riser'])],
  affected: [{ d: 1, from: { deliveryId: 'P1' }, items: [{ x: el(0, 'post'), e: el(1, 'riser'), had: 'none', has: 'cross' }], total: 1, counts: [], changed: 2, went: [{ x: el(0, 'toilet wall'), e: el(1, 'drain') }, { x: el(0, 'short wall'), e: el(1, 'vent'), gone: true }], ...a }], ...o,
} as unknown as ClashRun)
const trend = (...s: string[]): ClashTrend => ({ fromId: 'x', counts: { new: s.filter((x) => x === 'new').length, same: s.filter((x) => x === 'same').length, resolved: 0, gone: 0, unknown: s.filter((x) => x === 'unknown').length }, now: s.map((state) => ({ state })), before: [] }) as unknown as ClashTrend

it('new is what it brought, whatever the search before it had, and what was not told is not told', () => {
  for (const before of [trend('same', 'new', 'new'), trend('same', 'same', 'same'), trend('new', 'new', 'new')]) { const t = ofItself(run(), before, 'P2', 'P1'); expect(t.now.map((x) => x.state)).toEqual(['same', 'same', 'new']); expect(t.counts).toMatchObject({ new: 1, same: 2 }) }
  expect(ofItself(run(), trend('unknown', 'new', 'new'), 'P2', 'P1').now.map((x) => x.state)).toEqual(['unknown', 'same', 'new'])
})
it('what it solved, with the names, and what it took away', () => {
  expect(wentWith(run(), 'P2', 'P1')!.map((x) => [x.clash.a.g, x.clash.b.g, x.is])).toEqual([['toilet wall', 'drain', 'resolved'], ['short wall', 'vent', 'gone']])
})
it('where it was not measured whole, or against another version, the searches say it as before', () => {
  const t = trend('new', 'new', 'new'), side = { side: { deliveryId: 'M1' }, why: 'too-big' }
  for (const r of [run({}, { went: undefined }), run({}, { failed: 'no-file' }), run({}, { whole: { by: [1, 0, 0], n: 9 } }), run({}, { total: 3000 }), run({ cut: true } as Partial<ClashRun>), run({ notChecked: [side] } as unknown as Partial<ClashRun>), run({ affected: undefined })]) { expect(ofItself(r, t, 'P2', 'P1')).toBe(t); expect(wentWith(r, 'P2', 'P1')).toBeNull() }
  expect(wentWith(run(), 'P2', 'P0')).toBeNull(); expect(wentWith(run(), 'A3', 'A2')).toBeNull(); expect(wentWith(null, 'P2', 'P1')).toBeNull()
  // With nothing before it, nothing is new.
  const first = { ...t, fromId: null }; expect(ofItself(run(), first, 'P2', 'P1')).toBe(first)
})
