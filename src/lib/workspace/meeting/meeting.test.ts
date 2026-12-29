// The truths of the meeting (docs/LINKS.md, M1–M4, M6) that need no screen.
import { beforeEach, describe, expect, it } from 'vitest'
import type { Entry } from '../work/work-all'
import { addDays } from '../work/work-all'
import { NONE, sinceIs, turnsOf } from './meeting.kit'
import { endedSince, sinceOf, turns, waitOf, whole, mapOf } from './meeting'
import { begun, endMeeting, GOING_KEY, goingOn, keepGoing, likeBy, likedBy, pastOf, takeUp } from './past'

const TODAY = '2026-12-23', SINCE = '2026-12-22T09:30:00.000Z'
let n = 0
const one = (e: Partial<Entry>): Entry => ({ key: `t-${++n}`, kind: 'task', n, title: `T${n}`, who: [], by: 'm1', col: 'todo', due: '', start: '', hours: 0, projectId: '', project: '', labels: [], high: false, after: [], rank: 0, created: `2026-12-01T10:00:00.${String(n).padStart(3, '0')}Z`, updated: '', ended: '', talk: 0, of: { work: {} }, ...e }) as Entry
beforeEach(() => { n = 0; localStorage.clear(); sessionStorage.clear() })

it('a problem written since the last meeting is said, once, and what was there before is not', () => {
  const leak = one({ kind: 'problem', created: '2026-12-23T08:00:00.000Z' }), old = one({ kind: 'problem' }), task = one({ created: '2026-12-23T08:00:00.000Z' }), late = one({ kind: 'problem', created: '2026-12-22T10:00:00.000Z', due: '2026-12-22' }), over = one({ kind: 'problem', created: '2026-12-23T08:00:00.000Z', col: 'done', ended: '2026-12-23T09:00:00.000Z' })
  const all = whole([leak, old, task, late, over], SINCE, TODAY); expect(all.made).toEqual([leak]); expect(all.late).toEqual([late]); expect(all.ended).toEqual([over])
})

describe('since when', () => {
  it('M1: what ended after the last meeting, and nothing else', () => {
    const l = [one({ col: 'done', ended: '2026-12-22T09:29:59.999Z' }), one({ col: 'done', ended: '2026-12-22T09:30:00.001Z' }), one({ col: 'done', ended: SINCE }), one({ ended: '2026-12-22T10:00:00.000Z' }), one({ col: 'done', ended: '2026-12-23T08:00:00.000Z' })]
    expect(endedSince(l, SINCE).map((e) => e.key)).toEqual(['t-5', 't-2'])
  })
  it('M1: the first time, from the last working day; on a Monday, from Friday', () => {
    for (const [now, day] of [[new Date(2026, 11, 23, 9), 22], [new Date(2026, 11, 21, 9), 18], [new Date(2026, 11, 20, 9), 18]] as const) { const s = sinceOf([], now); expect(s.how).toBe('day'); expect(new Date(s.at).getDate()).toBe(day); expect(new Date(s.at).getHours()).toBe(0) }
  })
  it('M1: it counts from the last one that was closed before it began, also twenty minutes before', () => {
    const past = ['2026-12-22T09:30:00.000Z', '2026-12-23T09:30:00.000Z']
    expect(sinceOf(past, new Date('2026-12-23T09:50:00Z'))).toEqual({ at: past[1], how: 'meeting' }); expect(sinceOf(past, new Date('2026-12-23T09:10:00Z'))).toEqual({ at: past[0], how: 'meeting' }); expect(sinceOf(past, new Date('2026-12-24T09:30:00Z'))).toEqual({ at: past[1], how: 'meeting' }); expect(sinceOf([past[1]], new Date('2026-12-23T09:15:00Z')).how).toBe('day')
  })
  it('M6: only ending it writes it, and each project has its own', () => {
    keepGoing('', { ...begun(Date.now() - 60_000), at: 'Marta' }); expect(goingOn('')?.at).toBe('Marta'); expect(goingOn('p')).toBeNull(); expect(pastOf('')).toEqual([])
    expect(endMeeting('')).toBe(true); expect(pastOf('')).toHaveLength(1); expect(pastOf('p')).toEqual([]); for (let i = 9; i > 0; i--) endMeeting('', new Date(Date.now() - i * 86_400_000).toISOString()); expect(pastOf('')).toHaveLength(5)
    // Ended again and again on the same morning, the one of yesterday is still there to count from.
    const before = pastOf('')[4]; for (let i = 0; i < 9; i++) endMeeting(''); expect(pastOf('')).toHaveLength(5); expect(pastOf('')[3]).toBe(before); expect(sinceOf(pastOf(''))).toEqual({ at: pastOf('')[4], how: 'meeting' })
    likeBy('projects'); expect(likedBy()).toBe('projects'); expect(pastOf('')).toHaveLength(5); localStorage.setItem('ifc:workspace-meetings:v1', '[1'); expect(likedBy()).toBe('people'); expect(pastOf('constructor')).toEqual([])
  })
})

describe('the one that is going on', () => {
  const MIN = 60_000, T = Date.parse('2026-12-23T09:00:00.000Z'), d = { key: 't-1', at: '2026-12-23T09:01:00.000Z', due: '' }
  it('not closed and touched a while ago it is the same one, with its minutes', () => {
    keepGoing('', { start: T, last: T + 50 * MIN, at: 'Marta', decided: [d] }, T + 50 * MIN); expect(takeUp('', T + 100 * MIN)).toEqual({ start: T, last: T + 50 * MIN, at: 'Marta', decided: [d] }); expect(takeUp('p', T + 100 * MIN).start).toBe(T + 100 * MIN)
  })
  it('hours after anybody touched it, it is another with its clock at zero, and what was decided is still there', () => {
    keepGoing('', { start: T, last: T + 5 * MIN, at: 'Marta', decided: [d] }, T + 5 * MIN); expect(takeUp('', T + 520 * MIN)).toEqual({ start: T + 520 * MIN, last: T + 520 * MIN, at: '', decided: [d] }); expect(takeUp('', T + 15 * 1440 * MIN).decided).toEqual([])
  })
  it('closed, nothing of it is left, and the others are as they were', () => {
    keepGoing('', { ...begun(T), decided: [d] }, T); keepGoing('p', begun(T), T); keepGoing('', null, T); expect(goingOn('', T)).toBeNull(); expect(goingOn('p', T)?.start).toBe(T)
  })
  it('the one that the version before left in the tab goes on, and once closed it does not come back', () => {
    sessionStorage.setItem('ifc:workspace-meeting-now', JSON.stringify({ scope: '', start: T, at: 'Pau' })); expect(takeUp('', T + 30 * MIN)).toEqual({ start: T, last: T, at: 'Pau', decided: [] }); expect(takeUp('', T + 520 * MIN).start).toBe(T + 520 * MIN)
    keepGoing('', takeUp('', T + 30 * MIN), T + 30 * MIN); keepGoing('', null, T + 40 * MIN); expect(goingOn('', T + 40 * MIN)).toBeNull()
  })
  it('broken, it begins another and nothing falls', () => { for (const x of ['[1', '[]', '{"":3}', '{"":{"start":"x"}}', `{"":{"start":${T},"decided":[3,{"key":1}]}}`]) { localStorage.setItem(GOING_KEY, x); expect(takeUp('', T).decided).toEqual([]) } expect(takeUp('constructor', T).at).toBe('') })
})

describe('what is said', () => {
  it('M4: it waits for what has to end first, for who looks at it, or for who answers', () => {
    const a = one({ who: ['Pau'] }), b = one({ after: ['t-1'] }), c = one({ col: 'review', who: ['Pau'], by: 'Marta' }), d = one({ kind: 'delivery', col: 'review', who: ['Ona'], by: 'Marta' }), q = one({ kind: 'question', who: ['Luis'] }), all = [a, b, c, d, q], w = (e: Entry) => { const x = waitOf(e, mapOf(all)); return x && [x.how, x.who, x.on.map((o) => o.key)] }
    expect(w(a)).toBeNull(); expect(w(b)).toEqual(['after', ['Pau'], ['t-1']]); expect(w(c)).toEqual(['look', ['Marta'], []]); expect(w(d)).toEqual(['look', ['Ona'], []]); expect(w(q)).toEqual(['answer', ['Luis'], []])
    expect(waitOf(b, mapOf([{ ...a, col: 'done' }, b]))).toBeNull()
  })
  it('M1: what was called done and the last version still has is never said as finished, and it is told until it is opened again', () => {
    const l = [one({ who: ['Pau'], col: 'done', ended: '2026-12-23T08:00:00.000Z' }), one({ who: ['Pau'], col: 'done', ended: '2026-11-02T08:00:00.000Z' }), one({ who: ['Pau'], col: 'done', ended: '2026-12-23T08:00:00.000Z' }), one({ who: ['Pau'] })], still = new Set(['t-1', 't-2', 't-4'])
    const w = whole(l, SINCE, TODAY, still); expect([w.ended.map((e) => e.key), w.back.map((e) => e.key)]).toEqual([['t-3'], ['t-1', 't-2']])
    const [t] = turns([l[1]], { by: 'people', since: SINCE, today: TODAY, name: (x) => x, still }); expect(t.id).toBe('Pau'); expect(t.back).toHaveLength(1)
  })
  it('M2: nothing late is left out, neither of everybody nor in the turns, and what has nobody has its turn, the last', () => {
    const l = [one({ due: '2026-12-01' }), one({ due: '2026-12-01', who: ['Zoe'] }), one({ due: '2026-12-01', who: ['Zoe'], col: 'review', by: 'Ana' }), one({ due: '2026-12-01', who: ['Ana'], after: ['t-1'] }), one({ due: '2026-12-01', kind: 'question', who: ['Ana'] }), one({ due: '2026-12-01', col: 'done', ended: '2026-12-02T00:00:00.000Z' })]
    expect(whole(l, SINCE, TODAY).late.map((e) => e.key).sort()).toEqual(['t-1', 't-2', 't-3', 't-4', 't-5'])
    const t = turnsOf(l, 'people'); expect(t.map((x) => x.id)).toEqual(['Ana', 'm1', 'Zoe', NONE].filter((x) => t.some((y) => y.id === x))); expect(t[t.length - 1].id).toBe(NONE); expect(new Set(t.flatMap((x) => x.late.map((e) => e.key)))).toEqual(new Set(['t-1', 't-2', 't-3', 't-4', 't-5']))
  })
  it('M2: with a thousand made up at random, what is late is always in some turn, and each open thing of a person is said or counted', () => {
    let s = 11; const r = (k: number): number => (s = (s * 48271) % 2147483647) % k, names = ['Ana', 'Pau', 'Zoe', 'm1'], cols = ['todo', 'doing', 'review', 'done'] as const, kinds = ['task', 'problem', 'question', 'delivery'] as const
    const l = Array.from({ length: 1000 }, () => one({ who: names.filter(() => r(3) === 0), by: names[r(4)], col: cols[r(4)], kind: kinds[r(4)], due: r(3) ? `2026-12-${10 + r(20)}` : '', projectId: r(3) ? `p${r(3)}` : '', after: r(5) ? [] : [`t-${1 + r(1000)}`] })).map((e) => (e.col === 'done' ? { ...e, ended: `2026-12-${20 + r(4)}T10:00:00.000Z` } : e))
    for (const by of ['people', 'projects'] as const) {
      const t = turnsOf(l, by), late = l.filter((e) => e.col !== 'done' && e.due && e.due < TODAY).map((e) => e.key); expect(new Set(t.flatMap((x) => x.late.map((e) => e.key)))).toEqual(new Set(late))
      for (const x of t) { const own = by === 'people' ? l.filter((e) => e.col !== 'done' && (x.id === NONE ? !e.who.length : e.who.includes(x.id))) : l.filter((e) => e.col !== 'done' && (x.id === NONE ? !e.projectId : e.projectId === x.id)), said = [...x.late, ...x.doing, ...x.next, ...x.waiting.map((w) => w.e)]; expect(new Set(said.map((e) => e.key)).size).toBe(said.length); expect(new Set(own.filter((e) => !said.includes(e)).map((e) => e.key)), `${by} ${x.id}`).toEqual(new Set(x.rest.map((e) => e.key))) }
    }
  })
  it('what is for this week is said, and what is later or has no day is kept apart', () => {
    const l = [one({ key: 'near', who: ['Marta'], due: addDays(TODAY, 2) }), one({ key: 'week', who: ['Marta'], due: addDays(TODAY, 7) }), one({ key: 'far', who: ['Marta'], due: addDays(TODAY, 8) }), one({ key: 'never', who: ['Marta'] })], [t] = turnsOf(l, 'people')
    expect(t.next.map((e) => e.key)).toEqual(['near', 'week']); expect(t.rest.map((e) => e.key)).toEqual(['far', 'never'])
  })
  it('M3: by the alphabet, whoever has more', () => {
    const l = [...Array.from({ length: 5 }, () => one({ who: ['Zoe'], due: '2026-12-01' })), one({ who: ['Álex'] }), one({ who: ['Marta'], col: 'doing' }), one({ who: ['m1'] })]
    expect(turnsOf(l, 'people').map((t) => t.id)).toEqual(['Álex', 'Marta', 'm1', 'Zoe'])
  })
  it('what somebody asked is in their turn as waiting, and in the turn of who has to answer as something to do', () => {
    const l = [one({ kind: 'question', who: ['Pau'], by: 'Marta' })], t = turnsOf(l, 'people'), of = (id: string) => t.find((x) => x.id === id)!
    expect(of('Marta').waiting.map((w) => w.who)).toEqual([['Pau']]); expect(of('Marta').next).toEqual([]); expect(of('Pau').next.map((e) => e.key)).toEqual(['t-1']); expect(of('Pau').waiting).toEqual([])
  })
  it('a turn that is left with nothing in the middle of the meeting stays in its place', () => { expect(turnsOf([one({ who: ['Ana'] })], 'people', new Set(['Zoe', 'Ana'])).map((t) => t.id)).toEqual(['Ana', 'Zoe']) })
  it('says from when it counts', () => expect(sinceIs).toBe(SINCE))
})
