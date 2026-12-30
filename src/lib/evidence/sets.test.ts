// @vitest-environment node
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import type { Delivery, Project } from '../workspace/projects/model'
import { clearDbs, installBrowser } from '../workspace/round/test-kit'
import { placed, type Placing } from './fit'
import { signOf } from './positions'
import { placesOf, rowsIn, rowsOut, dropRows, tellRows, untellRows, type Row } from './rows'
import { freeze, movesOf, lookedWith, readSets, setAt, setRow, standing, type FrozenSet } from './sets'

const tz = process.env.TZ
beforeEach(() => { process.env.TZ = 'Europe/Madrid' })
afterEach(() => { process.env.TZ = tz })
const d = (stream: string, n: number, at: string): Delivery => ({ id: `${stream}${n}`, stream, label: `v${n}`, at, fileName: `${stream}.ifc`, size: 1 }) as unknown as Delivery
const project = (...l: Delivery[]): Project => ({ id: 'p', name: 'Casa', deliveries: l }) as unknown as Project
// The house of the tests: the structure came three times, the architecture once, the pipes only in May.
const A1 = d('A', 1, '2026-03-02T09:00:00Z'), S1 = d('S', 1, '2026-03-03T09:00:00Z'), S2 = d('S', 2, '2026-03-20T09:00:00Z'), S3 = d('S', 3, '2026-04-10T09:00:00Z'), M1 = d('M', 1, '2026-05-04T09:00:00Z')
const house = project(A1, S1, S2, S3, M1), on = (p: Project, day: string): Array<string | null> => setAt(p, day).map((x) => x.d?.id ?? null)
const NONE = new Map<string, Placing>(), row = (id: string, set: unknown, at = '1', kind = 'set'): Row => ({ v: 1, id, projectId: 'p', kind, said: [{ id: at, at, by: '', from: 'person', set }] }) as unknown as Row

describe('what was together on a day', () => {
  it('in March, the structure of March; the pipes had not come', () => { expect(on(house, '2026-03-25')).toEqual(['A1', 'S2', null]) })
  it('the day itself counts whole, up to its last minute', () => { expect(on(project(d('A', 1, '2026-03-20T22:59:00Z')), '2026-03-20')).toEqual(['A1']); expect(on(project(d('A', 1, '2026-03-20T23:01:00Z')), '2026-03-20')).toEqual([null]) })
  it('before everything, nothing', () => { expect(on(house, '2026-01-01')).toEqual([null, null, null]) })
  it('a photo of that day is looked at with them; what had not come yet, with its first version, and it is said', () => {
    const with_ = (day: string | null): string[] => lookedWith(house, day).map((x) => x.d.id + (x.late ? ' late' : ''))
    expect(with_('2026-03-25')).toEqual(['A1', 'S2', 'M1 late']); expect(with_('2026-01-01')).toEqual(['A1 late', 'S1 late', 'M1 late']); expect(with_(null)).toEqual(['A1', 'S3', 'M1'])
  })
  it('an option that was being tried is not what counted', () => { expect(setAt(project(S1, d('S~oB', 1, '2026-03-04T09:00:00Z')), '2026-03-25').map((x) => x.stream)).toEqual(['S']) })
  it('in the evening in New York, a version is of that day and not of the next one', () => {
    process.env.TZ = 'America/New_York'; const late = project(d('A', 1, '2026-12-18T02:00:00Z'))
    expect(on(late, '2026-12-17')).toEqual(['A1']); expect(on(late, '2026-12-16')).toEqual([null])
  })
})

describe('a set with a name', () => {
  const march = (): FrozenSet => freeze(house, '2026-03-25', '  Entrega  de marzo ', NONE)
  it('is what there was, and a new version does not change it', () => {
    expect(march()).toEqual({ name: 'Entrega de marzo', day: '2026-03-25', sides: [{ stream: 'A', delivery: 'A1', position: null }, { stream: 'S', delivery: 'S2', position: null }, { stream: 'M', delivery: null, position: null }] })
    const say = (p: Project): unknown[] => standing(p, march()).sides.map((x) => [x.stream, x.is, x.behind])
    expect(say(house)).toEqual([['A', 'now', 0], ['S', 'behind', 1], ['M', 'none', 0]]); expect(say(project(A1, S1, S2, S3, d('S', 4, '2026-06-01T09:00:00Z')))[1]).toEqual(['S', 'behind', 2])
  })
  it('a version that was deleted stays in it and is told, and the one after it does not take its place', () => { expect(standing(project(A1, S1, S3, M1), march()).sides[1]).toEqual({ stream: 'S', d: null, is: 'gone', behind: 0 }) })
  it('a discipline that came to the project afterwards is told as missing; an option is not', () => { expect(standing(project(A1, S2, d('E', 1, '2026-06-01T09:00:00Z'), d('S~oB', 1, '2026-06-01T09:00:00Z')), march()).missing).toEqual(['E']) })
  it('each model goes back to the same place, also turned and with the seven figures of a map', () => {
    const p: Placing = { dx: 3.25, dy: -1.5, dz: 0.12, turnDeg: 12.345678912, pivot: [431234.567, 4581234.891] }, s = freeze(house, '2026-03-25', 'x', new Map([['S', p]])), back = movesOf(s).get('S')!
    expect(s.sides[1].position![3]).toBe(12.345678912); expect(signOf(back)).toBe(signOf(p))
    const [a, b] = [placed(p, 431250, 4581200), placed(back, 431250, 4581200)]; expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeLessThan(0.002)
    expect([...movesOf(s).keys()]).toEqual(['S'])
  })
  it('one that was not there that day has no place', () => { expect(freeze(house, '2026-03-25', 'x', new Map([['M', { dx: 1, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] }]])).sides[2].position).toBeNull() })
})

describe('the list', () => {
  const s = (name: string, day: string): FrozenSet => ({ name, day, sides: [] })
  it('the newest day first, and of one day the last one saved', () => { expect(readSets([row('st:a', s('marzo', '2026-03-01')), row('st:b', s('mayo', '2026-05-01'), '2'), row('st:c', s('mayo, otra vez', '2026-05-01'), '3')]).map((x) => [x.id, x.name])).toEqual([['c', 'mayo, otra vez'], ['b', 'mayo'], ['a', 'marzo']]) })
  it('what it does not understand is left out, and the rest is read', () => {
    const odd = [row('st:1', { name: 'x', day: 'March', sides: [] }), row('st:2', { name: 'x', day: '2026-03-01', sides: [{ stream: 'S', delivery: 'S1', position: [1, 2] }] }), row('st:3', { name: 'x' }), row('lv1', { name: 'P1' }, '1', 'level'), row('st:4', s('x', '2026-03-01'), '1', 'of tomorrow'), { ...row('st:5', {}), said: [null] } as unknown as Row, { ...row('st:6', {}), said: [] }]
    expect(readSets([...odd, row('st:ok', s('bueno', '2026-03-01'))]).map((x) => x.name)).toEqual(['bueno'])
  })
})

describe('where it is kept', () => {
  beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs() })
  const list = async (): Promise<string[]> => readSets((await placesOf('p')).rows).map((x) => x.name), say = (set: Partial<FrozenSet>): Promise<string | null> => tellRows('p', 'Salma', 'person', [{ id: setRow('a'), kind: 'set', set }])
  it('another name, off the list and back: what was saved first is never written over', async () => {
    await say(freeze(house, '2026-03-25', 'Marzo', NONE)); await new Promise((r) => setTimeout(r, 3)); const name = (await say({ name: 'Entrega de marzo' }))!; expect(await list()).toEqual(['Entrega de marzo'])
    const out = (await say({ out: true }))!; expect(await list()).toEqual([]); await untellRows('p', out); expect(await list()).toEqual(['Entrega de marzo']); await untellRows('p', name); expect(await list()).toEqual(['Marzo'])
    expect((await placesOf('p')).rows[0].said[0].set).toEqual(freeze(house, '2026-03-25', 'Marzo', NONE))
  })
  it('its row goes out and comes back the same, with its places', async () => {
    const one = freeze(house, '2026-03-25', 'Marzo', new Map([['S', { dx: 3, dy: 0, dz: 0, turnDeg: 0.000523456, pivot: [0, 0] }]])); await say(one)
    const copy = JSON.parse(JSON.stringify(await rowsOut('p'))) as unknown[]; await dropRows('p'); expect(await list()).toEqual([])
    expect(await rowsIn('p', copy)).toBe(true); expect(readSets((await placesOf('p')).rows)).toEqual([{ id: 'a', ...one }]); expect(one.sides[1].position).toEqual([3, 0, 0, 0.000523456])
  })
})
