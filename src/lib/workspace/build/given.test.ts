// @vitest-environment node
// The other ways to have days, and one set of days against another. The days
// expected here are the ones that fixtures/build-timeline was written with
// (scripts/build-timeline/make), copied by hand.
import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { headOf, namesOf } from '../tables/head'
import { propose } from '../tables/find'
import { readTable } from '../tables/read'
import { against, daysOf, linkOf } from './against'
import { FPS, WAIT, whichDays } from '../../build/film'
import { dayOf, isoOf } from './days'
import { listOf } from './days-list'
import { inOrder } from './given'
import { readBuild } from './read'
import { shownOf, type DaysSaid, type Shown } from './said'
import { dayColumns, indexOf, joinDays, orderIn } from './table'
import type { BuildFile } from './types'
import { waysOf } from './ways'

const DIR = 'fixtures/build-timeline/', bytes = (n: string): Uint8Array => new Uint8Array(readFileSync(`${DIR}${n}`))
const house = (n: string): Promise<BuildFile> => { const b = bytes(`house-${n}.ifc`); return readBuild((at, k) => b.subarray(at, Math.min(b.length, at + k)), b.length) }
const show = (f: BuildFile, s: Partial<DaysSaid> | null = null): Shown => { const x = shownOf(f, s); if (!x || x === 'ask') throw new Error(String(x)); return x }

describe('against', () => {
  it('what really happened, against the plan: only what both of them say', async () => {
    const f = await house('planned-and-real'); expect(waysOf(f).ways.map((w) => w.key)).toEqual(['plan', 'real']); expect(show(f).real).toBeUndefined(); expect(show(f, { from: 'file', way: 'real' }).real).toBe(true)
    const here = show(f, { from: 'file', way: 'real' }).build, a = against(here, show(f).build), of = (n: string): number | string => { const s = a.shifts.find((x) => f.things[here.pieces[x.p].t].n === n); return s ? daysOf(s) : 'not said' }
    expect(Object.fromEntries(['Cimentación', 'Forjado 0', 'Pilar 0.1', 'Forjado 1', 'Andamio', 'Caseta vieja', 'Cubierta plana'].map((n) => [n, of(n)]))).toEqual({ 'Cimentación': 2, 'Forjado 0': 2, 'Pilar 0.1': 1, 'Forjado 1': 0, Andamio: 0, 'Caseta vieja': -1, 'Cubierta plana': 'not said' })
    expect(a.shifts.find((s) => f.things[here.pieces[s.p].t].n === 'Forjado 1')!.open).toBe(true); expect(a.onlyHere).toEqual([]); expect(a.onlyThere.length).toBe(39 - here.pieces.length); expect(a.most).toBe(2)
  })
  it('two versions: the same piece by its GlobalId, and what is only in one', async () => {
    const f = await house('second-version'), g = await house('planned-and-real'), here = show(f).build, there = show(g).build, a = against(here, there, linkOf(f, g)), names = (l: number[], x: BuildFile, b: typeof here): string[] => l.map((i) => x.things[b.pieces[i].t].n)
    expect(a.shifts.length + a.onlyHere.length).toBe(here.pieces.length); expect(a.shifts.length + a.onlyThere.length).toBe(there.pieces.length)
    for (const s of a.shifts) expect(f.things[here.pieces[s.p].t].g).toBe(g.things[there.pieces[s.q].t].g)
    expect([names(a.onlyHere, f, here).length, names(a.onlyThere, g, there).length, a.later.length > 0]).toEqual([1, 1, true]); expect(isoOf(here.last) > isoOf(there.last)).toBe(true)
  })
  it('several schedules: the one that says it is the plan; with none, it is asked', async () => {
    const f = await house('two-schedules'), w = waysOf(f); expect(w.ask).toBe(false); expect(w.ways.find((x) => x.key === w.first)!.name).toBe('Plan de ahora')
    const mute: BuildFile = { ...f, schedules: f.schedules.map((s) => ({ ...s, kind: '' as const })) }; expect(shownOf(mute, null)).toBe('ask'); expect(show(mute, { from: 'file', way: w.first }).label).toBe('Plan de ahora')
  })
})

describe('days that are not in the tasks', () => {
  it.each(['house-plan.csv', 'house-plan.xlsx'])('%s: each row finds its piece, and the ones that do not are said', async (n) => {
    const f = await house('no-dates'), ix = indexOf(f), sheet = readTable(bytes(n), n).sheets.find((s) => propose(s, ix).best)!, p = propose(sheet, ix), names = namesOf(sheet, p.head), c = dayColumns(sheet, p.head, names)
    expect([names[c.start], names[c.end]]).toEqual(['Comienzo', 'Fin']); expect(p.head).toBe(headOf(sheet.rows)); const o = orderIn(sheet, p.head, [c.start, c.end], 'mdy'); expect(o).toEqual({ order: n.endsWith('.csv') ? 'dmy' : 'mdy', sure: true }) // Excel keeps the day itself: no order is needed
    const j = joinDays(f, ix, sheet, { head: p.head, column: p.best!.column, by: p.best!.by }, c.start, c.end, o.order)
    expect(j.of - j.found).toBe(2); expect(j.missing.map((m) => sheet.rows[m.row - 1][1])).toEqual(['Pilar 9.9', 'Tabique suelto']); expect([j.dayless, j.backwards]).toEqual([[], []])
    const of = (name: string): (string | null)[] => { const r = j.rows.find((x) => x[0] === f.things.find((t) => t.n === name)!.g)!; return [r[1], r[2]].map((d) => (d === null ? null : isoOf(d))) }
    expect(of('Cimentación')).toEqual(['2027-03-04', '2027-03-08']); expect(of('Cubierta plana')).toEqual(['2027-05-03', '2027-05-07'])
    // In a version that has lost a piece, the rest of the table still holds.
    const less: BuildFile = { ...f, things: f.things.map((t) => (t.n === 'Cimentación' ? { ...t, g: 'another' } : t)) }, s = show(less, { from: 'table', file: n, rows: j.rows }); expect([s.away, s.label]).toEqual([1, n])
  })
  it('a phase is an order, that a person can change, and never a day', async () => {
    const f = await house('phases'), c = f.clues.find((x) => x.what === 'phase')!, order = inOrder(c.values).map((i) => c.values[i]); expect(order).toEqual(['Fase 1', 'Fase 2', 'Fase 3'])
    const s = show(f, { from: 'property', set: c.set, name: c.name, order }), back = show(f, { from: 'property', set: c.set, name: c.name, order: [...order].reverse() }); expect(s.names).toEqual(order); expect([s.build.first, s.build.last]).toEqual([0, 2])
    s.build.pieces.forEach((p) => expect(back.build.pieces.find((q) => q.t === p.t)!.b0).toBe(2 - p.b0))
    const d = f.clues.find((x) => x.what === 'day')!, w = show(f, { from: 'property', set: d.set, name: d.name, days: 'dmy' }); expect(w.names).toBeUndefined(); expect(isoOf(w.build.first)).toBe('2027-03-11')
  })
  it('with nothing, nothing is shown', async () => { expect(shownOf(await house('no-dates'), null)).toBeNull(); expect(shownOf(await house('phases'), null)).toBeNull() })
})

describe('to take away', () => {
  it('the list of a week: what begins or ends in it, with who says it in each row', async () => {
    const f = await house('planned-and-real'), b = show(f).build, { csv, rows } = listOf(f, b, dayOf(2027, 3, 8)!, dayOf(2027, 3, 14)!, { head: ['Pieza', 'Tipo', 'Dónde', 'Empieza', 'Acaba', 'Tarea', 'Quién'], kind: (c) => c, name: (t) => f.things[t].n, by: 'Según el plan' }, 'es')
    const l = csv.replace('\uFEFF', '').trim().split('\r\n').map((r) => r.split(';')); expect(l.length).toBe(rows + 1)
    // The foundations end on Monday 8; the slab begins on the 9 and ends on the 15, in two tasks.
    expect(l.slice(1).map((r) => [r[0], r[3], r[4], r[6]])).toEqual([['Cimentación', '2027-03-04', '2027-03-08', 'Según el plan'], ['Forjado 0', '2027-03-09', '2027-03-15', 'Según el plan']])
  })
  it('the video shows every day the same time, and waits on the last one', () => {
    const l = whichDays(97, 14); expect(l.length).toBe(14 * FPS + WAIT * FPS); expect(new Set(l).size).toBe(97); expect(l[l.length - 1]).toBe(96)
    const n = [...new Set(l)].slice(0, 96).map((d) => l.filter((x) => x === d).length); expect(Math.max(...n) - Math.min(...n)).toBeLessThanOrEqual(1); expect(new Set(whichDays(900, 10)).size).toBe(900)
  })
})
