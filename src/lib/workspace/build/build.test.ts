// @vitest-environment node
// Against a truth written before, by a reader that shares nothing with ours
// (scripts/build-timeline/truth.py). The bridge is not in the repository:
// BRIDGE=<bridge_bim.ifc> BRIDGE_TRUTH=<its json> vitest run <this file>
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { dayOf, isoDay, isoOf, lastDay, weekOf } from './days'
import { piecesOf, type Build } from './pieces'
import { readBuild } from './read'
import { areDays, orderOf, sayDay } from './say-day'
import { between, countsOf, stateOf, Sweep, weeksOf } from './state'
import type { BuildFile } from './types'

const DIR = 'fixtures/build-timeline/'
const bytesOf = (p: string): Uint8Array => new Uint8Array(readFileSync(p))
/** `piece`: how much is read at a time. */
const open = (b: Uint8Array, piece?: number): Promise<BuildFile> => readBuild((at, n) => b.subarray(at, Math.min(b.length, at + (n > 4096 ? piece ?? n : n))), b.length)
const house = (n: string): Promise<BuildFile> => open(bytesOf(`${DIR}house-${n}.ifc`))
const WORDS = ['not', 'going', 'done', 'taking', 'gone'] as const
interface Truth { days: Record<string, Record<string, string[]>>; [k: string]: unknown }
const daysOf = (f: BuildFile, b: Build, days: string[]): Truth['days'] => Object.fromEntries(days.map((x) => {
  const got: Record<string, string[]> = {}; for (const p of b.pieces) (got[WORDS[stateOf(p, isoDay(x)!)]] ??= []).push(f.things[p.t].g)
  return [x, Object.fromEntries(Object.entries(got).map(([k, l]) => [k, l.sort()]))]
}))
function same(f: BuildFile, truth: Truth): void {
  const b = piecesOf(f), titles = f.tasks.filter((t) => t.title).length
  expect({ tasks: f.tasks.length, titles, idle: b.idle, pieces: b.pieces.length, given: b.pieces.filter((p) => p.via >= 0).length, several: b.pieces.filter((p) => p.tasks.length > 1 && p.via < 0).length, used: b.used.length, only_other: b.other.length, bare: b.bare.length, waits: f.waits.length, first: isoOf(b.first), last: isoOf(b.last) })
    .toEqual({ tasks: truth.tasks, titles: truth.titles, idle: truth.idle, pieces: truth.pieces, given: truth.given, several: truth.several, used: truth.used, only_other: truth.only_other, bare: truth.bare, waits: truth.waits, first: truth.first, last: truth.last })
  expect(daysOf(f, b, Object.keys(truth.days))).toEqual(truth.days)
}

describe('the days of a file', () => {
  it('are the ones of the calendar, whatever the hour, the zone and this computer say', () => {
    expect(isoDay('2026-11-23T23:59:00+14:00')).toBe(dayOf(2026, 11, 23)); expect(isoDay('2026-11-23T00:01:00-11:00')).toBe(dayOf(2026, 11, 23)); expect(isoDay('20261123')).toBe(dayOf(2026, 11, 23)); expect(isoDay('2026-02-30')).toBeNull(); expect(isoDay('hoy')).toBeNull()
    expect(isoOf(isoDay('2027-03-28T02:30:00')!)).toBe('2027-03-28'); expect(isoOf(weekOf(isoDay('2027-01-03')!))).toBe('2026-12-28'); expect(isoOf(weekOf(isoDay('2026-12-28')!))).toBe('2026-12-28')
  })
  it('an end at midnight is of the day before only when the duration says so', () => {
    const e = (a: string, b: string, d: string): string => isoOf(lastDay(a, b, d)!)
    expect(e('2027-03-04T00:00:00', '2027-03-09T00:00:00', 'P5D')).toBe('2027-03-08'); expect(e('2027-03-04T00:00:00', '2027-03-09T00:00:00', 'P1W')).toBe('2027-03-09'); expect(e('2027-03-04T00:00:00', '2027-03-09T00:00:00', '')).toBe('2027-03-09'); expect(e('2027-03-04T08:00:00', '2027-03-09T08:00:00', 'P5DT0H0M')).toBe('2027-03-09')
  })
  it('written by a person: the column says which number is the month, or nobody knows', () => {
    expect(sayDay('3/4/2027', 'dmy')).toBe(dayOf(2027, 4, 3)); expect(sayDay('3/4/27', 'mdy')).toBe(dayOf(2027, 3, 4)); expect(sayDay('2027年4月3日', 'dmy')).toBe(dayOf(2027, 4, 3)); expect(sayDay('2027/4/3', 'mdy')).toBe(dayOf(2027, 4, 3)); expect(sayDay('4 m', 'dmy')).toBeNull()
    expect(orderOf(['03/04/2027', '23/04/2027'], 'mdy')).toEqual({ order: 'dmy', sure: true }); expect(orderOf(['03/04/2027', '04/23/2027'], 'dmy')).toEqual({ order: 'mdy', sure: true }); expect(orderOf(['03/04/2027'], 'dmy')).toEqual({ order: 'dmy', sure: false }); expect(orderOf(['2027-04-03'], 'dmy').sure).toBe(true)
    expect(areDays(['InstallationDate'])).toBe(false); expect(areDays(['1', '2'])).toBe(false)
  })
})

describe('made-up files', () => {
  it.each(['planned-and-real', 'second-version'])('%s is what the other reader says', async (n) => { same(await house(n), JSON.parse(readFileSync(`${DIR}house-${n}.truth.json`, 'utf8')) as Truth) })
  it('cut anywhere, it is read the same', async () => { const b = bytesOf(`${DIR}house-planned-and-real.ifc`), whole = await open(b); for (const n of [17, 1000, 4099]) expect(await open(b, n)).toEqual(whole) })
  it('of the old version is the same house with the same days, and the kind of each task is not known', async () => {
    const f = await house('2x3'), g = await house('planned-and-real'), a = piecesOf(f), b = piecesOf(g)
    expect(f.schema).toBe('IFC2X3'); expect(a.inward).toBe(true); expect(f.tasks.map((t) => [t.n, t.plan])).toEqual(g.tasks.map((t) => [t.n, t.plan])); expect(new Set(f.tasks.map((t) => t.type))).toEqual(new Set(['']))
    const at = (x: BuildFile, y: Build, n: string): unknown => { const p = y.pieces.find((q) => x.things[q.t].n === n)!; return [p.b0, p.b1] }
    for (const n of ['Cimentación', 'Forjado 1', 'Pilar 2.3', 'Tramo 2', 'Cubierta plana', 'Muro 2.1']) expect(at(f, a, n), n).toEqual(at(g, b, n))
  })
  it('what really happened, only where somebody wrote it', async () => {
    const f = await house('planned-and-real'), b = piecesOf(f, { which: 'real' }), of = (n: string): string[] | undefined => { const p = b.pieces.find((q) => f.things[q.t].n === n); return p && [p.b0, p.b1].map((d) => (d === 0x3fffffff ? 'open' : isoOf(d))) }
    expect(of('Cimentación')).toEqual(['2027-03-04', '2027-03-10']); expect(of('Forjado 0')).toEqual(['2027-03-09', '2027-03-17']); expect(of('Forjado 1')).toEqual(['2027-03-23', 'open']); expect(of('Forjado 2')).toBeUndefined(); expect(b.dayless.map((x) => f.things[x].n)).toContain('Forjado 2')
    expect(of('Andamio')).toEqual(['2027-03-15', '2027-03-16']); expect(isoOf(b.last)).toBe('2027-03-23')
  })
  it('two schedules are told apart', async () => {
    const f = await house('two-schedules'); expect(f.schedules.map((s) => [s.n, s.kind, s.tasks])).toEqual([['Plan de ahora', 'planned', 25], ['Línea base', 'baseline', 25]])
    const roof = (k: number): string => { const b = piecesOf(f, { schedule: k }); return isoOf(b.pieces.find((q) => f.things[q.t].n === 'Cubierta plana')!.b0) }
    expect([roof(0), roof(1)]).toEqual(['2027-05-10', '2027-05-03'])
  })
  it('with no tasks, it proposes the properties that tell some elements from others, and only those', async () => {
    const f = await house('phases'), n = (k: number): number => f.clues[k].of.reduce((a, v) => a + Number(v >= 0), 0)
    expect(f.clues.map((c) => [c.set, c.name, c.what, c.values.length])).toEqual([['Obra', 'Fecha de montaje', 'day', 9], ['Obra', 'Fase de obra', 'phase', 3]]); expect([n(0), n(1)]).toEqual([33, 39])
    const none = await house('no-dates'); expect([none.tasks, none.clues]).toEqual([[], []]); expect(none.things.length).toBe(41)
  })
})

describe('moving along the days', () => {
  it('only what changes is said, and adds up to the same', async () => {
    const f = await house('planned-and-real'), b = piecesOf(f), s = new Sweep(b.pieces), seen = new Map<number, number>()
    for (const d of [b.first - 1, b.first, b.last, b.first + 20, b.last + 1, b.first - 5]) { s.to(d).forEach((l, k) => l.forEach((i) => seen.set(i, k))); expect([...seen].sort((x, y) => x[0] - y[0]).map((x) => x[1])).toEqual(b.pieces.map((p) => stateOf(p, d))) }
    expect(s.to(b.first - 5).flat()).toEqual([]); expect(countsOf(s.states)).toEqual({ not: 38, going: 0, done: 1, taking: 0, gone: 0 })
  })
  it('the weeks count the pieces that are worked on in them, and say what begins and ends', async () => {
    const f = await house('planned-and-real'), b = piecesOf(f), w = weeksOf(b), days = (i: number): number[] => Array.from({ length: 7 }, (_, k) => w[i].at + k)
    expect(isoOf(w[0].at)).toBe('2027-03-01'); expect(isoOf(w[w.length - 1].at)).toBe('2027-05-24')
    w.forEach((x, i) => expect(x.going, isoOf(x.at)).toBe(b.pieces.filter((p) => days(i).some((d) => [1, 3].includes(stateOf(p, d)))).length))
    const first = between(b, w[0].at, w[0].at + 6), name = (l: number[]): string[] => l.map((i) => f.things[b.pieces[i].t].n); expect([name(first.begins), name(first.ends), name(first.down)]).toEqual([['Cimentación'], [], ['Caseta vieja']])
  })
})

const { BRIDGE, BRIDGE_TRUTH } = process.env
describe.skipIf(!BRIDGE || !BRIDGE_TRUTH)('the bridge', () => {
  it('is what the other reader says, in the ten days, one by one', async () => {
    const at = performance.now(), f = await open(bytesOf(BRIDGE!)); console.info(`read in ${Math.round(performance.now() - at)} ms`, f.clues.map((c) => `${c.set}.${c.name} ${c.what} ${c.values.length}`))
    same(f, JSON.parse(readFileSync(BRIDGE_TRUTH!, 'utf8')) as Truth)
  })
})
