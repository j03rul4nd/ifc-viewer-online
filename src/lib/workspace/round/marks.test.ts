import { describe, expect, it } from 'vitest'
import { marksOf, stepOf } from './marks'
import type { Round } from './types'

const change = (kind: string, kinds: string[] = [kind]) => ({ kind, kinds, el: { g: kind, c: 'IFCWALL', n: '' } })
const model = (changes: unknown[], byKind: Record<string, number>, more = {}) => ({ model: { changes, byKind, notCompared: {}, ...more } }) as unknown as Round
describe('the three marks', () => {
  it('count what came, went, moved or has another shape, and not what only has another type or other data', () => {
    const l = [change('added'), change('added'), change('removed'), change('moved'), change('reshaped'), change('type_changed', ['type_changed', 'moved']), change('type_changed'), change('properties_changed')]
    expect(marksOf(model(l, { added: 2, removed: 1, moved: 1, reshaped: 1, type_changed: 2, properties_changed: 1 }))).toEqual({ added: 2, changed: 3, removed: 1, reshaped: 2 })
  })
  it('say how many there are when the list is cut, and nothing when nobody compared', () => {
    expect(marksOf(model([change('added')], { added: 9000, moved: 3 }))).toEqual({ added: 9000, changed: 3, removed: 0, reshaped: 0 })
    expect(marksOf(model([], {}, { failure: 'no-file' }))).toBeNull(); expect(marksOf(model([], {}, { scale: 1000 }))).toBeNull()
  })
  const round = (counts: object, unknown: boolean[] = []) => ({ counts: { fixed: 0, same: 0, new: 0, gone: 0, unknown: unknown.length, ...counts }, items: unknown.map((old) => ({ state: 'unknown', ...(old ? { old: true } : {}) })) }) as unknown as Round
  it('the example: ten became five', () => { expect(stepOf(round({ fixed: 6, gone: 1, same: 3, new: 2 }))).toMatchObject({ before: 10, now: 5 }) })
  it('does not say how many there were when nobody knows', () => {
    expect(stepOf(round({ same: 2 }, [false, true]))).toMatchObject({ now: 3, before: null }); expect(stepOf(round({ same: 2 }, [true]))).toMatchObject({ now: 2, before: 3 })
    expect(stepOf({ ...round({ same: 2 }), counts: { fixed: 0, same: 2, new: 0, gone: 0, unknown: 5 } } as Round)).toBeNull()
  })
})
