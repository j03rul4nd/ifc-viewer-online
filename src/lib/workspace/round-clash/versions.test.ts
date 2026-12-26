// Clashes of two versions, with the answer known. "Solved" is said once here, and refused in every other way.
import { describe, expect, it } from 'vitest'
import type { Round } from '../round/types'
import { trailOf, type Seen, type Trail } from './follow'
import type { ClashRun, RoundClash } from './types'
import { joined } from './pairs'
import { readSeen } from './store'
import { compareRuns } from './versions'

type Pair = [string, string, number?]
const clash = ([a, b, depth = 0.02]: Pair, c = 'IFCBEAM'): RoundClash => ({ a: { d: 0, g: a, n: a, c: 'IFCWALL' }, b: { d: 1, g: b, n: b, c }, kind: 'hard', depth, at: [0, 0, 0] })
const side = (stream: string, v: number): ClashRun['sides'][number] => ({ deliveryId: `${stream}${v}`, stream, label: `v${v}`, fileName: stream })
const run = (id: string, a: number, s: number, pairs: Pair[], o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id, projectId: 'p', at: '', sides: [side('A', a), side('S', s)], clashes: pairs.map((p) => clash(p)), total: pairs.length, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1, ...o })
const seen = (a: string, s: string, o: { bare?: string; normal?: string[] } = {}): Seen => {
  const f = (t: string): { times: Map<string, number>; noShape: Set<string> } => { const times = new Map<string, number>(); for (const g of t.split(' ')) times.set(g, (times.get(g) ?? 0) + 1); return { times, noShape: new Set((o.bare ?? '').split(' ')) } }
  return { files: new Map([['A', f(a)], ['S', f(s)]]), normal: new Set(o.normal) }
}
const trail = (o: { renamed?: Record<string, string>; gone?: string[] } = {}): Trail => trailOf([{ id: 'x', ...o, model: { changes: [] } as unknown as Round['model'] }], 'x')
const NONE = new Map<string, Trail>()
const V1 = run('A1', 1, 1, [['a1', 's1'], ['a2', 's2', 0.05]]), ALL = seen('a1 a2 a3', 's1 s2 s3')

describe('between two versions', () => {
  it('new, still there with how much deeper, and solved', () => {
    const t = compareRuns(V1, run('A2', 2, 1, [['a2', 's2', 0.09], ['a3', 's3']]), { seen: ALL, trails: NONE })
    expect(t).toEqual({ fromId: 'A1', counts: { new: 1, same: 1, resolved: 1, gone: 0, unknown: 0 }, now: [{ state: 'same', was: 1, deeper: 0.04 }, { state: 'new' }], before: [{ i: 0, state: 'resolved' }] })
  })
  it('nothing before: nothing is new', () => {
    expect(compareRuns(null, V1, { seen: ALL, trails: NONE })).toMatchObject({ fromId: null, counts: { new: 0, unknown: 2, resolved: 0 }, now: [{ why: 'first-run' }, { why: 'first-run' }] })
  })
  it('both models changed version and ids: each by its own trail', () => {
    const trails = new Map([['A', trail({ renamed: { a1: 'x1', a2: 'x2' } })], ['S', trail({ renamed: { s1: 'y1', s2: 'y2' } })]])
    const t = compareRuns(V1, run('A2', 2, 2, [['x2', 'y2', 0.05]]), { seen: seen('x1 x2', 'y1 y2'), trails })
    expect([t.now, t.before]).toEqual([[{ state: 'same', was: 1, deeper: 0 }], [{ i: 0, state: 'resolved' }]])
  })
  it('a wall drawn again as its layers, known only by its place: nobody says that its clash was solved', () => {
    const change = (kinds: string[], method: string) => ({ kind: kinds[0], kinds, el: { was: 'a1', g: 'x1', n: '', c: 'IfcWall' }, match: { method, confidence: 0.77 }, summary: { key: '', params: {} } })
    const with_ = (kinds: string[], method = 'geometry') => compareRuns(V1, run('A2', 2, 1, [['a2', 's2', 0.05]]), { seen: seen('x1 a2', 's1 s2'), trails: new Map([['A', trailOf([{ id: 'x', renamed: { a1: 'x1' }, model: { changes: [change(kinds, method)] } as unknown as Round['model'] }], 'x')]]) }).before
    expect(with_(['type_changed', 'reshaped'])).toEqual([{ i: 0, state: 'unknown', why: 'not-recognised' }])
    // The same type, or the number of Revit says it: it is that one.
    expect([with_(['moved']), with_(['type_changed'], 'tag')].flat().map((x) => x.state)).toEqual(['resolved', 'resolved'])
  })
  it('a model apart, whose chain has the sign that joins a pair: what is normal now is not solved', () => {
    const apart = (v: number, pairs: Pair[]) => run(`A${v}`, v, 1, pairs, { sides: [side('A', v), side('~p2', 1)] }), files = new Map([['A', ALL.files.get('A')!], ['~p2', ALL.files.get('S')!]])
    const of = (normal: string[]) => compareRuns(apart(1, [['a1', 's1']]), apart(2, []), { seen: { files, normal: new Set(normal) }, trails: NONE }).before[0]
    expect([of([joined('A|a1', '~p2|s1')]), of([])]).toEqual([{ i: 0, state: 'unknown', why: 'normal' }, { i: 0, state: 'resolved' }])
  })
  it('somebody put one in its place, or took that back: what went is not solved, and what came is not new', () => {
    const at = (dx: number) => ({ seats: [{ ok: true, say: 'fits', p: { dx, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] } }, { ok: true, say: 'fits' }] }) as unknown as Partial<ClashRun>
    const go = (was: Partial<ClashRun>, is: Partial<ClashRun>) => { const t = compareRuns({ ...V1, ...was }, run('A2', 2, 1, [['a2', 's2', 0.05], ['a3', 's3']], is), { seen: ALL, trails: NONE }); return [t.now.map((x) => x.why ?? x.state), t.before.map((x) => x.why ?? x.state)] }
    expect(go({}, at(0.12))).toEqual([['same', 'model-moved'], ['model-moved']]); expect(go(at(0.12), {})).toEqual([['same', 'model-moved'], ['model-moved']])
    expect(go(at(0.12), at(0.12))).toEqual([['same', 'new'], ['resolved']]); expect(go({}, at(0))).toEqual([['same', 'new'], ['resolved']])
  })
  it('one of the two was deleted: gone, not solved, also when the other model could not be opened', () => {
    const trails = new Map([['A', trail({ gone: ['a1'] })]])
    expect(compareRuns(V1, run('A2', 2, 1, []), { seen: seen('a2', 's1 s2'), trails }).before.map((x) => x.state)).toEqual(['gone', 'resolved'])
    expect(compareRuns(V1, run('A2', 2, 1, [], { sides: [side('A', 2)], notChecked: [{ side: side('S', 1), why: 'too-big' }] }), { seen: seen('a2', ''), trails }).before).toEqual([{ i: 0, state: 'gone' }, { i: 1, state: 'unknown', why: 'side-not-measured' }])
  })
  it.each<[string, Partial<ClashRun>, Seen | null, string]>([
    ['nothing was kept of what the search saw', {}, null, 'not-recognised'],
    ['a side has no version any more', { sides: [side('A', 2)] }, ALL, 'side-missing'],
    ['an element is not in the file and nobody saw it deleted', {}, seen('a2', 's1 s2'), 'not-recognised'],
    ['its id is on two elements', {}, seen('a1 a1 a2', 's1 s2'), 'not-recognised'],
    ['it has no shape now', {}, seen('a1 a2', 's1 s2', { bare: 's1' }), 'no-shape'],
    ['it crosses and is counted as normal', {}, seen('a1 a2', 's1 s2', { normal: ['A|a1~S|s1'] }), 'normal'],
    ['the two models do not meet', { apart: [[0, 1]] }, ALL, 'apart'],
    ['the list was cut', { cut: true }, ALL, 'list-cut'],
    ['it was measured with another tolerance', { tolerance: 0.05 }, ALL, 'other-tolerance'],
  ])('never solved when %s', (_, o, s, why) => {
    expect(compareRuns(V1, run('A2', 2, 1, [], o), { seen: s, trails: NONE }).before[0]).toEqual({ i: 0, state: 'unknown', why })
  })
  it('a bar that was left out of the search is not solved, nor new after it', () => {
    const out: Seen = { ...ALL, files: new Map([...ALL.files].map(([s, f]) => [s, s === 'S' ? { ...f, out: new Set(['s1']) } : f])) }
    expect(compareRuns(V1, run('A2', 2, 1, []), { seen: out, trails: NONE }).before[0]).toEqual({ i: 0, state: 'unknown', why: 'side-not-measured' })
    expect(compareRuns(run('A1', 1, 1, []), run('A2', 2, 1, [['a1', 's1']]), { seen: ALL, seenBefore: out, trails: NONE }).now[0]).toEqual({ state: 'unknown', why: 'side-not-measured' })
    expect(readSeen({ id: 'x#seen', at: '', files: [['S', 's1\ns2', '', 's1']], normal: [] })?.files.get('S')).toEqual({ times: new Map([['s1', 1], ['s2', 1]]), noShape: new Set(), out: new Set(['s1']) })
  })
  it('never solved when the list before was cut, nor for an element without an id', () => {
    expect(compareRuns({ ...V1, cut: true }, run('A2', 2, 1, []), { seen: ALL, trails: NONE }).counts.resolved).toBe(0)
    expect(compareRuns(run('A1', 1, 1, [['', 's1']]), run('A2', 2, 1, []), { seen: ALL, trails: NONE }).before[0]).toMatchObject({ why: 'not-recognised' })
  })
  it('one that is here is not new when it could not be seen before', () => {
    const now = run('A2', 2, 1, [['a3', 's3']]), why = (b: ClashRun, before: Seen | null = null): unknown => compareRuns(b, now, { seen: ALL, seenBefore: before, trails: NONE }).now[0].why
    expect(why({ ...V1, sides: [side('A', 1)], clashes: [] })).toBe('side-missing')
    expect(why({ ...V1, sides: [side('A', 1)], clashes: [], notChecked: [{ side: side('S', 1), why: 'no-file' }] })).toBe('side-not-measured')
    expect(why({ ...V1, cut: true })).toBe('list-cut')
    expect(why(V1, seen('a1 a2 a3', 's1 s2 s3', { bare: 'a3' }))).toBe('no-shape')
    // One of the same kind lost its way: this may be it.
    expect(compareRuns(V1, now, { seen: seen('a2 a3', 's1 s2 s3'), trails: NONE }).now[0]).toEqual({ state: 'unknown', why: 'not-recognised' })
    expect(why(V1)).toBeUndefined()
  })
  it('an option takes the place of the current version', () => {
    const now = run('S~oB1', 1, 2, [['a1', 's1']], { sides: [side('A', 1), side('S~oB', 1)] })
    expect(compareRuns(V1, now, { seen: { ...ALL, files: new Map([['A', ALL.files.get('A')!], ['S~oB', ALL.files.get('S')!]]) }, trails: NONE }).counts).toMatchObject({ same: 1, resolved: 1 })
  })
})
