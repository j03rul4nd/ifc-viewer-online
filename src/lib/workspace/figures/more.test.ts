import { describe, expect, it } from 'vitest'
import type { Proof } from '../../evidence/types'
import type { BuiltOne } from '../round-built/said'
import type { ClashRun } from '../round-clash/types'
import type { BuildFile } from '../build/types'
import type { Shown } from '../build/said'
import { answer, thingsAt } from './answer'
import { askOf } from './ask'
import { builtFacts, paperFacts, photoFacts, plannedFacts } from './from/site'
import { clashFacts, volumeFacts } from './from/models'
import { marksOf } from './from/of'
import { PROJECTS } from './job.fixture'
import type { FactSet } from './types'

// Written by hand before the sources: three clashes and then one, five photos of which one has no day, 6 m³ and then 4.
const T = { today: '2026-04-14' }, P = PROJECTS[0], marks = marksOf([P]), [d1, d2] = marks.filter((m) => m.stream === marks[0].stream)
const ask = (q: string, set: FactSet) => answer(askOf(q)!, set, T), values = (q: string, set: FactSet) => ask(q, set).series.map((s) => s.values)
const same = (q: string, set: FactSet): void => { const a = ask(q, set); for (const s of a.series) s.values.forEach((v, i) => { const l = thingsAt(s, i); if (v !== null) expect(set.how === 'sum' ? l.reduce((n, f) => n + f.value, 0) : l.length).toBeCloseTo(v, 6) }) }
const photo = (id: string, when: string | null, by: string, kind: Proof['kind'] = 'photo'): Proof => ({ v: 1, id, projectId: P.id, kind, name: `${id}.jpg`, type: 'image/jpeg', bytes: 1, addedAt: '2026-04-13T10:00:00.000Z', by, read: { v: 1, ...(when ? { at: when } : {}) }, said: [], kept: { work: true, original: false } }) as unknown as Proof

describe('the other sources', () => {
  it('photos go by the day they were taken, and the ones without it are said', () => {
    const l = [photo('a', '2026-04-01T10:00:00', 'Ana'), photo('b', '2026-04-02T09:00:00', 'Ana'), photo('c', '2026-04-02T23:59:00', 'Luis'), photo('d', null, 'Luis'), photo('e', '2026-04-08T10:00:00', 'Ana')], set = photoFacts(l)
    const a = ask('photos.taken.week?from=2026-03-30&to=2026-04-12', set); expect(a.series[0].values).toEqual([3, 1]); expect(a.left['no-day']).toEqual(['d']); same('photos.taken.week.person?from=2026-03-30&to=2026-04-12', set)
    expect(values('photos.taken.week.person?from=2026-03-30&to=2026-04-12', set)).toEqual([[2, 1], [1, 0]])
  })
  it('documents go by the day they came', () => { expect(values('papers.came.month?from=2026-04-01&to=2026-04-14', paperFacts([photo('x', null, 'Ana', 'document'), photo('y', '2020-01-01T00:00:00', 'Ana', 'document')]))).toEqual([[2]]) })
  it('clashes by version, and what was not whole is not known', () => {
    const run = (id: string, n: number, o: Partial<ClashRun> = {}): ClashRun => ({ id, projectId: P.id, sides: [{ stream: 'A' }, { stream: 'S' }], clashes: Array.from({ length: n }, (_, i) => ({ a: { d: 0, g: `a${i}` }, b: { d: 1, g: `b${i}` } })), total: n, notChecked: [], tolerance: 0.01, ...o }) as unknown as ClashRun
    const q = `clashes.open.version?stream=${encodeURIComponent(clashFacts([P], new Map()).marks![0].stream)}`, both = (o?: Partial<ClashRun>) => clashFacts([P], new Map([[d1.id, run(d1.id, 3)], [d2.id, run(d2.id, 1, o)]]))
    const a = ask(q, both()); expect(a.series[0].values.slice(0, 2)).toEqual([3, 1]); expect(a.steps[1].cut).toBeUndefined(); same(q, both())
    expect(ask(q, both({ cut: true })).series[0].values[1]).toBeNull(); expect(ask(q, both({ notChecked: [{ side: {} as never, why: 'no-file' }] })).series[0].values[1]).toBeNull()
    // Against others than before: two lines, not one.
    expect(ask(q, both({ sides: [{ stream: 'A' }, { stream: 'M' }] as never })).steps[1].cut).toBe(true)
  })
  it('the volume is the sum of its classes', () => {
    const r = (a: number, b: number) => ({ quantities: [{ ifcClass: 'IFCWALL', countBefore: 0, countAfter: 2, volumeBefore: 0, volumeAfter: a, volumeMeasured: 2, volumeTotal: 2 }, { ifcClass: 'IFCSLAB', countBefore: 0, countAfter: 1, volumeBefore: 0, volumeAfter: b, volumeMeasured: 1, volumeTotal: 1 }, { ifcClass: 'IFCDOOR', countBefore: 0, countAfter: 0, volumeBefore: 1, volumeAfter: 0, volumeMeasured: 1, volumeTotal: 1 }] })
    const set = volumeFacts([P], new Map([[d1.id, r(4.5, 1.5)], [d2.id, r(4, 0)]]) as never), s = encodeURIComponent(set.marks![0].stream)
    expect(values(`pieces.volume.version?stream=${s}`, set)[0].slice(0, 2)).toEqual([6, 4]); same(`pieces.volume.version.kind?stream=${s}`, set); expect(ask(`pieces.volume.version?stream=${s}`, volumeFacts([P], new Map([[d1.id, null]]))).series[0].values[0]).toBeNull()
  })
  it('what is planned and what is built are two questions with the same steps', () => {
    const one = (g: string, day: string, state = 'done'): BuiltOne => ({ g, state, day, d: d1.id, s: 'A', at: '', by: 'Ana', row: 'r', since: { day, by: 'Ana' }, told: [] }) as BuiltOne
    const built = builtFacts([{ project: P.id, ones: [one('g1', '2026-04-01'), one('g2', '2026-04-08'), one('g3', '2026-04-08', 'part')] }])
    expect(values('pieces.built.week?from=2026-03-30&to=2026-04-14', built)).toEqual([[1, 2, 2]])
    const day = (s: string): number => Date.parse(`${s}T00:00:00Z`) / 86_400_000, piece = (t: number, e: string, stood = false) => ({ t, b0: day('2026-03-30'), b1: day(e), d0: -1, d1: -1, stood, tasks: [], via: -1, half: false })
    const f = { things: ['g1', 'g2', 'g3', 'g4', 'g5'].map((g) => ({ g, n: g })) } as unknown as BuildFile, shown = { build: { pieces: [piece(0, '2026-04-01'), piece(1, '2026-04-02'), piece(2, '2026-04-08'), piece(3, '2026-05-20'), piece(4, '2026-04-01', true)] }, from: 'file' } as unknown as Shown
    const plan = plannedFacts([{ project: P.id, stream: 'A', f, shown }]); expect(values('pieces.planned.week?from=2026-03-30&to=2026-04-14', plan)).toEqual([[2, 3, 3]]); same('pieces.planned.week', plan)
    // Real days are no plan, and an order of steps has no days.
    expect(plannedFacts([{ project: P.id, stream: 'A', f, shown: { ...shown, real: true } }, { project: P.id, stream: 'A', f, shown: { ...shown, names: ['1'] } }]).facts).toEqual([])
  })
})
