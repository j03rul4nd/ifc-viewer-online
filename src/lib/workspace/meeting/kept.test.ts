import { beforeEach, describe, expect, it } from 'vitest'
import type { Entry } from '../work/work-all'
import { afterEnd, AGENDA_KEY, dropAgendas, keep, keptOf, resultsOf, seenWith } from './kept'
import type { Point } from './points'

const e = (key: string, x: Partial<Entry> = {}): Entry => ({ key, title: key.toUpperCase(), who: ['Ana'], due: '', col: 'todo', ...x }) as Entry
const p = (x: Entry): Point => ({ key: x.key, why: 'late', of: { entry: x }, late: true, high: false })
const map = (l: Entry[]): Map<string, Entry> => new Map(l.map((x) => [x.key, x])), title = (x: Point): string => ('entry' in x.of ? x.of.entry.title : 'line' in x.of ? x.of.line : x.key)
beforeEach(() => localStorage.clear())

describe('what a meeting gave', () => {
  it('is read from what there is now: undone, it is not a result', () => {
    const before = [e('a'), e('b'), e('c'), e('d', { col: 'done' }), e('f'), e('g')], seen = [...seenWith([], before.map(p), title), { key: 'l', title: 'Holidays', did: ' Two weeks ' }, { key: 'm', title: 'Crane' }]
    const now = [e('a', { who: ['Pau'], due: '2027-01-08' }), e('b', { col: 'done' }), e('c'), e('d'), e('f'), e('g')], r = resultsOf(seen, map(now), [p(now[2]), p(now[5])], [])
    expect(r.done).toEqual([{ key: 'a', title: 'A', who: ['Pau'], due: '2027-01-08' }, { key: 'b', title: 'B', ended: true }, { key: 'd', title: 'D', again: true }, { key: 'f', title: 'F', over: true }, { key: 'l', title: 'Holidays', did: 'Two weeks' }])
    expect(r.left.map((s) => s.key)).toEqual(['c', 'g', 'm']); expect(resultsOf(seen.slice(0, 2), map(before), before.map(p)).done).toEqual([])
  })
  it('what was taken off by hand is neither a result nor left', () => { const l = [e('a')], r = resultsOf(seenWith([], l.map(p), title), map(l), [], l.map(p)); expect(r).toEqual({ done: [], left: [] }) })
  it('a point that was there keeps how it was, and what comes is added', () => { const s = seenWith([], [p(e('a'))], title); expect(seenWith(s, [p(e('a', { who: ['Pau'] })), p(e('b'))], title).map((x) => [x.key, x.was?.who])).toEqual([['a', ['Ana']], ['b', ['Ana']]]) })
})
describe('what is kept', () => {
  it('comes back as it was, by project, and goes on for half a day', () => {
    const k = { touch: { off: ['a'], first: ['b'], added: [], lines: [{ key: 'l', text: 'Holidays' }] }, notes: 'Do not say it', going: { start: Date.now() - 1000, at: 'b', seen: [{ key: 'b', title: 'B', was: { who: ['Ana'], due: '', col: 'todo' as const } }] } }
    expect(keep('p', k)).toBe(true); expect(keptOf('p')).toEqual(k); expect(keptOf('q').notes).toBe(''); expect(keptOf('p', Date.now() + 13 * 3_600_000).going).toBeNull(); expect(keptOf('constructor').notes).toBe('')
    dropAgendas(['p']); expect(keptOf('p').notes).toBe('')
  })
  it('left alone for hours its clock begins again with what there was; the next day only what was agreed is left', () => {
    const H = 3_600_000, t = Date.now() - 60 * H, was = { who: ['Ana'], due: '', col: 'todo' as const }, seen = [{ key: 'b', title: 'B', was }, { key: 'l', title: 'Holidays', did: 'Two weeks' }], decided = [{ key: 'n', at: '2026-12-23T09:00:00.000Z', made: true as const }], k = { touch: { off: [], first: [], added: [], lines: [] }, notes: '', going: { start: t, last: t + H, at: 'b', seen, decided } }
    keep('p', k); expect(keptOf('p', t + 2 * H).going).toEqual(k.going); expect(keptOf('p', t + 9 * H).going).toEqual({ start: t + 9 * H, last: t + 9 * H, at: '', seen: [seen[0], { ...seen[1], old: true }], decided }); expect(keptOf('p', t + 30 * H).going).toEqual({ start: t + 30 * H, last: t + 30 * H, at: '', seen: [{ ...seen[1], old: true }], decided })
  })
  it('broken, it is empty and nothing falls', () => { for (const x of ['[1', '[]', '{"p":3}', '{"p":{"touch":{"lines":[3]},"going":{"start":"x"}}}']) { localStorage.setItem(AGENDA_KEY, x); expect(keptOf('p')).toEqual({ touch: { off: [], first: [], added: [], lines: [] }, notes: '', going: null }) } })
  it('ended, what was agreed goes and the notes stay', () => {
    const k = afterEnd({ touch: { off: ['z'], first: ['a', 'l', 'm'], added: ['a'], lines: [{ key: 'l', text: '1' }, { key: 'm', text: '2' }] }, notes: 'N', going: { start: 1, at: '', seen: [] } }, [{ key: 'l', title: '1' }, { key: 'a', title: 'A' }])
    expect(k).toEqual({ touch: { off: [], first: ['m'], added: [], lines: [{ key: 'm', text: '2' }] }, notes: 'N', going: null })
  })
})
