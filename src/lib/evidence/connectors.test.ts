import { describe, expect, it } from 'vitest'
import { connectorId, connectorsOf, foundIn, isBeside, nearest, newConnector } from './connectors'
import { levelsOf, newLevel } from './levels'
import type { Plan } from './plan'
import type { Line, Row, Telling } from './rows'

let n = 0
const say = (t: Telling, had?: Row, by = 'Salma'): Row => { const l = { id: `l${n}`, at: `2026-12-24T23:00:${String(n++).padStart(2, '0')}Z`, by, from: 'person', set: t.set } as Line<never>; return had ? { ...had, said: [...had.said, l] } as Row : { v: 1, id: t.id, projectId: 'p', kind: t.kind, said: [l] } as Row }
const lv = [say(newLevel('h', 'Vestíbulo', -5.4)), say(newLevel('d', 'Andén', null, { to: 'h', side: 'under' }))], levels = levelsOf('p', lv, [], new Set())
const m4 = newConnector('m4', { code: 'Mecánica 4', type: 'escalator', runs: 'up', stops: [{ level: 'h', x: 10, y: 5 }, { level: 'd', x: 30, y: 5 }] })

describe('what joins the levels', () => {
  it('it stops on each level, from the lowest', () => { const [c] = connectorsOf([say(m4)], levels); expect([c.code, c.at.map((s) => s.floor.name), c.out, c.told]).toEqual(['Mecánica 4', ['Andén', 'Vestíbulo'], null, null]) })
  it('out of service, with who and when; and working again', () => {
    const a = say(m4), b = say({ id: 'm4', kind: 'connector', set: { out: { since: '2026-12-24', why: 'cadena rota' } } }, a, 'Iván'), [c] = connectorsOf([b], levels)
    expect([c.out?.why, c.told?.by, c.code]).toEqual(['cadena rota', 'Iván', 'Mecánica 4']); expect(connectorsOf([say({ id: 'm4', kind: 'connector', set: { out: null } }, b)], levels)[0]).toMatchObject({ out: null, told: null })
  })
  it('the day it stopped is corrected on top: what was said first stays, and comes back when it is undone', () => {
    const a = say({ id: 'm4', kind: 'connector', set: { out: { since: '2026-12-25', why: 'cadena rota' } } }, say(m4)), b = say({ id: 'm4', kind: 'connector', set: { out: { since: '2026-12-15', why: 'cadena rota' } } }, a, 'Iván')
    expect(connectorsOf([b], levels)[0]).toMatchObject({ code: 'Mecánica 4', out: { since: '2026-12-15', why: 'cadena rota' }, told: { by: 'Iván' } }); expect(b.said.slice(0, 2)).toEqual(a.said)
    expect(connectorsOf([{ ...b, said: b.said.map((l, i) => (i === 2 ? { ...l, undone: '2026-12-25T10:00:00Z' } : l)) }], levels)[0]).toMatchObject({ out: { since: '2026-12-25' }, told: { by: 'Salma' } })
  })
  it('a level that is not there any more is not a stop, and two levels that were joined are one', () => {
    const c = say(newConnector('x', { code: 'A', type: 'lift', stops: [{ level: 'h', x: 0, y: 0 }, { level: 'nobody', x: 0, y: 0 }, { level: 'h2', x: 1, y: 1 }] })), l = levelsOf('p', [...lv, say({ id: 'h2', kind: 'level', set: { ...newLevel('h2', 'N-1', -5.4).set, into: 'h' } } as Telling)], [], new Set())
    expect(connectorsOf([c], l)[0].at.map((s) => [s.floor.key, s.x])).toEqual([['h', 0]])
  })
  it('of one of another version of the app nothing is read', () => { expect(connectorsOf([say({ id: 'z', kind: 'connector', set: { code: 'only' } })], levels)).toEqual([]) })
  it('the nearest on its level', () => { const l = connectorsOf([say(m4)], levels); expect([nearest(l, 'h', { x: 11, y: 5 })?.id, nearest(l, 'h', { x: 30, y: 5 }, 5), nearest(l, 'none', { x: 0, y: 0 })]).toEqual(['m4', null, null]) })
})

describe('found in the plans', () => {
  const plan = (...e: Array<[string, string, string]>): Plan => ({ v: 1, storey: { key: 'h', name: 'h', z: 0 }, cut: 1.2, origin: [100, 200], lines: Float32Array.from(e.flatMap((_, i) => [i * 10, 0, i * 10 + 4, 2])), of: Uint16Array.from(e.map((_, i) => i)), elements: e.map(([g, c, n]) => ({ g, c, n })) })
  const p = plan(['g1', 'IFCTRANSPORTELEMENT', 'Mecánica 4'], ['g2', 'IFCSTAIR', 'Escalera 1'], ['g3', 'IFCWALL', 'Escalera falsa'], ['g4', 'IFCTRANSPORTELEMENT', 'Equipo 7'])
  it('with its place in metres of the project, and without saying what it does not know', () => { expect(foundIn([{ level: 'h', stream: 'A', plan: p }], []).map((f) => [f.code, f.type, f.at[0].x, f.at[0].y])).toEqual([['Mecánica 4', 'escalator', 102, 201], ['Escalera 1', 'stair', 112, 201], ['Equipo 7', null, 132, 201]]) })
  it('what somebody answered is not proposed again, also when it was taken off', () => { const id = connectorId('A', 'g1'); expect(foundIn([{ level: 'h', stream: 'A', plan: p }], [say(newConnector(id, { code: 'M', type: 'escalator', stops: [], off: true }))]).map((f) => f.g)).toEqual(['g2', 'g4']) })
})

describe('next to a stair', () => {
  it('is said of what a person put there, and of a guess only when all of it falls near', () => {
    expect(isBeside(4, { how: 'by-hand', margin: 0.5 })).toBe(true)
    expect(isBeside(4, { how: 'at-connector', margin: 3 })).toBe(true)
    expect(isBeside(1, { how: 'along-walk', margin: 2 })).toBe(true)
    // Salma's photo of 00:58: a guess by its hour, eight metres off at most, that the report told as a fact.
    expect(isBeside(1, { how: 'along-walk', margin: 8 })).toBe(false)
    expect(isBeside(1, { how: 'along-walk', margin: null })).toBe(false)
  })
})
