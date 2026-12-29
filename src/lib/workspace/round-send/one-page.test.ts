// What should be said in each case, written before (docs/MEETING_AND_CLIENT.md, B).
import { describe, expect, it } from 'vitest'
import type { RoundChange } from '../round/types'
import { howItGoes, noticed, type Facts } from './one-page'

const fine: Facts = { today: '2026-12-27', goal: '2027-02-01', open: 12, seriousLate: 0, asked: 0, undecided: 0, unread: false }
describe('how it goes', () => {
  it.each<[string, Partial<Facts>, string, string[]]>([
    ['nothing against it', {}, 'well', ['nothing-against']],
    ['open work alone is not a problem', { open: 90 }, 'well', ['nothing-against']],
    ['a serious one is late', { seriousLate: 2 }, 'problem', ['serious-late']],
    ['the end has gone by with open work', { goal: '2026-12-20' }, 'problem', ['past-goal']],
    ['the end has gone by and nothing is open', { goal: '2026-12-20', open: 0 }, 'well', ['nothing-against']],
    ['something is asked of her', { asked: 1 }, 'decide', ['asked']],
    ['nobody has looked at the last version', { undecided: 4 }, 'unknown', ['undecided']],
    ['a job with work and no model has nothing without looking at it', { bare: { work: true } }, 'well', ['only-work']],
    ['a job with nothing in it', { open: 0, bare: { work: false } }, 'unknown', ['nothing-yet']],
    ['a job without a model that is late', { seriousLate: 1, bare: { work: true } }, 'problem', ['serious-late']],
    ['something could not be read', { unread: true }, 'unknown', ['unread']],
    ['a known problem is one though the rest is not read, and it all is said', { seriousLate: 1, asked: 1, undecided: 3, unread: true }, 'problem', ['serious-late', 'asked', 'undecided', 'unread']],
    ['asked, and not all is read', { asked: 2, unread: true }, 'decide', ['asked', 'unread']],
  ])('%s', (_, f, is, because) => { const h = howItGoes({ ...fine, ...f }); expect(h.is).toBe(is); expect(h.because.map((x) => x.is)).toEqual(because) })
})

const ch = (kind: RoundChange['kind'], c: string, storey: string, n: string, o: { far?: number; kinds?: RoundChange['kinds'] } = {}): RoundChange => ({ kind, kinds: o.kinds ?? [kind], el: { g: `${c}${n}`, n, c, storey }, match: { method: 'guid', confidence: 1 }, ...(o.far !== undefined ? { delta: { moveDistance: o.far } } : {}), summary: { key: '', params: {} } }) as RoundChange
const model = (changes: RoundChange[], byKind: Record<string, number>, failure: string | null = null): Parameters<typeof noticed>[0] => ({ model: { failure, changes, byKind } as never })
describe('what she would notice', () => {
  it('a new door before a pipe, and what is alike together; the rest is counted', () => {
    const l = [ch('added', 'IfcFlowSegment', 'P1', 'pipe'), ch('properties_changed', 'IfcWall', 'P1', 'data'), ch('added', 'IfcDoor', 'P1', 'bath'), ch('removed', 'IfcWallStandardCase', 'P1', 'w1'), ch('removed', 'IfcWall', 'P1', 'w2'), ch('removed', 'IfcWall', 'P2', 'w3'), ch('added', 'IfcSpace', 'P1', 'store')]
    const n = noticed(model(l, { added: 3, properties_changed: 1, removed: 3, unchanged: 400 }))!
    expect(n.first.map((x) => `${x.what} ${x.els.map((e) => e.n).join('+')} ${x.storey}`)).toEqual(['removed w1+w2 P1', 'added store P1', 'added bath P1'])
    expect(n.more.map((x) => x.els[0].n)).toEqual(['w3']); expect(n.inside).toBe(2)
  })
  it('a wall that moved 3 cm is not noticed, one that moved 2 m is, and one that also grew is told by its shape', () => {
    const n = noticed(model([ch('moved', 'IfcWall', 'P1', 'a', { far: 0.03 }), ch('moved', 'IfcWall', 'P1', 'b', { far: 2 }), ch('moved', 'IfcWall', 'P1', 'c', { far: 0.02, kinds: ['moved', 'reshaped'] }), ch('moved', 'IfcWall', 'P1', 'd', { far: 0.5 })], { moved: 4 }))!
    expect(n.first.map((x) => [x.what, x.els.map((e) => e.n).join(), x.far])).toEqual([['moved', 'b,d', 2], ['reshaped', 'c', undefined]]); expect(n.inside).toBe(1)
  })
  it('those that were not listed are said apart, never as things nobody would notice, and with no comparison there is no list', () => {
    expect(noticed(model([ch('added', 'IfcDoor', '', 'x')], { added: 900, unchanged: 3 }))).toMatchObject({ inside: 0, unlisted: 899 })
    expect(noticed(model([], {}, 'first'))).toBeNull(); expect(noticed(model([], { unchanged: 10 }))).toEqual({ first: [], more: [], inside: 0 })
  })
})
