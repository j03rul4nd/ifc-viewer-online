import { describe, expect, it } from 'vitest'
import { refill } from './refill'
import type { Job } from './shoot'

const job = (o: Partial<Job>): Omit<Job, 'id'> => ({ models: [{ key: 'A' }, { key: 'B', place: { dx: 1 } as never }], theme: 'light', photo: { width: 8, height: 5 }, clip: null, ...o }), blob = async (): Promise<null> => null
const sources = [{ key: 'A', blob }, { key: 'B', blob }]

describe('a small piece of a heavy file', () => {
  it('is read alone, stands where its model does, and is painted there', () => {
    const r = refill(job({ painted: [{ model: 0, guids: ['s'], color: [1, 0, 0] }, { model: 1, guids: ['p', 'q'], color: [0, 0, 1] }] }), sources, [{ model: 1, guids: ['p'] }])!
    expect(r.sources[2]).toMatchObject({ only: ['p'] }); expect(r.sources[2].key).not.toBe('B')
    expect(r.job.models[2]).toEqual({ key: r.sources[2].key, place: { dx: 1 } })
    expect(r.job.painted!.map((x) => [x.model, x.guids])).toEqual([[0, ['s']], [1, ['p', 'q']], [2, ['p']]])
    expect(r.job.filled).toBe(true)
  })
  it('one that did not move is still looked for where it was', () => {
    const r = refill(job({ painted: [{ model: 0, guids: ['p'], color: [0, 0, 0] }, { model: 1, guids: ['p'], color: [1, 0, 0], unlike: 0 }] }), sources, [{ model: 0, guids: ['p'] }, { model: 1, guids: ['p'] }])!
    expect(r.job.painted!.map((x) => [x.model, x.unlike])).toEqual([[0, undefined], [2, undefined], [1, 2], [3, 2]])
  })
  it('with nothing to read again, nothing changes', () => expect(refill(job({}), sources, [])).toBeNull())
})
