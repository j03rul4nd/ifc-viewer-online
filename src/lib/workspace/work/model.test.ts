import { describe, expect, it } from 'vitest'
import { comment, createWork, decision, isLate, needsMyReview, parseQuery, parseQuick, publishWork, requestAgain, runQuery, setAssignees, setReviewers, setState, suggestAssignees, vote, type Person, type WorkItem } from './model'
import { cleanItem, loadWork, saveWork } from './store'

const PEOPLE: Person[] = [
  { id: 'lm', name: 'Laia Mas', initials: 'LM', title: 'BIM coordinator' },
  { id: 'pv', name: 'Pau Vidal', initials: 'PV', title: 'MEP engineer' },
  { id: 'ms', name: 'Marta Soler', initials: 'MS', title: 'Structural engineer' },
]
const T = '2026-12-16T09:00:00.000Z'
const make = (over: Partial<WorkItem> = {}) => createWork([], { title: 'Check the ducts', author: 'lm', ...over }, T)

describe('tasks', () => {
  it('numbers items one after another and never reuses a number', () => {
    const [a] = make()
    const [b, second] = createWork(a, { title: 'Next', author: 'lm' }, T)
    expect(second.n).toBe(2)
    expect(createWork(b.filter((i) => i.n !== 1), { title: 'Third', author: 'lm' }, T)[1].n).toBe(3)
  })

  it('records who was added and who was removed', () => {
    const [items] = make({ assignees: ['pv'] })
    const [i] = setAssignees(items, 1, ['ms'], 'lm', T)
    expect(i.assignees).toEqual(['ms'])
    expect(i.events.slice(-2).map((e) => [e.what, e.to])).toEqual([['assigned', 'ms'], ['unassigned', 'pv']])
  })

  it('leaves an item alone when nothing changes', () => {
    const [items] = make({ assignees: ['pv'] })
    expect(setAssignees(items, 1, ['pv'], 'lm', T)[0]).toBe(items[0])
    expect(setState(items, 1, 'open', 'lm', T)[0]).toBe(items[0])
  })

  it('is late only while it is open', () => {
    const [items] = make({ due: '2026-12-15' })
    expect(isLate(items[0], '2026-12-16')).toBe(true)
    expect(isLate(setState(items, 1, 'done', 'lm', T)[0], '2026-12-16')).toBe(false)
  })
})

describe('reviews', () => {
  const review = () => make({ kind: 'review', reviewers: [{ who: 'pv', state: 'pending' }, { who: 'ms', state: 'pending' }] })[0]

  it('is approved only when everyone asked has approved', () => {
    const one = vote(review(), 1, 'pv', 'approved', '', T)
    expect(decision(one[0])).toBe('pending')
    expect(needsMyReview(one[0], 'ms')).toBe(true)
    expect(needsMyReview(one[0], 'pv')).toBe(false)
    expect(decision(vote(one, 1, 'ms', 'approved', '', T)[0])).toBe('approved')
  })

  it('one request for changes outweighs the approvals, until it is asked again', () => {
    const no = vote(vote(review(), 1, 'pv', 'approved', '', T), 1, 'ms', 'changes', 'Beam B-12', T)
    expect(decision(no[0])).toBe('changes')
    expect(decision(requestAgain(no, 1, 'lm', T)[0])).not.toBe('changes')
  })

  it('keeps the vote of someone who already answered when another person is added', () => {
    const [i] = setReviewers(vote(review(), 1, 'pv', 'approved', '', T), 1, ['pv', 'lm'], 'lm', T)
    expect(i.reviewers.map((r) => [r.who, r.state])).toEqual([['pv', 'approved'], ['lm', 'pending']])
  })

  it('closes when it is published', () => {
    const ok = vote(vote(review(), 1, 'pv', 'approved', '', T), 1, 'ms', 'approved', '', T)
    expect(publishWork(ok, 1, 'lm', T)[0].state).toBe('done')
  })
})

describe('writing a task in one line', () => {
  const now = new Date(2026, 11, 16, 10)
  it('takes the person, the label and the day out of the title', () => {
    expect(parseQuick('Check the ducts @pau #mep tomorrow', PEOPLE, 'en', now)).toMatchObject({ title: 'Check the ducts', assignees: ['pv'], labels: ['mep'], due: '2026-12-17' })
  })
  it('understands the day in Spanish', () => {
    expect(parseQuick('Revisar los conductos @pau mañana', PEOPLE, 'es', now).due).toBe('2026-12-17')
  })
  it('takes the little word before a day at the end with the day', () => {
    expect(parseQuick('Revisar la memoria antes de la reunión del jueves #mep', PEOPLE, 'es', now)).toMatchObject({ title: 'Revisar la memoria antes de la reunión del jueves', due: '2026-12-17', labels: ['mep'] })
    expect(parseQuick('Send the minutes by friday', PEOPLE, 'en', now)).toMatchObject({ title: 'Send the minutes', due: '2026-12-18' })
    expect(parseQuick('Pläne schicken am Freitag', PEOPLE, 'de', now)).toMatchObject({ title: 'Pläne schicken', due: '2026-12-18' })
    // Only with a date at the end, only one word, and never the whole title.
    expect(parseQuick('Send the minutes by 20/12', PEOPLE, 'en', now).title).toBe('Send the minutes')
    expect(parseQuick('Entregar el 20/12 los planos', PEOPLE, 'es', now)).toMatchObject({ title: 'Entregar el los planos', due: '2026-12-20' })
    expect(parseQuick('Due friday', PEOPLE, 'en', now).title).toBe('Due')
  })
  it('reads a day and month without a year as the nearest one', () => {
    expect(parseQuick('Planos 3/1', PEOPLE, 'es', now).due).toBe('2027-01-03')
    expect(parseQuick('Planos 10/12', PEOPLE, 'es', now).due).toBe('2026-12-10')
    expect(parseQuick('Planos 20/12', PEOPLE, 'es', now).due).toBe('2026-12-20')
  })
  it('leaves an unknown name in the text instead of dropping it', () => {
    expect(parseQuick('Ask @nobody about the roof', PEOPLE, 'en', now)).toMatchObject({ assignees: [], title: expect.stringContaining('nobody') })
  })
})

describe('finding tasks', () => {
  it('filters by state, person and words together', () => {
    let [items] = make({ assignees: ['pv'] })
    ;[items] = createWork(items, { title: 'Close the roof', author: 'lm', assignees: ['ms'] }, T)
    items = setState(items, 2, 'done', 'lm', T)
    const run = (q: string) => runQuery(items, parseQuery(q), { me: 'pv', today: '2026-12-16', people: PEOPLE }).map((i) => i.n)
    expect(run('is:open')).toEqual([1])
    expect(run('ducts')).toEqual([1])
    expect(run('is:open roof')).toEqual([])
  })

  it('filters by a word of the project name, or by having none', () => {
    let [items] = createWork([], { title: 'Plans', author: 'lm', projectId: 'p1' }, T)
    ;[items] = createWork(items, { title: 'Visit', author: 'lm', links: [{ type: 'project', id: 'p2', label: 'School' }] }, T)
    ;[items] = createWork(items, { title: 'Loose', author: 'lm' }, T)
    const projects = [{ id: 'p1', name: 'Biblioteca municipal' }, { id: 'p2', name: 'Escuela Sant Andreu' }]
    const run = (q: string) => runQuery(items, parseQuery(q), { me: 'pv', today: '2026-12-16', people: PEOPLE, projects }).map((i) => i.title)
    expect(run('project:munic')).toEqual(['Plans'])
    expect(run('project:andreu')).toEqual(['Visit'])
    expect(run('project:none')).toEqual(['Loose'])
    expect(run('project:hospital')).toEqual([])
  })

  it('suggests the person whose job it is', () => {
    expect(suggestAssignees([], PEOPLE, { text: 'MEP ducts clash', labels: ['mep'] })[0].id).toBe('pv')
  })
})

describe('keeping tasks in the browser', () => {
  const mem = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => { m.set(k, v) } } }
  it('reads back what it wrote', () => {
    const s = mem(), items = comment(make()[0], 1, 'Seen on site', 'pv', T)
    expect(loadWork(s as Storage)).toBeNull()
    expect(saveWork(items, s as Storage)).toBe(true)
    expect(loadWork(s as Storage)).toEqual(items)
  })
  it('drops what is not a task', () => {
    expect(cleanItem(null)).toBeNull()
    expect(cleanItem({ title: 'no number' })).toBeNull()
  })
})
