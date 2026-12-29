// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { liningOf, madeOf, type Lining } from './AxisForm'

const v: Lining = { id: null, name: ' Road ', facing: '', first: '3+240', last: '', points: [{ x: 0, y: 0 }, { x: 100, y: 0 }], level: 'l' }
describe('what is written of an axis', () => {
  it('is kept as it was said, and comes back as it was written', () => {
    const made = madeOf(v)!; expect([made.name, made.first, made.last]).toEqual(['Road', 3240, null]); expect(liningOf({ ...made, id: 'a' }, 'es')).toMatchObject({ first: '3+240', last: '', points: v.points })
    expect(madeOf({ ...liningOf({ ...made, first: 3240.125, id: 'a' }, 'es') })!.first).toBe(3240.125)
  })
  it('is not kept when a number cannot be read, when the last says nothing, or without a line', () => {
    expect([madeOf({ ...v, first: '3240' }), madeOf({ ...v, last: '3+240' }), madeOf({ ...v, first: '', last: '3+340' }), madeOf({ ...v, points: v.points.slice(1) }), madeOf({ ...v, points: [v.points[0], v.points[0]] })]).toEqual([null, null, null, null, null])
  })
})
