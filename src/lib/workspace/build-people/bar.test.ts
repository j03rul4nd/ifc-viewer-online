// @vitest-environment node
// Where a thing is on the bar, and what a later plan does to it. The days are by
// hand, from the tables of the invented job: slab 0 begins on the 8 of March in
// plan-2.csv and on the 5 in plan-3.csv.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import type { Entry } from '../work/work-all'
import { beginsOf, doneOf, movedOf, stops, whereOf } from './bar'
import { readAs, readOn } from './said'
import type { Beginning } from './way'

const SLAB = '2fi2q2WIeyAoi19tF67ZVl', M = 'structure'
const planOf = (n: number): Beginning[] => readFileSync(`fixtures/build-timeline/job/plan-${n}.csv`, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/).slice(1).map((l) => { const [guid, name, from] = l.split(';'), [d, m, y] = from.split('/'); return { guid, name, model: M, day: `${y}-${m}-${d}`, tasks: [name] } })
const in2 = planOf(2), in3 = planOf(3), all = (l: readonly Beginning[]) => (_: string, g: string): boolean => l.some((b) => b.guid === g)
const thing = (x: object): Entry => ({ start: '', due: '', of: { work: { kind: 'task', author: 'Ana', reviewers: [], comments: [] } }, who: [], col: 'todo', ...x }) as unknown as Entry
const onSlab = { day: '2027-03-10', pieces: [{ g: SLAB, m: M }], begins: '2027-03-08' }

describe('a later plan', () => {
  it('takes what is on a piece with it, and says from which day', () => {
    const e = thing({ on: onSlab }), m = movedOf(e, beginsOf(in3, all(in3), [M]))
    expect(m).toEqual({ is: 'moved', was: '2027-03-08', now: '2027-03-05', by: -3 })
    expect(whereOf(e, m)).toEqual({ from: '2027-03-07', to: '2027-03-07', own: false })
    expect(movedOf(e, beginsOf(in2, all(in2), [M]))).toBeNull()
  })
  it('does not move a day that somebody gave, nor what is on a day alone', () => {
    const given = thing({ due: '2027-03-12', on: onSlab }), m = movedOf(given, beginsOf(in3, all(in3), [M]))
    expect(m?.is).toBe('moved'); expect(whereOf(given, m)).toEqual({ from: '2027-03-12', to: '2027-03-12', own: true })
    const alone = thing({ on: { day: '2027-03-10' } }); expect(movedOf(alone, beginsOf(in3, all(in3), [M]))).toBeNull(); expect(whereOf(alone)?.from).toBe('2027-03-10')
  })
  it('without its piece leaves it on its day; a model that is hidden says nothing', () => {
    const e = thing({ on: onSlab }), without = in3.filter((b) => b.guid !== SLAB)
    expect(movedOf(e, beginsOf(without, all(without), [M]))).toEqual({ is: 'gone' }); expect(whereOf(e, { is: 'gone' })?.from).toBe('2027-03-10')
    expect(movedOf(e, beginsOf(without, all(without), ['another']))).toBeNull()
  })
  it('takes what is on a task by its name in its own model, and not in another', () => {
    const name = in2.find((b) => b.guid === SLAB)!.name, e = thing({ on: { day: '2027-03-08', tasks: [name], m: M, begins: '2027-03-08' } })
    expect(movedOf(e, beginsOf(in3, all(in3), [M]))).toMatchObject({ is: 'moved', by: -3 })
    expect(movedOf(e, beginsOf(in3.map((b) => ({ ...b, model: 'other' })), all(in3), [M, 'other']))).toEqual({ is: 'gone' })
  })
})
describe('what is counted', () => {
  it('a note is in a stage and is not one of the things to do', () => {
    expect(doneOf([thing({ as: 'note' }), thing({ col: 'done' }), thing({}), thing({})])).toMatchObject({ of: 3 })
  })
  it('a task and a note are never in the way', () => { expect([stops(thing({})), stops(thing({ as: 'note' })), stops(thing({ as: 'stage' }))]).toEqual([false, false, false]) })
})
describe('what is read back', () => {
  it('a day that is not one, or a word that is not known, is not taken', () => {
    expect([readOn({ day: 'soon' }), readOn(null), readAs('epic')].filter(Boolean)).toEqual([])
    expect(readOn({ day: '2027-03-10', pieces: [{ g: SLAB, m: M }, { x: 1 }], tasks: ['a', 2] })).toEqual({ day: '2027-03-10', pieces: [{ g: SLAB, m: M }], tasks: ['a'] })
  })
})
