// @vitest-environment node
// Four models of two buildings on one bar, and three plans of the same job, against
// a truth written before by a reader that shares nothing with ours
// (scripts/build-timeline/make-job.py and job-truth.py).
import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { readTable } from '../tables/read'
import type { Row } from '../../evidence/rows'
import { daysOf } from './against'
import { isoDay, isoOf } from './days'
import { drawnOf, joined, packedJob, partOf, type Job, type One } from './join'
import { AS_FILES, factsOf, jobOf, movesOf, plansIn, tooSoon, type PlanOf } from './plans'
import { readBuild } from './read'
import { daysId, shownOf, type TableRow } from './said'
import { AWAY, countsOf, STILL, Sweep, UNSAID } from './state'
import { indexOf, joinDays } from './table'
import type { BuildFile } from './types'

const DIR = 'fixtures/build-timeline/job/', FILE = { est: 'A-structure', arq: 'A-architecture', ins: 'B-installations', urb: 'B-grounds' } as const
type Tag = keyof typeof FILE
const TAGS = Object.keys(FILE) as Tag[], truth = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8')), F = {} as Record<Tag, BuildFile>
const LAST = Date.parse('2027-03-01'), rows: Row[] = []
let plans: PlanOf[] = []
const one = (s: Tag, over: Partial<One> = {}): One => { const w = shownOf(F[s], plans[1]?.said.get(s) ?? null); return { stream: s, delivery: `d-${s}`, name: s, f: F[s], shown: w === 'ask' ? null : w, seen: true, moves: true, ...over } }

beforeAll(async () => {
  for (const s of TAGS) { const b = new Uint8Array(readFileSync(`${DIR}${FILE[s]}.ifc`)); F[s] = await readBuild((at, n) => b.subarray(at, Math.min(b.length, at + n)), b.length) }
  // As the page keeps them: a table of the job is read against all of it, and each model keeps its rows; one moment for all.
  const job = joined(TAGS.map((s) => one(s))), by = new Map<Tag, Row>()
  for (const k of [1, 2, 3]) {
    const { sheets: [sheet] } = readTable(new Uint8Array(readFileSync(`${DIR}plan-${k}.csv`)), `plan-${k}.csv`), j = joinDays(job.f, indexOf(job.f), sheet, { head: 1, column: 0, by: 'guid' }, 2, 3, 'dmy')
    expect([j.missing.length, j.dayless.length, j.backwards.length]).toEqual([0, 0, 0])
    for (const s of TAGS) { const has = new Set(F[s].things.map((t) => t.g)), l = j.rows.filter(([g]: TableRow) => has.has(g)); if (!l.length) continue; const r = by.get(s) ?? { v: 1 as const, id: daysId(s), projectId: 'p', kind: 'days' as const, said: [] }; r.said.push({ id: `t${k}`, at: new Date(LAST + k * 864e5).toISOString(), by: 'Ana', from: 'person', set: { stream: s, from: 'table', file: `plan-${k}.csv`, rows: l, lost: 0 } as never }); by.set(s, r) }
  }
  rows.push(...by.values()); plans = plansIn(rows, TAGS)
})
const count = (j: Job, day: string): Record<string, number> => { const b = j.shown!.build, s = new Sweep(b.pieces); s.to(isoDay(day)!); const n = countsOf(s.states); return { done: n.done, going: n.going, not: n.not, undated: new Set([...b.bare, ...b.used, ...b.other, ...b.dayless]).size } }

describe('four models on one bar', () => {
  it('are counted as the truth, all of them, one, a building, and some by hand', () => {
    for (const [name, set] of Object.entries(truth.sets as Record<string, Tag[]>)) {
      const j = joined(TAGS.map((s) => one(s, { seen: set.includes(s) || (name === 'all' && s === 'urb') })))
      expect(Object.fromEntries(truth.days.map((d: string) => [d, count(j, d)])), name).toEqual(truth.counts[name])
    }
  })
  it('one that is seen and stands still is drawn whole and is not counted', () => {
    const j = joined([one('est'), one('arq', { moves: false }), one('ins', { seen: false }), one('urb')]), d = drawnOf(j), p = packedJob(j, d, j.first), at = (i: number): number => p[d.rows[i].at * 4]
    expect(count(j, '2027-05-14')).toEqual({ done: 26, going: 0, not: 0, undated: 1 })
    expect(at(1)).toBe(Math.fround(STILL)); expect(at(2)).toBe(Math.fround(AWAY)); expect(at(3)).toBe(Math.fround(STILL)); expect(p.slice(0, d.rows[1].at * 4).some((x) => x === UNSAID)).toBe(true)
    expect(d.order.length).toBe(27 + 15 + 15 + 6); expect(partOf(j.parts, 27).stream).toBe('arq')
    // Hidden or not, the bar goes from the same day to the same day.
    expect([isoOf(j.first), isoOf(j.last)]).toEqual(['2027-03-01', '2027-06-11'])
  })
  it('one alone is its own file, untouched', () => { const o = one('est'), j = joined([o]); expect(j.f).toBe(o.f); expect(j.shown).toBe(o.shown) })
  it('says when its models do not have the same source', () => { expect(joined([one('est'), one('ins')]).shown!.mixed).toBe(true); expect(joined([one('est'), one('arq')]).shown).toMatchObject({ from: 'file' }); expect(joined([one('est'), one('arq')]).shown!.mixed).toBeUndefined() })
  it('the tasks of each model stay with its pieces', () => { const j = joined([one('arq'), one('est')]), b = j.shown!.build; for (const p of b.pieces) for (const k of p.tasks) expect(p.t < 15 ? /^(Muros|Solados)/.test(j.f.tasks[k].n) : /^(Cim|Losa|Pil|Núc)/.test(j.f.tasks[k].n), j.f.tasks[k].n).toBe(true) })
})

describe('three plans of the same job', () => {
  it('are found again in what was said, the files first', () => { expect(plans.map((p) => p.key)).toEqual([AS_FILES, 't1', 't2', 't3']); expect(plans.map((p) => p.label)).toEqual(['', 'plan-1.csv', 'plan-2.csv', 'plan-3.csv']); expect(plans[1].said.get('est')).toBeNull(); expect(plans[2].said.get('arq')).toBeNull() })
  it('have the facts of the truth', () => {
    const issues = JSON.parse(readFileSync(`${DIR}issues.json`, 'utf8')), ones = (['est', 'arq', 'ins'] as const).map((s) => one(s))
    const got = plans.slice(1).map((p) => { const j = jobOf(p, ones), f = factsOf(j, issues, isoDay(truth.issues_from)!)!; return { ...f, first: isoOf(f.first), last: isoOf(f.last), week: isoOf(f.week), soon: f.soon.map((t) => j.f.things[t].g).sort(), issues: f.issues.sort() } })
    expect(got).toEqual(truth.facts)
  })
  it('move from one to another as the truth', () => {
    const j = plans.slice(1).map((p) => jobOf(p, (['est', 'arq', 'ins'] as const).map((s) => one(s))))
    const say = (a: number, b: number): unknown => { const m = movesOf(j[a], j[b])!; expect(m.later.every((s) => daysOf(s) > 0)).toBe(true); return { later: m.later.length, earlier: m.earlier.length, same: m.same.length, only_new: m.onlyHere.length, only_old: m.onlyThere.length, most: m.most } }
    expect([say(0, 1), say(1, 2), say(0, 2)]).toEqual(truth.moves)
  })
  it('a plan where nothing is too soon says none', () => { expect(tooSoon(joined([one('est')]))).toEqual([]) })
})
