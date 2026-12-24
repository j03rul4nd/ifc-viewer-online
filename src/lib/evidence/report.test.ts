import { describe, expect, it } from 'vitest'
import { byPlace, isNight, writtenOf, type ShownPhoto } from './report'
import type { Row } from './rows'

const p = (id: string, level: string | null, place: string | null = null): ShownPhoto => ({ id, at: null, note: '', level, place })
describe('the report of a visit', () => {
  it('goes down from the street, and what has no place is at the end', () => {
    const g = byPlace([p('x', null, 'lost'), p('a', 'platform'), p('b', 'hall', 'Mecánica 4'), p('c', 'street'), p('d', 'hall'), p('e', 'hall', 'Mecánica 4')], ['platform', 'hall', 'street'])
    expect(g.map((x) => [x.level, x.place, x.photos.map((y) => y.id).join('')])).toEqual([['street', null, 'c'], ['hall', 'Mecánica 4', 'be'], ['hall', null, 'd'], ['platform', null, 'a'], [null, null, 'x']])
  })
  it('a shift past midnight is a night', () => { expect(isNight('2026-12-15T23:41:07', '2026-12-16T02:10:00')).toBe(true); expect(isNight('2026-12-15T09:00:00', '2026-12-15T13:00:00')).toBe(false); expect(isNight(null, null)).toBe(false) })
  it('what was written goes with a photo of the visit', () => { const rows = [{ v: 1, id: 'vi:a', projectId: 'p', kind: 'visit', said: [{ id: '1', at: '', by: '', from: 'person', set: { photo: 'a', text: 'Sealed' } }] }] as Row[]; expect(writtenOf(rows, new Set(['a']))).toEqual([{ id: 'vi:a', text: 'Sealed' }]); expect(writtenOf(rows, new Set(['b']))).toEqual([]) })
})
