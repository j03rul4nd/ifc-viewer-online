import { describe, expect, it } from 'vitest'
import { createWork, vote } from '../work/model'
import { dismiss, loadDismissed, nextSteps, type StepContext } from './next-steps'

const T = '2026-12-16T09:00:00.000Z'
const ctx = (over: Partial<StepContext> = {}): StepContext => ({ me: 'lm', today: '2026-12-16', work: [], projects: [], pageProjects: [], scenes: [], cde: null, ...over } as StepContext)
const review = (author: string, who: string) => createWork([], { title: 'Ready to show?', author, kind: 'review', reviewers: [{ who, state: 'pending' }] }, T)[0]
const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } as Storage }

describe('what comes next', () => {
  it('says nothing when there is nothing to do', () => expect(nextSteps(ctx())).toEqual([]))

  it('puts the review someone is waiting for first', () => {
    let work = review('pv', 'lm')
    ;[work] = createWork(work, { title: 'Late', author: 'lm', assignees: ['lm'], due: '2026-12-01' }, T)
    expect(nextSteps(ctx({ work })).map((s) => s.kind)).toEqual(['review', 'late'])
  })

  it('tells the author, and only the author, that an approved one can be published', () => {
    const work = vote(review('lm', 'pv'), 1, 'pv', 'approved', '', T)
    expect(nextSteps(ctx({ work })).map((s) => s.kind)).toEqual(['publish'])
    expect(nextSteps(ctx({ work, me: 'ms' }))).toEqual([])
  })

  it('a late task nobody has is late, not just without an owner; put off today, it is back tomorrow', () => {
    const s = mem()
    let work = createWork([], { title: 'Hand over the report', author: 'lm', due: '2026-12-01' }, T)[0]
    work = createWork(work, { title: 'No date', author: 'lm' }, T)[0]
    const steps = nextSteps(ctx({ work }))
    expect(steps).toMatchObject([{ kind: 'late', name: 'Hand over the report', due: '2026-12-01' }, { kind: 'unassigned', name: 'No date', count: 1 }])
    dismiss(steps[0], s)
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s) })).map((x) => x.kind)).toEqual(['unassigned'])
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s), today: '2026-12-17' })).map((x) => x.kind)).toEqual(['late', 'unassigned'])
    // Somebody else's late task is theirs.
    expect(nextSteps(ctx({ work: createWork([], { title: 'Theirs', author: 'lm', assignees: ['pv'], due: '2026-12-01' }, T)[0] }))).toEqual([])
  })

  it('a task due today, mine or nobody\'s, comes before it is late; tomorrow it is late', () => {
    let work = createWork([], { title: 'Send the minutes', author: 'lm', due: '2026-12-16' }, T)[0]
    work = createWork(work, { title: 'Mine today', author: 'pv', assignees: ['lm'], due: '2026-12-16' }, T)[0]
    work = createWork(work, { title: 'Theirs today', author: 'lm', assignees: ['pv'], due: '2026-12-16' }, T)[0]
    expect(nextSteps(ctx({ work })).map((x) => [x.kind, x.name])).toEqual([['today', 'Mine today']])
    expect(nextSteps(ctx({ work, today: '2026-12-17' })).map((x) => x.kind)).toEqual(['late'])
    expect(nextSteps(ctx({ work }), 9).some((x) => x.name === 'Theirs today')).toBe(false)
    // Put off today, it still comes back when it is late.
    const s = mem(); dismiss(nextSteps(ctx({ work }))[0], s)
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s) })).map((x) => x.name)).toEqual(['Send the minutes'])
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s), today: '2026-12-17' })).map((x) => x.name)).toEqual(['Mine today'])
  })

  it('shows one late task and says how many more are late', () => {
    let work = createWork([], { title: 'A', author: 'lm', due: '2026-12-01' }, T)[0]
    work = createWork(work, { title: 'B', author: 'lm', due: '2026-12-02' }, T)[0]
    work = createWork(work, { title: 'C', author: 'lm', assignees: ['lm'], due: '2026-12-03' }, T)[0]
    expect(nextSteps(ctx({ work }))).toMatchObject([{ kind: 'late', more: 2 }])
    const s = mem(); dismiss(nextSteps(ctx({ work }))[0], s)
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s) }))).toMatchObject([{ kind: 'late', more: 1 }])
  })

  it('an idea waved away twice stops coming, waiting work does not', () => {
    const s = mem()
    dismiss({ id: 'unassigned:1', kind: 'unassigned' }, s); dismiss({ id: 'unassigned:1.2', kind: 'unassigned' }, s)
    dismiss({ id: 'review:8', kind: 'review' }, s); dismiss({ id: 'review:9', kind: 'review' }, s)
    let work = review('pv', 'lm')
    ;[work] = createWork(work, { title: 'Nobody has it', author: 'lm' }, T)
    expect(nextSteps(ctx({ work, dismissed: loadDismissed(s) })).map((x) => x.kind)).toEqual(['review'])
  })
})
