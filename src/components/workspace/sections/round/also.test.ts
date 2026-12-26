import { expect, it } from 'vitest'
import { alikeChange, alsoOf } from './alike'
import { deepestOf } from './asks'
import type { RoundChange } from '../../../../lib/workspace/round/types'

const wall = (more: Partial<RoundChange>): RoundChange => ({ kind: 'type_changed', kinds: ['type_changed'], el: { g: 'g', n: 'W', c: 'IFCWALL' }, match: { method: 'guid', confidence: 1 }, summary: { key: 'type_changed', params: { before: 'A', after: 'B' } }, ...more })
it('another type does not hide another shape or another place', () => {
  expect(alsoOf(wall({}))).toEqual([])
  const low = wall({ kinds: ['type_changed', 'reshaped'], delta: { sizeBefore: [1, 1, 5.85], sizeAfter: [1, 1, 3.72], volumeBefore: 2, volumeAfter: 1 } })
  expect(alsoOf(low)).toEqual([{ key: 'height_mm', params: { before: 5850, after: 3720 } }])
  expect(alsoOf(wall({ kinds: ['type_changed', 'reshaped'], delta: { sizeBefore: [1, 1, 5], sizeAfter: [1, 1, 5], volumeBefore: 10, volumeAfter: 6.1 } }))).toEqual([{ key: 'volume_m3', params: { before: 10, after: 6.1, pct: -39 } }])
  expect(alsoOf(wall({ kinds: ['type_changed', 'moved'], delta: { move: [0.1, 0, 0], moveDistance: 0.1, direction: 'E' } }))).toEqual([{ key: 'moved_mm', params: { mm: 100, dir: 'E' } }])
  // Two that do not read the same are not one row.
  expect(alikeChange(low)).not.toBe(alikeChange(wall({})))
  // Its own sentence is not said twice.
  expect(alsoOf({ ...low, kind: 'reshaped' })).toEqual([])
  // Longer and thicker: the thickness is what fills the hole.
  expect(alsoOf(wall({ kind: 'reshaped', kinds: ['reshaped'], delta: { sizeBefore: [0.2, 2, 3], sizeAfter: [0.6, 4, 3] } }))).toEqual([{ key: 'size_mm', params: { before: 200, after: 600, axis: 'x' } }])
})
it('the ground that goes deeper is said, not hidden', () => {
  const c = (depth: number, a: string): object => ({ kind: 'hard', depth, a: { c: a }, b: { c: 'IFCWALL' } }), of = (...l: object[]): unknown => deepestOf({ clashes: l, causes: [{ clashes: l.map((_, k) => k) }] } as never, [{ about: 'cause', cause: 0 }] as never)
  expect(of(c(0.19, 'IFCBEAM'), c(0.3, 'IFCGEOGRAPHICELEMENT'))).toMatchObject({ m: 0.19, ground: true })
  expect(of(c(0.4, 'IFCBEAM'), c(0.3, 'IFCGEOGRAPHICELEMENT'))).toEqual({ m: 0.4, a: 'IFCBEAM', b: 'IFCWALL' })
  expect(of(c(0.3, 'IFCGEOGRAPHICELEMENT'))).toMatchObject({ m: 0.3 })
})
