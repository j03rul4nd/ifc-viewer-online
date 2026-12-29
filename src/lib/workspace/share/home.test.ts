// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { patchIssue, newIssue } from '../issues/model'
import { createWork, patchWork } from '../work/model'
import { cleanItem } from '../work/store'
import { homeAt, homeBy, placedLast, putIn } from './home'
import { joinGone, NONE, notOut, outSince, readGone, goneBlob, type Gone } from './parts'

const AT = ['2026-12-28T10:00:00.000Z', '2026-12-28T10:00:01.000Z', '2026-12-28T10:00:02.000Z'], G = (o: Partial<Gone>): Gone => ({ ...NONE, ...o })
describe('where a thing is', () => {
  it('each move is after the one that whoever moves it knew, also with a clock that is behind', () => {
    const [l] = createWork([], { title: 'Doors', author: 'm1', projectId: 'a' }, AT[0]), b = patchWork(l, 1, { projectId: 'b' }, AT[2]), c = patchWork(b, 1, { projectId: 'c' }, AT[1])
    expect(homeAt(l[0])).toBe(''); expect(homeAt(b[0])).toBe(AT[2]); expect(homeAt(c[0]) > AT[2]).toBe(true); expect(homeBy(c[0])).toBe('m1'); expect(patchWork(c, 1, { title: 'Gates' }, AT[2])[0].home).toEqual(c[0].home)
    const i = patchIssue(newIssue({ title: 'Crack', projectId: 'a' }, 1, 'Nil')!, { projectId: 'b' }, 'Nil', AT[1]); expect(i.home).toEqual({ at: AT[1], by: 'Nil' }); expect(patchIssue(i, { projectId: 'b' }, 'Dolors', AT[2]).home).toEqual(i.home)
  })
  it('of two copies the last one, the same whichever is seen first; and nothing is said of two that nobody moved', () => {
    const a = { projectId: 'a', home: { at: AT[0], by: 'x' } }, b = { projectId: 'b', home: { at: AT[1], by: 'y' } }, c = { projectId: 'c', home: { at: AT[1], by: 'z' } }
    expect([placedLast(a, b), placedLast(b, a)]).toEqual([b, b]); expect([placedLast(b, c), placedLast(c, b)]).toEqual([c, c]); expect(placedLast({ projectId: 'a' }, { projectId: 'b' })).toBeNull()
  })
  it('its fields stay in their order, and one that is there already is the same one', () => {
    const [l] = createWork([], { title: 'Doors', author: 'm1', projectId: 'a' }, AT[0]), w = cleanItem(patchWork(l, 1, { projectId: 'b' }, AT[1])[0])!
    expect(putIn(w, 'b', w.home)).toBe(w); const there = putIn(w, 'c', { at: AT[2], by: 'Nil' }); expect(Object.keys(there)).toEqual(Object.keys(w)); expect(JSON.stringify(cleanItem(there))).toBe(JSON.stringify(there)); const never = putIn(cleanItem(l[0])!, 'c', { at: AT[2], by: 'Nil' }); expect(JSON.stringify(cleanItem(never))).toBe(JSON.stringify(never))
  })
})
describe('what is out', () => {
  it('moved or deleted, the last one is what is said, in any order', () => {
    const m = G({ t: ['1'], m: [{ k: 't|1', by: 'Nil', at: AT[1], to: 'b' }] }), x = G({ t: ['1'], x: { 't|1': AT[0] } }), y = G({ t: ['1'], x: { 't|1': AT[2] } })
    for (const g of [joinGone(m, x), joinGone(x, m)]) expect(g).toEqual(m); for (const g of [joinGone(m, y), joinGone(y, m)]) expect(g).toEqual(y); expect([...outSince(joinGone(m, y))]).toEqual([['t|1', AT[2]]])
    expect(notOut(joinGone(m, G({ i: ['2'] })), new Set(['t|1']))).toEqual(G({ i: ['2'] }))
  })
  it('one of before says that it is out and not since when, and is read as before', async () => {
    const g = readGone(JSON.parse(await goneBlob(G({ i: ['2'], t: ['1'] })).text())); expect(outSince(g).size).toBe(0); expect(g).toEqual(G({ i: ['2'], t: ['1'] })); const y = G({ t: ['1'], x: { 't|1': AT[2] } }); expect(readGone(JSON.parse(await goneBlob(y).text()))).toEqual(y)
  })
})
