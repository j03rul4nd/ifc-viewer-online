// @vitest-environment node
// The sets by days, against fixtures/several/truth.json (written before, by hand).

import { readFileSync } from 'node:fs'
import { beforeAll, describe, expect, it } from 'vitest'
import { IfcAPI } from 'web-ifc'
import type { Project } from '../../workspace/projects/model'
import { isPiece } from '../../workspace/round/parts'
import { buildSnapshot } from '../snapshot'
import { amountsOf, cellIn, comparePart, daysProposed, daysWith, onDay, onTurn, rowsOf, turnsOf, type Column } from './many-run'
import type { Version } from './version'

const DIR = 'fixtures/several/', truth = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8')) as { sets: { arrived: Record<string, string> } & Record<string, Record<string, string | null>> }
const p = { id: 'p', name: 'x', deliveries: Object.entries(truth.sets.arrived).sort(([, a], [, b]) => (a < b ? -1 : 1)).map(([f, day]) => ({ id: f, label: f.slice(2, 4), stream: f[0], fileName: f, sha256: f, at: `${day}T12:00:00` })) } as unknown as Project
const api = new IfcAPI()
beforeAll(() => api.Init(), 60_000)
const versionOf = (f: string): Version => ({ key: f, name: f, fileName: f, size: 1, bytes: async () => new Uint8Array(readFileSync(DIR + f)), snapshot: async () => {
  if (f.includes('cut')) return null
  const b = new Uint8Array(readFileSync(DIR + f)), id = api.OpenModel(b); try { return await buildSnapshot(api, id, { id: f, fileName: f, sourceBytes: b.length, geometry: true, exact: true, unit: f === 'I-v4.ifc' ? 0.001 : 1 }) } finally { api.CloseModel(id) }
} })
const colsOf = (days: string[]): Column[] => days.map((d) => ({ key: d, label: d, of: Object.fromEntries(Object.entries(onDay(p, ['S', 'A', 'I'], d)).map(([s, x]) => [s, x ? versionOf(x.fileName) : null])) }))
const DAYS = ['2027-03-31', '2027-04-30']

describe('the set of March against the set of April', () => {
  it('each model is the last version that had come', () => { for (const d of DAYS) expect(Object.fromEntries(Object.entries(onDay(p, ['S', 'A', 'I'], d)).map(([s, x]) => [s, x?.fileName ?? null]))).toEqual(truth.sets[d]) })
  it('proposes days where all of them have moved, and turns when all came in one day', () => {
    expect(daysWith(p, ['S', 'A'])).toEqual(['2027-03-02', '2027-03-03', '2027-03-18', '2027-03-20', '2027-04-10']); expect(daysProposed(p, ['S', 'A'], 4)).toEqual(['2027-03-03', '2027-04-10'])
    expect([turnsOf(p, ['S', 'A', 'I']), onTurn(p, ['S', 'A', 'I'], 2)].map((x) => (typeof x === 'number' ? x : Object.values(x).map((d) => d?.fileName)))).toEqual([3, ['S-v3.ifc', 'A-v2.ifc', 'I-v1.ifc']])
  })
  it('counts what the truth counts, model by model, and says who was not there', async () => {
    const cols = colsOf(DAYS), [st, ar, ins] = await Promise.all(['S', 'A', 'I'].map((s) => comparePart(cols, { stream: s, name: s })))
    const says = (truth.sets as unknown as { says: { S: Record<string, number> } }).says.S
    expect({ all: st!.many!.all, same: st!.many!.same, unmeasured: st!.many!.left.shapeless.length, changed: rowsOf([st!], 2).filter((r) => r.piece).length }).toEqual(says)
    expect([ar!.still, ar!.many!.same, ar!.many!.all]).toEqual([true, ar!.many!.all, 15])
    expect([ins!.many, ins!.missing, ins!.only, ins!.cols]).toEqual([null, [0], 6, [1]])
  })
  it('one that is cut short is said to be so, and the others are compared', async () => {
    const files = ['I-v3.ifc', 'I-v4.ifc', 'I-v5-cut.ifc'], x = await comparePart(files.map((f) => ({ key: f, label: f, of: { I: versionOf(f) } })), { stream: 'I', name: 'I' })
    expect(x!.unread.map((u) => [u.col, u.why])).toEqual([[2, 'cut-short']]); expect(x!.cols).toEqual([0, 1])
    for (const r of rowsOf([x!], 3)) { expect(r.whole[2]).toBe('.'); expect(cellIn(r, 2, 'first')).toEqual({ is: 'unread' }) }
    expect([...amountsOf(x!.models[0], isPiece).values()].reduce((n, a) => n + a.n, 0)).toBe(6)
  })
})
