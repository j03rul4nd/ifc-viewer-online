// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { saidAt, whereSays } from './axis'
import { apart, handAxes, handAxis, type HandAxis } from './axis-hand'
import type { Row } from './rows'

const v: HandAxis = { name: 'Road', facing: 'Valencia', path: [[0, 0], [100, 0], [100, 50]], first: 3240, last: null, level: 'l' }
const row = (id: string, ...said: Array<Partial<HandAxis>>): Row => ({ v: 1, id, projectId: 'p', kind: 'axis', said: said.map((set, i) => ({ id: `${id}${i}`, at: `2026-12-25T10:0${i}:00Z`, by: 'B', from: 'person', set })) })

describe('an axis that a person draws', () => {
  it('counts from the number of its first point, and from zero when nobody said it', () => {
    expect([saidAt(handAxis(v), 120).says, whereSays(handAxis(v), 3340), saidAt(handAxis({ ...v, first: null }), 120).says]).toEqual([3360, [100], 120])
  })
  it('goes backwards when the last number is less', () => { expect(saidAt(handAxis({ ...v, last: 3090 }), 150).says).toBe(3090) })
  it('is never stretched: how much the numbers and the line differ is said', () => {
    expect([apart(v), apart({ ...v, last: 3391 }), apart({ ...v, last: 3440 })]).toEqual([null, null, { said: 200, drawn: 150 }]); expect(saidAt(handAxis({ ...v, last: 3440 }), 150).says).toBe(3390)
  })
  it('the last word counts, and one that was taken off or has one point is not there', () => {
    expect(handAxes([row('b', v, { name: 'Track' }), row('a', v, { off: true }), row('c', { ...v, path: [[1, 1]] }), row('d', { ...v, path: [[1, 1], [1, 1]] })]).map((a) => [a.id, a.name, a.axis.path.length])).toEqual([['b', 'Track', 3]])
  })
})
