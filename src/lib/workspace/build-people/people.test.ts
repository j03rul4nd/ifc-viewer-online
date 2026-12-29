// @vitest-environment node
// The issues on each day and what is in the way, against the truth written before
// (scripts/build-timeline/people-truth.py): a history read line by line, and a list by hand.
import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, describe, expect, it } from 'vitest'
import type { Issue } from '../issues/model'
import { isoDay, isoOf } from '../build/days'
import { joined, partOf, type Job, type One } from '../build/join'
import { SOON } from '../build/plans'
import { readBuild } from '../build/read'
import { shownOf } from '../build/said'
import { between } from '../build/state'
import { addDays } from '../work/work-all'
import { closedOn, onDay, openByWeek, toldOf } from './history'
import { inTheWay, type Beginning } from './way'

const DIR = 'fixtures/build-timeline/', json = (n: string) => JSON.parse(readFileSync(DIR + n, 'utf8')), zone = process.env.TZ
beforeAll(() => { process.env.TZ = 'Europe/Madrid' })
afterAll(() => { if (zone === undefined) delete process.env.TZ; else process.env.TZ = zone })

describe('the issues of each day', () => {
  const issues = json('people/issues.json') as Issue[], truth = json('people/issues-truth.json') as { days: Record<string, Record<string, string>>; open: Record<string, number> }
  it('are open and closed as their history says, on the ten days', () => {
    expect(new Date('2027-03-07T23:30:00Z').getDate()).toBe(8)
    let said = 0
    for (const [day, its] of Object.entries(truth.days)) {
      const got = Object.fromEntries(issues.flatMap((i) => { const how = onDay(toldOf(i), day); return how ? [[i.guid, how === 'shut' ? 'unknown' : how]] : [] }))
      expect(got, day).toEqual(its); said += Object.keys(its).length
    }
    expect(said).toBe(86)
  })
  it('are counted by weeks, up to today and not one more', () => {
    const l = issues.map(toldOf), n = openByWeek(l, '2027-03-01', '2027-06-14', '2027-05-20', addDays)
    expect(n).toHaveLength(12)
    // By hand, on the Sundays: 7 March (four; the one of midnight is of the 8th), and 21 March.
    expect(n[0]).toBe(4); expect(n[2]).toBe(7)
  })
  it('one closed gives its day; one that a file closed gives none', () => {
    const day = (g: string): string => closedOn(toldOf(issues.find((i) => i.guid === g)!))
    expect([day('closed'), day('again'), day('midnight'), day('same-day'), day('bcf-shut'), day('back-shut')]).toEqual(['2027-03-15', '', '2027-04-02', '2027-03-19', '', ''])
  })
})

describe('what is in the way', () => {
  interface Thing { id: string; kind: string; closed?: boolean; model: string; guids: string[]; tasks?: string[]; who: string[] }
  const t = json('people/in-the-way.json') as { things: Thing[]; on: Array<{ day: string; days: number; list: Array<{ day: string; in: number; pieces: string[]; open: string[]; who: string[] }> }> }
  let job: Job
  beforeAll(async () => {
    const one = async (stream: string, file: string): Promise<One> => { const b = new Uint8Array(readFileSync(`${DIR}job/${file}.ifc`)), f = await readBuild((at, n) => b.subarray(at, Math.min(b.length, at + n)), b.length), w = shownOf(f, null); return { stream, delivery: stream, name: stream, f, shown: w === 'ask' ? null : w, seen: true, moves: true } }
    job = joined([await one('structure', 'A-structure'), await one('architecture', 'A-architecture')])
  })
  const begins = (from: string, n: number): Beginning[] => { const b = job.shown!.build, a = isoDay(from)!; return between(b, a, a + n - 1).begins.map((i) => { const p = b.pieces[i], x = job.f.things[p.t]; return { guid: x.g, name: x.n, model: partOf(job.parts, p.t).stream, day: isoOf(p.b0), tasks: p.tasks.map((k) => job.f.tasks[k].n) } }) }
  it('is the list made by hand, and the traps are not in it', () => {
    expect(SOON).toBe(14)
    const open = t.things.filter((x) => !x.closed && x.kind !== 'task').map((x) => ({ id: x.id, m: x.model, pieces: x.guids.map((g) => ({ g, m: x.model })), tasks: x.tasks ?? [], who: x.who }))
    for (const { day, days, list } of t.on) {
      const got = inTheWay(open, begins(day, days), day).map((w) => ({ day: w.day, in: w.in, pieces: w.pieces.map((p) => p.name).sort(), open: w.open, who: w.who }))
      expect(got, day).toEqual(list)
    }
  })
})
