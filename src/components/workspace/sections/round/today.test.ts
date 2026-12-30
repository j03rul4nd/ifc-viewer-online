import { describe, expect, it } from 'vitest'
import { togetherOf } from './today'
import { printsOf } from '../../../../lib/workspace/decide/print'
import type { ReviewInput } from '../../../../lib/workspace/decide/review'
import type { Decision, Said } from '../../../../lib/workspace/decide/types'
import type { NextStep } from '../../../../lib/workspace/context/next-steps'
import type { Issue } from '../../../../lib/workspace/issues/model'
import type { Delivery, Project } from '../../../../lib/workspace/projects/model'
import type { ClashRun } from '../../../../lib/workspace/round-clash/types'
import type { IssueProposal, Round, RoundItem, RoundState } from '../../../../lib/workspace/round/types'
import { asksText, cut, versionTitle } from './asks-text'
import { readClashes, readVersion, type VersionRead } from './reads'
import { outText } from '../site/seat-words'
import { siteT } from '../site/strings'
import { roundT } from './strings'
import { handoverOf, type Handover, type HandoverSaid } from '../../../../lib/workspace/work/extra'
import type { RuleSet } from '../rules/rules-lib'
import { asksOf, checkedOf, decidedOf, looksOf, ORDER, pendingAnswer, untoldOf, waiting, whyOf, type Asks, type TodayInput } from './today'

const es = (t: string, v?: Record<string, unknown>): string => roundT('es', t, v)
const delivery = (id: string, label: string, o: Partial<Delivery> = {}): Delivery => ({ id, label, at: `2026-12-0${label.slice(1)}`, fileName: 'CASA-A-P01.ifc', checkKey: 'k', score: 80, total: 1, ...o }) as Delivery
const project = (id = 'p', o: Partial<Project> = {}): Project => ({ id, name: `Casa ${id}`, discipline: 'Arquitectura', created: '2026-12-01', updated: '2026-12-02', deliveries: [delivery(`${id}1`, 'v1'), delivery(`${id}2`, 'v2')], ...o }) as Project
const item = (state: RoundState, o: Partial<RoundItem> = {}): RoundItem => ({ id: `${state}${Math.random()}`, state, rule: 'R1', severity: 'warning', el: { g: `g${Math.random()}`, n: '', c: 'IfcWall' }, m: '', ...o })
const round = (p: Project, items: RoundItem[] = [], o: Partial<Round> = {}): Round => {
  const counts = { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }
  for (const i of items) counts[i.state]++
  return { v: 1, id: `${p.id}2`, projectId: p.id, fromId: `${p.id}1`, stream: '', at: '', items, counts, proposals: [], quantities: null, timings: { total: 1 }, model: { failure: null, changes: [], guidRegenerated: false }, ...o } as unknown as Round
}
const proposal = (guid: string, suggest: IssueProposal['suggest'], done?: IssueProposal['done']): IssueProposal => ({ guid, n: 1, title: 't', assignee: '', suggest, left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [], ...(done ? { done } : {}) })
const issue = (guid: string, o: Partial<Issue> = {}): Issue => ({ guid, n: 1, title: guid, status: 'open', priority: 'normal', assignee: '', created: '2026-12-01', updated: '2026-12-01', due: null, projectId: 'p', elements: [], viewpoints: [], comments: [], events: [], ...o }) as unknown as Issue
const said = (what: Said['what'], o: Partial<Said> = {}): Said => ({ id: 's', at: '2026-12-05', by: 'Marta', what, label: 'v2', deliveryId: 'p2', ...o })
const review = (p: Project, r: Round, issues: Issue[] = [], decisions: Decision[] = []): ReviewInput => ({ project: p, delivery: p.deliveries[p.deliveries.length - 1], round: r, clashes: null, trend: null, issues: [...issues, ...r.proposals.filter((q) => !issues.some((i) => i.guid === q.guid)).map((q) => issue(q.guid, { projectId: p.id, ...(q.suggest === 'reopen' ? { status: 'resolved' as const } : {}) }))], decisions, today: '2026-12-10' })
const read = (p: Project, r: Round | null, issues: Issue[] = [], decisions: Decision[] = []): VersionRead => readVersion(p, p.deliveries[p.deliveries.length - 1], r && review(p, r, issues, decisions))
const input = (o: Partial<TodayInput> = {}): TodayInput => ({ projects: [project()], versions: [], issues: [], steps: [], checks: [], gone: new Set(), day: '2026-12-10', backup: { due: false, last: null }, ...o })
const whys = (o: Partial<TodayInput>): string[] => waiting(input(o)).map((w) => w.why)

describe('what a version asks for', () => {
  const p = project()
  it('says it with project, discipline and version, and only what is not decided', () => {
    const v = read(p, round(p, [item('new'), item('same')], { proposals: [proposal('a', 'resolve'), proposal('b', 'resolve', { what: 'kept', at: '', by: 'Joel' }), proposal('c', 'reopen')] }))
    expect(versionTitle(es, v.project, v.d)).toBe('Casa p · Arquitectura · v2')
    expect(versionTitle(es, { ...v.project, name: cut('Hospital '.repeat(14).trim()) }, v.d)).toMatch(/^Hospital .{30,40}… · Arquitectura · v2$/)
    expect(asksText(es, 'es', asksOf(v), decidedOf(v))).toBe('1 de 4 decisiones tomadas · por decidir: 1 incidencia vuelve a fallar, 1 de datos y 1 incidencia parece resuelta')
    expect([whyOf(v), decidedOf(v)]).toEqual(['back', { decided: 1, of: 4, later: 0 }])
  })
  it('how many decisions, and of what: the parts add up to the whole', () => {
    const say = (a: Partial<Asks>, of: number): string => asksText(es, 'es', { ...asksOf({ left: [] }), ...a }, { decided: 0, of })
    expect([say({ causes: 18, data: 1 }, 19), say({ causes: 18 }, 18), say({ data: 1 }, 1), say({ close: 1 }, 1), say({}, 0)]).toEqual(['19 decisiones: 18 de choques y 1 de datos', '18 decisiones de choques', '1 decisión de datos', '1 incidencia parece resuelta', ''])
  })
  it('a review is half done only when a person decided something in it', () => {
    const left = proposal('a', 'resolve')
    expect(whyOf(read(p, round(p, [], { proposals: [left, proposal('b', 'resolve', { what: 'resolved', at: '', by: 'v2' })] })))).toBe('review')
    expect(whyOf(read(p, round(p, [], { proposals: [left, proposal('b', 'resolve', { what: 'resolved', at: '', by: '-' })] })))).toBe('half')
    expect(whyOf(read(p, round(p, [], { proposals: [proposal('b', 'resolve', { what: 'resolved', at: '', by: '-' })] })))).toBeNull()
  })
  it('a first version asks about what it has, and calls none of it new', () => {
    const one = project('p', { deliveries: [delivery('p2', 'v1')] }), v = read(one, round(one, [item('new'), item('new', { rule: 'R2' })], { fromId: null }))
    expect([v.state, whyOf(v), asksText(es, 'es', asksOf(v), decidedOf(v))]).toEqual(['first', 'review', '2 decisiones de datos'])
  })
  it('what a person accepted asks no more, and the one that only fixed things asks nothing', () => {
    const items = [item('new'), item('new', { rule: 'R2' })], line = (k: number): Decision => ({ v: 1, id: `d${k}`, projectId: 'p', stream: '', deliveryId: 'p2', label: 'v2', at: `2026-12-03T0${k}:00:00Z`, by: 'Clara', what: 'accept', why: 'Agreed', prints: [printsOf(items)[k]], group: { kind: 'rule', rule: items[k].rule } })
    const half = read(p, round(p, items), [], [line(0)]), all = read(p, round(p, items), [], [line(0), line(1)])
    expect([whyOf(half), asksText(es, 'es', asksOf(half), decidedOf(half))]).toEqual(['half', '1 de 2 decisiones tomadas · por decidir: 1 de datos'])
    expect([whyOf(all), decidedOf(all), all.checked?.problems.accepted]).toEqual([null, { decided: 2, of: 2, later: 0 }, 2])
    expect(whyOf(read(p, round(p, [item('fixed'), item('gone')])))).toBeNull()
  })
  it('what was put off is not decided: it is counted apart, and the review has begun', () => {
    const put = { ...read(p, null), state: 'ready', left: [{ id: '1', group: 'new', about: 'cause', done: { by: 'Clara', person: true, what: 'later' } }, { id: '2', group: 'new', about: 'cause' }] } as unknown as VersionRead
    expect([whyOf(put), decidedOf(put), asksText(es, 'es', asksOf(put), decidedOf(put))]).toEqual(['half', { decided: 0, of: 2, later: 1 }, '1 para más tarde · por decidir: 1 de choques'])
  })
  it('of another comparison or another building, it says what it needs and never its figures', () => {
    const ask = [proposal('a', 'ask')], far = { model: { failure: 'other-model', changes: [], guidRegenerated: false } } as unknown as Partial<Round>
    for (const [r, state] of [[round(p, [item('new')], { fromId: 'gone', proposals: ask }), 'stale'], [round(p, [item('new')], { ...far, proposals: ask }), 'other']] as const) expect(read(p, r)).toMatchObject({ state, counts: null, left: [], said: [] })
    // Once a person said that it is the same project, it is a version like any other.
    expect(read(p, round(p, [], { ...far, sameProject: true, proposals: ask }))).toMatchObject({ state: 'ready', said: ['a'] })
    expect([whyOf(read(p, null)), read(p, null).counts]).toEqual(['compare', null])
    // Not readable is not "never compared": it asks for nothing, and says nothing.
    const shut = readVersion(p, p.deliveries[1], 'unread')
    expect([shut.state, whyOf(shut), checkedOf({ projects: [p], versions: [shut], issues: [], gone: new Set() }, new Map([['p', { state: 'unread' }]]))]).toEqual(['unread', null, expect.objectContaining({ uncompared: [], unsearched: [] })])
  })
  it('what was here and is not any more is not "never compared": it is to be put right, and nobody knows what is new in it', () => {
    const lost = readVersion(p, p.deliveries[1], 'lost')
    expect([lost.state, whyOf(lost), checkedOf({ projects: [p], versions: [lost], issues: [], gone: new Set() }, new Map()).uncompared]).toEqual(['lost', 'wrong', [lost]])
  })
  it('a new problem that somebody has already does not ask again', () => {
    const el = { g: 'w1', n: '', c: 'IfcWall' }, r = round(p, [item('new', { el })])
    expect(asksOf(read(p, r)).data).toBe(1)
    expect(asksOf(read(p, r, [issue('a', { elements: [{ g: 'w1' }], origin: { deliveryId: 'p2', label: 'v2', rule: 'R1', checkKey: 'k' } })])).data).toBe(0)
  })
})

describe('Today', () => {
  const p = project(), back = read(p, round(p, [], { proposals: [proposal('a', 'reopen')] })), q = project('q'), fresh = read(q, round(q, [item('new')]))
  it('puts the most urgent first, whatever order things come in', () => {
    const issues = [issue('done', { said: [said('done')] }), issue('ask', { said: [said('question')] }), issue('today', { due: '2026-12-10' }), issue('late', { due: '2026-12-09' })]
    const steps = [{ id: 'r', kind: 'review', name: 'x', score: 1 }, { id: 'l', kind: 'late', name: 'y', score: 1, due: '2026-12-01' }, { id: 'i', kind: 'first-scene', name: 'z', score: 1 }] as NextStep[]
    expect(whys({ projects: [p, q], versions: [fresh, back], issues, steps, backup: { due: true, last: null } })).toEqual(['late', 'late', 'today', 'question', 'back', 'approval', 'review', 'said', 'backup'])
    // Late the longest, first.
    expect(waiting(input({ issues, steps })).slice(0, 2).map((w) => w.about)).toEqual(['step', 'issues'])
    expect(new Set(ORDER).size).toBe(ORDER.length)
  })
  it('several issues of a project are one line, and of two projects two', () => {
    const late = (guid: string, projectId: string): Issue => issue(guid, { projectId, due: '2026-12-01' })
    expect(waiting(input({ projects: [p, q], issues: [late('a', 'p'), late('b', 'q'), late('c', 'p')] })).map((w) => w.about === 'issues' && w.issues.map((i) => i.guid))).toEqual([['a', 'c'], ['b']])
  })
  it('one that looks fixed is not late: it is only to close, in its version', () => {
    const v = read(p, round(p, [], { proposals: [proposal('a', 'resolve')] })), a = issue('a', { due: '2026-12-01' })
    expect(whys({ issues: [a], versions: [v] })).toEqual(['review'])
    expect(whys({ issues: [a] })).toEqual(['late'])
  })
  it('nothing of a project that is not here, as an archived one or the example', () => {
    expect(whys({ issues: [issue('a', { projectId: 'example', due: '2026-12-01' })] })).toEqual([])
  })
  it('an answer waits until somebody says something after it, or a version comes', () => {
    const i = issue('a', { said: [said('done')], origin: { deliveryId: 'p1', label: 'v1', rule: 'R1', checkKey: 'k' } })
    expect(pendingAnswer(i, p)?.what).toBe('done')
    expect(pendingAnswer({ ...i, comments: [{ guid: 'c', at: '2026-12-06', by: '', text: 'x' }] }, p)).toBeNull()
    expect(pendingAnswer({ ...i, status: 'resolved' }, p)).toBeNull()
    const later = { ...p, deliveries: [...p.deliveries, delivery('p3', 'v3', { at: '2026-12-07' })] }
    expect(pendingAnswer(i, later)).toBeNull()
    // A question is not answered by a new version.
    expect(pendingAnswer({ ...i, said: [said('question')] }, later)?.what).toBe('question')
  })
  it('given to them, answered and pasted in the same minute, or by a clock that runs late: it waits all the same', () => {
    const i = issue('a', { comments: [{ guid: 'c', at: '2026-12-05T10:00:07Z', by: '', text: 'x' }], said: [said('question', { at: '2026-12-05T10:00:00Z', kept: '2026-12-05T10:00:30Z' })] })
    expect(pendingAnswer(i, p)?.what).toBe('question')
    expect(pendingAnswer({ ...i, comments: [{ guid: 'd', at: '2026-12-05T11:00:00Z', by: '', text: 'y' }] }, p)).toBeNull()
  })
  it('what was said to be done and is still there is said until they are told; a clash too', () => {
    const p3 = { ...p, deliveries: [...p.deliveries, delivery('p3', 'v3', { at: '2026-12-07' })] }
    const i = issue('a', { assignee: 'Marta', due: '2026-12-08', said: [said('done')], clash: { cause: 'c', pairs: ['|x~S|y'] } }), v = read(p3, round(p3, [], { id: 'p3', fromId: 'p2', still: [{ guid: 'a', left: 1, of: 2, with: {} }] }), [i])
    const of = (copied: string) => waiting(input({ projects: [p3], versions: [v], issues: [i], copied: () => copied }))
    expect(v.checked!.still.map((x) => x.guid)).toEqual(['a'])
    expect(of('2026-12-04')).toMatchObject([{ why: 'again', who: 'Marta', label: 'v3' }])
    // Told: what is left is that it is late.
    expect(of('2026-12-08').map((w) => w.why)).toEqual(['late'])
  })
  it('a week without a word is said, once per person, and not of what they do not know, answered or is late', () => {
    const l = [issue('a', { assignee: 'Diego' }), issue('b', { assignee: 'diego ' }), issue('late', { assignee: 'Diego', due: '2026-12-05' }), issue('told', { assignee: 'Marta', said: [said('question')], comments: [] })]
    const of = (copied: string) => waiting(input({ projects: [p], issues: l, copied: () => copied })).map((w) => [w.why, 'issues' in w ? w.issues.length : 0, w.about === 'silent' ? w.days : 0])
    expect(of('2026-12-03T10:00:00Z')).toEqual([['late', 1, 0], ['question', 1, 0], ['silent', 2, 7]])
    expect(of('2026-12-04T10:00:00Z')).toEqual([['late', 1, 0], ['question', 1, 0]]); expect(of('').some(([w]) => w === 'silent')).toBe(false)
  })
  it('a comment for oneself does not answer a question: only a reply does, and then it says that it is not copied yet', () => {
    const q = said('question'), i = issue('a', { assignee: q.by, said: [q] }), note = { guid: 'c', at: '2026-12-08T10:00:00Z', by: 'Joel', text: 'x' }
    expect(pendingAnswer({ ...i, comments: [note] }, p)?.what).toBe('question')
    const answered = { ...i, comments: [{ ...note, re: q.id }] }, of = (copied: string) => waiting(input({ projects: [p], issues: [answered], copied: () => copied })).map((w) => w.why)
    expect(pendingAnswer(answered, p)).toBeNull()
    expect([of(''), of('2026-12-07T10:00:00Z'), of('2026-12-09T10:00:00Z')]).toEqual([['reply'], ['reply'], []])
    // Closed, or of somebody else, the answer has no message to go in: that somebody has not got the issue yet.
    expect(waiting(input({ projects: [p], issues: [{ ...answered, status: 'closed' }, { ...answered, guid: 'b', assignee: 'Clara' }], copied: () => '' })).map((w) => w.why)).toEqual(['unsent'])
  })
  it('given and not copied: it is said, until the message is; not of oneself, and not what is from long before the version of now when nobody ever got a list', () => {
    const later = '2027-01-01T10:00:00.000Z', i = { ...issue('a', { assignee: 'Marta' }), created: later, origin: { deliveryId: p.deliveries[0].id, label: 'v1', rule: 'R' } } as unknown as Issue
    const of = (copied: string, x: Issue = i, me = 'Clara', of = p) => waiting(input({ projects: [of], issues: [x], me, copied: () => copied })).map((w) => w.why)
    expect([of(''), of('2026-12-31T10:00:00.000Z'), of('2027-01-02T10:00:00.000Z'), of('', i, 'marta')]).toEqual([['unsent'], ['unsent'], [], []])
    // Some weeks on it is still there: nobody has sent it. Of months ago, other ways were used.
    expect([of('', { ...i, created: '2026-11-20T10:00:00.000Z' }), of('', { ...i, created: '2026-08-20T10:00:00.000Z' })]).toEqual([['unsent'], []])
    // A new file came before the message was sent: they still do not know.
    expect(of('', { ...i, created: '2026-12-02T10:00:00.000Z' }, 'Clara', { ...p, deliveries: [...p.deliveries, delivery('p3', 'v3', { at: '2026-12-09' })] })).toEqual(['unsent'])
  })
  it('what lost its hole and was given to somebody waits for their message too, also when nothing was ever copied', () => {
    const i = { ...issue('a', { assignee: 'Pepe' }), created: '2027-01-01T10:00:00.000Z', lost: [{ pair: '|x~P|y' }] } as unknown as Issue
    expect(waiting(input({ projects: [p], issues: [i], me: 'Clara', copied: () => '' })).map((w) => w.why)).toEqual(['unsent'])
  })
  it('what one person was given in two projects, and a delivery to look at, is one line: one message says it all', () => {
    const at = '2027-01-01T10:00:00.000Z', b = project('b'), of = (guid: string, projectId: string, assignee: string): Issue => ({ ...issue(guid, { assignee, projectId }), created: at }) as Issue
    const l = waiting(input({ projects: [p, b], issues: [of('x', 'p', 'Iván'), of('y', 'b', 'iván ')], me: 'Clara', copied: () => '', tells: [{ project: b, delivery: b.deliveries[1], who: ['Iván', 'Olga'], due: '' }] })).flatMap((w) => (w.about === 'unsent' ? [[w.who, w.issues.length, w.looks.length, w.projects.length]] : []))
    expect(l).toEqual([['Iván', 2, 1, 2], ['Olga', 0, 1, 1]])
  })
  it('given to somebody else after an answer, it says that they do not know until their message is copied', () => {
    const i = issue('a', { assignee: 'Diego', said: [said('not-mine')], events: [{ at: '2026-12-08T10:00:00Z', by: 'Joel', what: 'assignee', to: 'Diego' }] }), of = (copied: string, x = i) => waiting(input({ projects: [p], issues: [x], copied: () => copied })).map((w) => [w.why, w.about === 'replies' && [w.who, w.passed]])
    expect([of(''), of('2026-12-07T10:00:00Z'), of('2026-12-09T10:00:00Z')]).toEqual([[['reply', ['Diego', 1]]], [['reply', ['Diego', 1]]], []])
    // Theirs from the start: nobody passed it on, and nobody has told them either.
    expect(of('', { ...i, said: [] })).toEqual([['unsent', false]])
  })
  it('two questions of one person are one line, whatever the capitals of their name', () => {
    const l = ['Marta', 'MARTA '].map((by, k) => issue(`q${k}`, { assignee: 'Marta', said: [said('question', { by, id: `z${k}` })] }))
    expect(waiting(input({ projects: [p], issues: l })).map((w) => w.about === 'answers' && w.issues.length)).toEqual([2])
  })
  it('what was put away is not in the list, and it is counted', () => {
    const o = input({ versions: [back], gone: new Set([back.d.id]) })
    expect([waiting(o), checkedOf(o, new Map()).away]).toEqual([[], 1])
  })
  it('says what nobody can answer for', () => {
    const o = input({ projects: [p, q], versions: [fresh, read(p, null)] })
    const c = checkedOf(o, new Map([['p', { state: 'never' }], ['q', { state: 'alone' }]]))
    expect([c.versions, c.uncompared.map((v) => v.d.id), c.unsearched.map((x) => x.id)]).toEqual([2, ['p2'], ['p']])
  })
})

describe('the clashes of a project', () => {
  const two = project('p', { deliveries: [delivery('a1', 'v1'), delivery('s1', 'v1', { stream: 'S' }), delivery('s2', 'v2', { stream: 'S' })] })
  const run = (ids: [string, string], o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'a1', projectId: 'p', at: '2026-12-03', sides: [{ deliveryId: ids[0], stream: '', label: '', fileName: '' }, { deliveryId: ids[1], stream: 'S', label: '', fileName: '' }], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0, tolerance: 0, ms: 0, ...o })
  it('not looked for is never a zero', () => {
    expect(readClashes(two, [null, null]).state).toBe('never')
    expect(readClashes(two, [run(['a1', 's2'])])).toMatchObject({ state: 'done', total: 0 })
    expect(readClashes(two, [run(['a1', 's1'], { total: 9 })])).toMatchObject({ state: 'old', total: 9 })
    expect(readClashes(two, [run(['a1', 's2'], { noShape: 1 })]).state).toBe('partial')
    expect(readClashes(project(), []).state).toBe('alone')
  })
  it('so far apart that they do not meet, it is still said that one is out of its place, and never as if only something was missing', () => {
    const seats = [{ ok: true, say: 'fits' as const }, { ok: false, say: 'height' as const, with: 0, by: 120.5 }], el = (d: number) => ({ d, g: `g${d}`, n: '', c: 'IfcWall' }), hit = (a: number, b: number) => ({ a: el(a), b: el(b), kind: 'hard' as const, at: [0, 0, 0] as [number, number, number] })
    const far = readClashes(two, [run(['a1', 's2'], { seats, apart: [[0, 1]], total: 1, clashes: [hit(1, 1)] })])
    // The one that was found is of the structure with itself: that one is worth what it says.
    expect(far).toMatchObject({ state: 'partial', total: 0, twins: 1, seats: { seats } }); expect(far.out).toBeUndefined()
    expect(outText(far.seats!, (s) => s.stream || 'Arquitectura', (t, v) => siteT('es', t, v), 'es')).toEqual(['El modelo S está a 120,5 m de donde encaja con Arquitectura.'])
    // A kilometre of empty ground between the two, and 1.2 to where it fits: one figure, the one to move it.
    expect(outText({ ...far.seats!, seats: [seats[0], { ok: false, say: 'apart', with: 0, by: 1000, step: 1200 }] }, (s) => s.stream || 'Arquitectura', (t, v) => siteT('es', t, v), 'es')).toEqual(['El modelo S está a 1,2 km de donde encaja con Arquitectura.'])
    expect(readClashes(two, [run(['a1', 's2'], { seats, apart: [[0, 1]] })]).out).toBe(true); expect(readClashes(two, [run(['a1', 's2'], { seats, total: 1, clashes: [hit(0, 1)] })]).out).toBe(true)
    expect(readClashes(two, [run(['a1', 's2'], { seats: [seats[0], { ok: false, say: 'unknown' }] })])).toMatchObject({ loose: true }); expect(readClashes(two, [run(['a1', 's2'], { seats: [seats[0], { ok: false, say: 'unknown' }] })]).seats).toBeUndefined()
  })
  it('the way to the clashes goes to a version that has them, and not to the one that asked', () => {
    const el = (d: number) => ({ d, g: `g${d}`, n: '', c: 'IfcWall' }), three = project('p', { deliveries: [delivery('a1', 'v1'), delivery('s2', 'v2', { stream: 'S' }), delivery('m1', 'v1', { stream: 'M' })] }), base = run(['a1', 's2'])
    const r = { ...base, id: 's2', sides: [...base.sides, { deliveryId: 'm1', stream: 'M', label: '', fileName: '' }], total: 1, clashes: [{ a: el(0), b: el(2), kind: 'hard' as const, at: [0, 0, 0] as [number, number, number] }] }
    expect(readClashes(three, [r]).deliveryId).toBe('a1'); expect(readClashes(three, [{ ...r, total: 0, clashes: [] }]).deliveryId).toBe('s2')
  })
  it('the search with the versions of today counts, not the last one made', () => {
    expect(readClashes(two, [run(['a1', 's1'], { at: '2026-12-09', total: 9 }), run(['a1', 's2'], { total: 3 })])).toMatchObject({ state: 'done', total: 3 })
  })
})

it('a version that moved whole goes before the others with something to decide, and what somebody has to be told goes before both', () => {
  const p = project('p'), q = project('q', { deliveries: [delivery('q0', 'v1'), delivery('q1', 'v2')] }), far = round(q, [item('new')]); far.model = { ...far.model, failure: null, originShift: [0.2, 0, 0] }; far.fromId = 'q0'; far.id = 'q1'
  const moved = read(q, far), list = waiting(input({ projects: [p, q], versions: [read(p, round(p, [item('new')])), moved] }))
  expect(moved.moved).toBeCloseTo(0.2, 6); expect(list.map((w) => w.project?.id)).toEqual(['q', 'p'])
  expect(ORDER.indexOf('unsent')).toBeLessThan(ORDER.indexOf('review'))
})
it('the versions of a project that nobody has begun are one line; what is begun, broken or of another project has its own', () => {
  const p = project('p', { deliveries: [delivery('p1', 'v1'), delivery('p2', 'v2')] }), q = project('q'), v = (o: Project, id: string): VersionRead => ({ ...read(o, round(o, [item('new')])), d: { ...o.deliveries[0], id } })
  const list = waiting(input({ projects: [p, q], versions: [v(p, 'a'), v(p, 'b'), v(q, 'c'), { ...v(p, 'd'), state: 'stale' }] }))
  expect(list.map((w) => (w.about === 'version' ? [w.why, w.read.d.id, (w.also ?? []).map((x) => x.d.id)] : w.about))).toEqual([['wrong', 'd', []], ['review', 'a', ['b']], ['review', 'c', []]])
  expect(waiting(input({ projects: [p], versions: [v(p, 'a'), v(p, 'b')], gone: new Set(['a']) })).map((w) => w.about === 'version' && w.read.d.id)).toEqual(['b'])
})

it('a clash between two disciplines is one decision, and what is of a file is of that file', () => {
  const x = (id: string, about: string, o = {}): never => ({ id, about, group: 'new', severity: 'error', size: 1, ...o }) as never
  const a = { d: { id: 'a' }, left: [x('cause:1', 'cause'), x('cause:2', 'cause'), x('rule:R', 'problems')] }, b = { d: { id: 'b' }, left: [x('cause:1', 'cause'), x('cause:3', 'cause'), x('rule:R', 'problems')] }
  expect(togetherOf([a, b])).toEqual({ left: 5, twice: 1 }); expect(togetherOf([a])).toEqual({ left: 3, twice: 0 })
  const done = { ...b, left: [x('cause:1', 'cause', { done: { by: 'Ana', person: true, what: 'accept' } }), ...b.left.slice(1)] }
  expect(togetherOf([a, done])).toEqual({ left: 4, twice: 0 })
})

describe('what one person gives another to look at', () => {
  const p = project(), hand = (id: string, ...set: Array<Partial<HandoverSaid>>): Map<string, Handover> => new Map([[id, handoverOf({ id: `h:${id}`, projectId: 'p', kind: 'handover', said: set.map((x, i) => ({ id: `${i}`, at: `2026-12-0${i + 1}T10:00:00.000Z`, by: 'x', src: 'person', set: x })) } as never)!]])
  const sent: Partial<HandoverSaid> = { by: 'Iker', what: 'Dos puertas', why: '', type: 'fixes', who: ['Marta', 'Olga'], due: '2026-12-12', fixes: [], state: 'ready' }
  const ok = { answer: { who: 'Marta', ok: true, why: '' } }, back = { answer: { who: 'Olga', ok: false, why: 'Falta el eje 3' } }
  const looks = (me: string, m: Map<string, Handover>, sets: RuleSet[] = []): string[] => looksOf({ me, projects: [p], handover: m, sets }).map((x) => `${x.why} ${x.what} ${x.name} ${x.by} ${x.note}`)
  it('whoever was asked is told, until they answer; whoever sent it, when it comes back', () => {
    expect(looks('Marta', hand('p2', sent))).toEqual(['look delivery v2 Iker Dos puertas'])
    expect([looks('Marta', hand('p2', sent, ok)), looks('Olga', hand('p2', sent, ok)).length, looks('Iker', hand('p2', sent)), looks('', hand('p2', sent))]).toEqual([[], 1, [], []])
    expect([looks('iker', hand('p2', sent, back)), looks('Marta', hand('p2', sent, back))]).toEqual([['returned delivery v2 Olga Falta el eje 3'], []])
  })
  it('who was asked and does not know it yet is said to whoever asked, until the message is copied', () => {
    const tells = (me: string, m: Map<string, Handover>, at = ''): string[] => untoldOf({ me, projects: [p], handover: m, told: () => at }).map((x) => x.who.join())
    expect([tells('Iker', hand('p2', sent)), tells('Iker', hand('p2', sent, ok)), tells('Marta', hand('p2', sent)), tells('Iker', hand('p2', sent), '2999-01-01'), tells('Iker', hand('p1', sent))]).toEqual([['Marta,Olga'], ['Olga'], [], [], []])
    expect(whys({ projects: [p], tells: untoldOf({ me: 'Iker', projects: [p], handover: hand('p2', sent), told: () => '' }) })).toEqual(['unsent', 'unsent'])
  })
  it('a version that has a newer one is not waited for', () => { expect(looks('Marta', hand('p1', sent))).toEqual([]) })
  it('rules that somebody else finished wait for a yes; one’s own do not', () => {
    const set = { id: 's', name: 'Hospital', versions: [{ version: 1, author: 'Iker', status: 'review', note: 'Tres reglas', rules: [], date: '' }], comments: [] } as unknown as RuleSet
    expect([looks('Marta', new Map(), [set]), looks('Iker', new Map(), [set])]).toEqual([['look rules Hospital Iker Tres reglas'], []])
    const asked = { ...set, versions: [{ ...set.versions[0], status: 'draft' }], talk: [{ id: 't', by: 'Marta', at: '2026-12-06T10:00:00.000Z', text: 'Falta la puerta' }] } as RuleSet
    expect([looks('Iker', new Map(), [asked]), looks('Marta', new Map(), [asked]), looks('Iker', new Map(), [{ ...asked, withdrawn: { by: 'Iker', at: '2026-12-07' } } as RuleSet])]).toEqual([['returned rules Hospital Marta Falta la puerta'], [], []])
  })
  it('it goes after what is late and before one’s own reviews', () => {
    const l = looksOf({ me: 'Marta', projects: [p], handover: hand('p2', sent), sets: [] })
    expect(whys({ projects: [p], looks: l, issues: [issue('a', { due: '2026-12-01', assignee: 'Olga' })], versions: [read(p, round(p, [item('new')]))] })).toEqual(['late', 'look', 'review'])
  })
})
