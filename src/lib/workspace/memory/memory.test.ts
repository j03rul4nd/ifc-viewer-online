import { afterEach, describe, expect, it } from 'vitest'
import { EVERY, LAST_PHOTO_DAYS, type Memory } from './data'
import { between } from './between'
import { onDay, type DayState } from './day'
import { daysOf, happened, lastDay, stepFrom, type Thing } from './happened'
import { at, dayN, LOG, made, PAPERS, photo, PHOTOS, PROJECT, ROWS, TOKYO, TRUTH, type Truth } from './made'
import type { Row } from '../../evidence/rows'
import type { Issue } from '../issues/model'
import type { Delivery, Project } from '../projects/model'

const nOf = (day: string): number => Math.round((Date.parse(day) - Date.parse(dayN(0))) / 86400000)
const word = (t: Thing): string => {
  const what = t.kind === 'version' ? `${t.stream} ${t.d.label}` : t.kind === 'built' ? `${t.line.state} ${t.line.ids.join()}` : t.kind === 'issue' ? `${t.was} ${t.i.n}` : t.kind === 'plan' ? t.o.name : t.kind === 'scan' || t.kind === 'document' ? t.p.name : t.kind === 'walk' ? t.walk.name : t.id
  return `${t.kind} ${what}${t.brought ? ` (${nOf(t.brought)})` : ''}`
}
const numbers = (l: readonly Issue[]): string => l.map((i) => i.n).sort().join(' ')
const truthOf = (s: DayState): Truth => ({
  things: s.things.map(word),
  models: s.models.map((m) => `${m.stream} ${[m.d?.label ?? (m.gone.length ? '' : '-'), ...m.gone.map((g) => g.label)].filter(Boolean).join('+')}`).join(' · '),
  open: numbers(s.issues!.open), closed: numbers(s.issues!.closed),
  built: [...s.built!.of].map(([g, o]) => `${g} ${o.state}`).sort().join(' · '),
  plan: s.plans!.map((v) => `${v.o.name}${v.doubt ? ` ${v.doubt}` : ''}`).join(' · '),
  floors: s.floors!.map((f) => `${f.name} ${f.ago}`).join(' · '),
})

describe('the made project, day by day', () => {
  for (const [n, truth] of TRUTH.entries()) {
    it(`day ${n}, in Lisbon`, () => { expect(truthOf(onDay(made('Europe/Lisbon'), dayN(n)))).toEqual(truth) })
    it(`day ${n}, in Tokyo`, () => { expect(truthOf(onDay(made('Asia/Tokyo'), dayN(n)))).toEqual({ ...truth, ...TOKYO[n] }) })
  }
  it('what is of no day is said apart, and what has a day that has not come', () => {
    const h = happened(made('Europe/Lisbon'))
    expect(h.undated.map((x) => `${x.kind} ${x.id}`)).toEqual(['photo none', 'document off']); expect(h.ahead.map((x) => x.id)).toEqual(['ahead'])
  })
  it('the line stops where something happened, and goes from one to the next', () => {
    const h = happened(made('Europe/Lisbon')), days = daysOf(h)
    expect(days.map((x) => nOf(x.day))).toEqual([10, 9, 8, 7, 6, 5, 4, 3, 2, 1]); expect(nOf(lastDay(h)!)).toBe(10)
    expect(stepFrom(h, dayN(1))).toEqual({ before: null, after: dayN(2) })
    // Without the issues and the plans, day 3 has nothing: it is jumped over.
    const few = EVERY.filter((k) => k !== 'issue' && k !== 'plan'); expect(stepFrom(h, dayN(4), few)).toEqual({ before: dayN(2), after: dayN(5) })
  })
})

describe('what is known and what is not', () => {
  const base = made('Europe/Lisbon')
  it('what could not be read is said, and is not "none"', () => {
    const s = onDay({ ...base, log: null, issues: null, proofs: null, papers: null, rows: null }, dayN(4))
    expect(s.unread).toEqual(['built', 'walk', 'photo', 'scan', 'plan', 'document', 'issue', 'decision']); expect([s.issues, s.built, s.plans, s.floors]).toEqual([null, null, null, null])
  })
  it('an issue that came closed, without its history: nobody knows the day it was closed', () => {
    const i = { ...made('Europe/Lisbon').issues![1], status: 'closed' as const }, s = onDay({ ...base, issues: [i] }, dayN(4))
    expect(s.issues!.closed.map((x) => x.n)).toEqual([2]); expect(s.issues!.unsure.map((x) => x.n)).toEqual([2])
  })
  it('only a model, only photos, and nothing at all', () => {
    const none: Memory = { ...base, project: { ...PROJECT, deliveries: [] }, log: [], issues: [], proofs: [], papers: [], map: null, rows: [] }
    expect(lastDay(happened(none))).toBeNull(); expect(onDay(none, dayN(3)).things).toEqual([])
    expect(lastDay(happened({ ...none, project: PROJECT }))).toBe(dayN(9))
    const only = onDay({ ...none, proofs: PHOTOS }, dayN(4)); expect(only.models).toEqual([]); expect(only.things).toHaveLength(3)
  })
  it('the version of a set that was deleted is told on the day of the set, though nobody knows its name', () => {
    const row = { v: 1, id: 'st:1', projectId: 'p', kind: 'set', said: [{ id: '1', at: at(9, '10:00'), by: '', from: 'person', set: { name: 'x', day: dayN(2), sides: [{ stream: 'M', delivery: 'old', position: null }] } }] } as unknown as Row
    expect(onDay({ ...base, rows: [...ROWS, row] }, dayN(2)).models.find((m) => m.stream === 'M')).toMatchObject({ d: null, gone: [{ id: 'old', label: '' }] })
  })
  it('an option that was being tried is not in the day: neither on the line nor in what counted', () => {
    const p = { ...PROJECT, deliveries: [...PROJECT.deliveries, { ...PROJECT.deliveries[0], id: 'opt', stream: 'A~oB', at: at(3, '09:00') } as Delivery] } as Project, s = onDay({ ...base, project: p }, dayN(3))
    expect(s.things.map((x) => x.id)).not.toContain('opt'); expect(s.models.map((m) => m.stream)).toEqual(['A', 'S', 'M'])
  })
})

describe('floors without photos', () => {
  const base = made('Europe/Lisbon'), day = (n: number, floor: string): ReturnType<typeof photo> => photo(`${floor}${n}`, `${dayN(n)}T10:00:00`, at(n, '11:00'), floor)
  const gaps = (n: number, l: ReturnType<typeof photo>[], half?: string[]): string[] => onDay({ ...base, today: dayN(60), rows: [], proofs: l, ...(half ? { half: new Set(half) } : {}) }, dayN(n)).gaps!.map((f) => `${f.name} ${f.ago}`)
  it('is told only while there is work: photos of another floor since, or something half built', () => {
    expect(gaps(19, [day(0, 'L3'), day(18, 'L1')])).toEqual(['L3 19'])
    expect(gaps(19, [day(0, 'L3')])).toEqual([]); expect(gaps(19, [day(0, 'L3')], ['L3'])).toEqual(['L3 19']); expect(gaps(19, [day(0, 'L3')], ['L1'])).toEqual([])
  })
  it('a floor that never had any is not told, nor one with some of this week', () => { expect(gaps(19, [day(13, 'L3'), day(18, 'L1')])).toEqual([]); expect(gaps(30, [day(30 - LAST_PHOTO_DAYS, 'L3'), day(29, 'L1')])).toEqual(['L3 7']) })
  it('a photo that came later counts from the day it was taken', () => { expect(gaps(9, [day(0, 'L3'), photo('late', `${dayN(8)}T10:00:00`, at(30, '10:00'), 'L3'), day(9, 'L1')])).toEqual([]) })
})

describe('the hour changes', () => {
  const tz = process.env.TZ
  afterEach(() => { process.env.TZ = tz })
  const inMadrid = (when: string): string => { process.env.TZ = 'Europe/Madrid'; const { dayOf: _, ...m } = made('Europe/Lisbon'); return happened({ ...m, log: [], issues: [], proofs: [], papers: [], map: null, rows: [], project: { ...PROJECT, deliveries: [{ ...PROJECT.deliveries[0], at: when }] }, today: '2026-12-31' }).things[0].day }
  it('in March and in October a version is of the day of the clock on the wall', () => {
    expect(inMadrid('2026-03-28T22:59:00Z')).toBe('2026-03-28'); expect(inMadrid('2026-03-28T23:01:00Z')).toBe('2026-03-29')
    expect(inMadrid('2026-03-29T21:59:00Z')).toBe('2026-03-29'); expect(inMadrid('2026-03-29T22:01:00Z')).toBe('2026-03-30')
    expect(inMadrid('2026-10-25T22:59:00Z')).toBe('2026-10-25'); expect(inMadrid('2026-10-25T23:01:00Z')).toBe('2026-10-26')
  })
  it('the days without photos are days of the calendar, also over the change', () => {
    process.env.TZ = 'Europe/Madrid'; const l = [photo('a', '2026-03-28T10:00:00', '2026-03-28T10:00:00Z', 'L3'), photo('b', '2026-04-05T10:00:00', '2026-04-05T10:00:00Z', 'L1')]
    const { dayOf: _, ...m } = made('Europe/Lisbon'); expect(onDay({ ...m, proofs: l, rows: [], today: '2026-04-30' }, '2026-04-05').gaps!.map((f) => f.ago)).toEqual([8])
  })
})

describe('what is different between two days', () => {
  const base = made('Europe/Lisbon')
  it('from day 3 to day 9, by hand', () => {
    const b = between(base, dayN(3), dayN(9))
    expect(b.versions.map((t) => `${t.stream} ${t.d.label}`)).toEqual(['A v2', 'M v1', 'S v3'])
    expect(b.models).toEqual([{ stream: 'A', from: 'A-v1', to: 'A-v2' }, { stream: 'S', from: 'S-v1', to: 'S-v3' }, { stream: 'M', from: null, to: 'M-v1' }])
    // The first wall, said to be done before, is not any more; the third one began.
    expect(b.built!.map((x) => `${x.g} ${x.from ?? '-'} ${x.to}`)).toEqual(['g1 done none', 'g3 - part'])
    expect([numbers(b.issues!.opened), numbers(b.issues!.closed), numbers(b.issues!.reopened), numbers(b.issues!.openNow)]).toEqual(['1', '', '', '1 2'])
    expect(b.things.filter((t) => t.kind === 'photo')).toHaveLength(4)
    // Written this week, about days of before.
    expect(b.late.map(word)).toEqual(['built done g1,g2 (6)', 'issue opened 2 (7)'])
  })
  it('closed and opened again in it: at the end it is open, and that is what is said', () => {
    const b = between(base, dayN(6), dayN(8)); expect([numbers(b.issues!.opened), numbers(b.issues!.closed), numbers(b.issues!.reopened)]).toEqual(['', '', ''])
    expect(numbers(between(base, dayN(5), dayN(7)).issues!.closed)).toBe('1'); expect(numbers(between(base, dayN(7), dayN(8)).issues!.reopened)).toBe('1')
  })
  it('a week with nothing, and one that begins before the project', () => {
    const quiet = between({ ...base, today: dayN(40) }, dayN(20), dayN(26)); expect([quiet.things, quiet.models, quiet.built, quiet.late]).toEqual([[], [], [], []])
    const first = between(base, dayN(-4), dayN(2)); expect(first.versions.map((t) => t.d.id)).toEqual(['A-v1', 'S-v1']); expect(numbers(first.issues!.opened)).toBe('2'); expect(first.built!.map((x) => x.g)).toEqual(['g1', 'g2'])
  })
  it('what could not be read is not "nothing"', () => { const b = between({ ...base, issues: null, rows: null }, dayN(3), dayN(9)); expect([b.issues, b.built]).toEqual([null, null]); expect(b.unread).toContain('issue') })
})

it('500 photos and 40 versions: every day of the line in less than a second', () => {
  const base = made('Europe/Lisbon'), { dayOf: _, ...own } = base
  const many: Memory = { ...own, today: '2027-01-01', project: { ...PROJECT, deliveries: Array.from({ length: 40 }, (_x, k) => ({ ...PROJECT.deliveries[0], id: `d${k}`, stream: 'ASMEP'[k % 5], label: `v${k}`, at: at(k * 5, '09:00') }) as Delivery) },
    proofs: Array.from({ length: 500 }, (_x, k) => photo(`x${k}`, `${dayN(k % 200)}T10:00:00`, at((k % 200) + 1, '10:00'), `Level ${k % 9}`)), papers: PAPERS, log: LOG,
    rows: Array.from({ length: 200 }, (_x, k) => ({ v: 1, id: `bu:${k}`, projectId: 'p', kind: 'built', said: [{ id: `${k}`, at: at(k, '12:00'), by: '', from: 'person', set: { state: 'done', ids: Array.from({ length: 50 }, (_y, j) => `g${k}-${j}`), d: 'd1', s: 'S', day: dayN(k) } }] }) as unknown as Row) }
  const from = performance.now(), h = happened(many), first = onDay(many, dayN(150), h), one = performance.now() - from
  for (const { day } of daysOf(h)) onDay(many, day, h)
  expect(first.floors).toHaveLength(9); expect(one).toBeLessThan(1000)
})

it('a file attached to a day is of that day; attached to a wall, nobody asks for its date', () => {
  const doc = PAPERS.find((p) => p.id === 'off')!, tied = (id: string, to: 'day' | 'element', at: string) => ({ ...doc, id, name: `${id}.pdf`, said: [{ id: 's', at: doc.addedAt, by: 'Nuria', what: 'link' as const, value: { to, id: at }, from: 'person' as const }] })
  const h = happened({ ...made('UTC'), papers: [...PAPERS, tied('guarantee', 'element', 'wall'), tied('delivery note', 'day', dayN(3))] })
  expect(h.things.filter((t) => t.kind === 'document' && t.id === 'delivery note').map((t) => t.day)).toEqual([dayN(3)])
  expect(h.undated.map((x) => x.id)).toEqual(['none', 'off'])
})
