// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser } from '../round/test-kit'
import { dropRows, placesOf, rowsIn, rowsOut, untellRows, type Row } from '../../evidence/rows'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import { changeIssues, storedIssues } from '../issues/store'
import type { Project } from '../projects/model'
import { mergeWork } from '../projects/full-backup'
import { extrasOf, noExtras, sayHandover, sayWork, type Extras } from './extra'
import { createWork, setState, type WorkItem } from './model'
import { loadWork, saveWork } from './store'
import { addDays, barOf, byWhen, columns, entriesOf, filterEntries, followers, fromQuery, isLate, lateIf, mayWait, ME, NO_FILTER, laterBar, pushed, rankAt, tooSoon, toQuery, whoKnows, workKeys, type Entry } from './work-all'
import { withBehind, write, type Hands } from './write'

const T = '2026-06-10', at = (n: number): string => `2026-06-0${n}T10:00:00.00${n}Z`
const project = (id = 'p', name = 'Norte'): Project => ({ id, name, deliveries: [{ id: 'd1', label: 'v1', at: at(1), fileName: 'a.ifc' }, { id: 'd2', label: 'v2', at: at(2), fileName: 'a.ifc' }] }) as unknown as Project
const issue = (title: string, o: Partial<Issue> = {}): Issue => ({ ...newIssue({ title, projectId: 'p' }, 1, 'Marta', at(1))!, ...o })
const task = (title: string, o: Record<string, unknown> = {}, when = at(3)): WorkItem => createWork([], { title, author: ME, ...o }, when)[1]
const read = (o: { issues?: Issue[]; work?: WorkItem[]; extras?: Extras; me?: string; projects?: Project[] }): Entry[] => entriesOf({ issues: o.issues ?? [], work: o.work ?? [], projects: o.projects ?? [project()], extras: o.extras ?? noExtras(), me: o.me ?? 'Marta' })
const extras = async (...ids: string[]): Promise<Extras> => extrasOf((await Promise.all((ids.length ? ids : ['p']).map(async (p) => (await placesOf(p)).rows))).flat())
const hands: Hands = { me: 'Marta', work: () => loadWork() ?? [], commit: (f) => saveWork(f(loadWork() ?? [])) }

describe('a day that moves takes with it what waits for it', () => {
  const it3 = (): Entry[] => { const l = read({ work: [task('Roof', { due: '2026-06-10' }, at(1)), task('Baths', { due: '2026-06-12' }, at(2)), task('Paint', { due: '2026-06-13' }, at(3))].map((i, n) => ({ ...i, n: n + 1 })) }), by = (t: string): Entry => l.find((e) => e.title === t)!; return l.map((e) => (e.title === 'Baths' ? { ...e, after: [by('Roof').key] } : e.title === 'Paint' ? { ...e, after: [by('Baths').key] } : e)) }
  const days = (l: Entry[], list: Parameters<typeof withBehind>[1]): Record<string, string | undefined> => Object.fromEntries(withBehind(l, list).map(([e, c]) => [e.title, c.due]))
  it('all that is behind, one after another, and only when it has to', () => { const l = it3(), [roof] = [l.find((e) => e.title === 'Roof')!]; expect(days(l, [[roof, { due: '2026-06-20' }]])).toEqual({ Roof: '2026-06-20', Baths: '2026-06-22', Paint: '2026-06-23' }); expect(days(l, [[roof, { due: '2026-06-11' }]])).toEqual({ Roof: '2026-06-11' }) })
  it('what is given a day in the same press stays there, and a change without days moves nothing', () => { const l = it3(), of = (t: string): Entry => l.find((e) => e.title === t)!; expect(days(l, [[of('Roof'), { due: '2026-06-20' }], [of('Baths'), { due: '2026-06-20' }]])).toEqual({ Roof: '2026-06-20', Baths: '2026-06-20', Paint: '2026-06-21' }); expect(withBehind(l, [[of('Roof'), { title: 'x' }]])).toHaveLength(1); expect(days(l, [[of('Roof'), { due: '' }]])).toEqual({ Roof: '' }) })
})

describe('with no room left', () => {
  const full = (): (() => void) => { const real = localStorage.setItem.bind(localStorage); localStorage.setItem = () => { throw new DOMException('full', 'QuotaExceededError') }; return () => { localStorage.setItem = real } }
  it('a change is not said to be saved, and nothing is half written', async () => {
    saveWork([task('Doors', { projectId: 'p' })]); const [e] = read({ work: loadWork()! }).filter((x) => x.title === 'Doors'), free = full()
    expect(await write([[e, { due: '2026-06-30', hours: 4 }]], hands)).toBeNull(); free()
    expect(loadWork()![0].due).toBeUndefined(); expect((await extras()).work.size).toBe(0)
  })
  it('what was written before in another place goes back', async () => {
    await changeIssues(() => ({ issues: [issue('Door')] })); saveWork([task('Doors', { projectId: 'p' })]); const l = read({ work: loadWork()!, issues: [...(await storedIssues())!] }).filter((x) => x.title.startsWith('Door')), free = full()
    expect(await write(l.map((e) => [e, { due: '2026-06-30' }] as const), hands)).toBeNull(); free(); expect((await storedIssues())![0].due ?? null).toBeNull()
  })
})

beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear() })

describe('one list of what three stores have', () => {
  it('has a row for each, with its kind, its person and its column', () => {
    const l = read({ issues: [issue('Door', { assignee: ' marta ', status: 'in_progress' })], work: [task('Draw', { assignees: ['Iván'] }), task('Which wall?', { ask: true }, at(4)), task('Look at it', { kind: 'review', reviewers: [{ who: 'Iván', state: 'pending' }] }, at(5))] })
    expect(l.filter((e) => !e.key.startsWith('d-')).map((e) => [e.kind, e.title, e.who, e.col])).toEqual([['problem', 'Door', [ME], 'doing'], ['task', 'Draw', ['Iván'], 'todo'], ['question', 'Which wall?', [], 'todo'], ['delivery', 'Look at it', ['Iván'], 'review']])
    // Nobody has written anything about these versions: they are not work of anybody.
    expect(filterEntries(l, { ...NO_FILTER, state: 'all' }, T).some((e) => e.key.startsWith('d-'))).toBe(false)
    expect(filterEntries(l, { ...NO_FILTER, state: 'all', kind: 'delivery' }, T)).toHaveLength(3)
  })
  it('invents nothing: with nothing, there is nothing', () => { expect(read({ projects: [] })).toEqual([]) })
  it('one person is one, however the name is written', () => {
    const l = read({ issues: [issue('a', { assignee: 'Iván Soler' }), issue('b', { assignee: 'iván  soler' })] })
    expect(l[1].who).toEqual(l[0].who)
    expect(filterEntries(l, { ...NO_FILTER, who: 'IVÁN SOLER' }, T)).toHaveLength(2)
  })
  it('two tasks of the same instant are not one', () => { const a = createWork([], { title: 'a', author: ME }, at(1))[0], b = createWork(a, { title: 'b', author: ME }, at(1))[0]; expect(new Set(workKeys(b).values()).size).toBe(2) })
  it('a problem that its person calls done waits for a look', () => {
    const said = [{ id: 's', at: at(5), by: 'Iván', what: 'done', deliveryId: 'd1', label: 'v1' }] as unknown as Issue['said']
    expect(read({ issues: [issue('a', { assignee: 'Iván', said })] })[0].col).toBe('review')
    // Somebody opened it again after that.
    expect(read({ issues: [patchIssue(issue('a', { assignee: 'Iván', said }), { status: 'in_progress' }, 'Marta', at(6))] })[0].col).toBe('doing')
  })
})

describe('the filter', () => {
  const l = read({ issues: [issue('Puerta sin fuego', { assignee: 'Marta', due: '2026-06-01', labels: ['fuego'] }), issue('Muro', { projectId: undefined, assignee: '' })], work: [task('Medir', { projectId: 'p', due: T })] })
  const only = (o: object): string[] => filterEntries(l, { ...NO_FILTER, ...o }, T).map((e) => e.title)
  it('each part of it', () => {
    expect(only({ mine: true })).toEqual(['Puerta sin fuego']); expect(only({ kind: 'task' })).toEqual(['Medir']); expect(only({ project: 'p' })).toEqual(['Puerta sin fuego', 'Medir'])
    expect(only({ project: '-' })).toEqual(['Muro']); expect(only({ who: '-' })).toEqual(['Muro', 'Medir']); expect(only({ late: true })).toEqual(['Puerta sin fuego']); expect(only({ label: 'fuego' })).toEqual(['Puerta sin fuego'])
    expect(only({ find: 'pUÉrta norte' })).toEqual(['Puerta sin fuego']); expect(only({ state: 'done' })).toEqual([])
  })
  it('goes in the address and comes back the same', () => { const f = { ...NO_FILTER, mine: true, who: 'Iván', kind: 'problem' as const, late: true, state: 'all' as const }; expect(fromQuery(new URLSearchParams(toQuery(f)))).toEqual(f); expect(toQuery(NO_FILTER)).toEqual({}) })
  it('says first what is late, then today, and last what has no day', () => { expect(byWhen(l, T).map((g) => [g.when, g.list.length])).toEqual([['late', 1], ['today', 1], ['never', 1], ['done', 2]]) })
})

describe('writing goes to the owner', () => {
  const start = async (): Promise<void> => { await changeIssues(() => ({ issues: [issue('Door', { assignee: 'Iván' })] })); saveWork([task('Draw', { projectId: 'p' })]) }
  const now = async (): Promise<Entry[]> => read({ issues: (await storedIssues())!, work: loadWork()!, extras: await extras() })
  it('a change in both at once, and one undo for all', async () => {
    await start()
    const l = (await now()).filter((e) => e.n)
    const undo = await write(l.map((e) => [e, { col: 'doing' as const, who: [ME], due: '2026-07-01', start: '2026-06-20', hours: 8 }] as const), hands)
    expect((await now()).filter((e) => e.n).map((e) => [e.col, e.who, e.due, e.start, e.hours])).toEqual([['doing', [ME], '2026-07-01', '2026-06-20', 8], ['doing', [ME], '2026-07-01', '2026-06-20', 8]])
    // By name in the issue, that other people read; in the tasks, as always.
    expect((await storedIssues())![0].assignee).toBe('Marta'); expect(loadWork()![0].assignees).toEqual([ME])
    expect(await undo!()).toBe(true)
    expect((await now()).filter((e) => e.n).map((e) => [e.col, e.who, e.due, e.start, e.hours])).toEqual([['todo', ['Iván'], '', '', 0], ['todo', [], '', '', 0]])
  })
  it('undoing takes back what was changed then, and leaves what somebody changed since', async () => {
    await start()
    const l = (await now()).filter((e) => e.n), undo = await write(l.map((e) => [e, { due: '2026-07-01', who: ['Sara'] }] as const), hands)
    // Later, from another page: the day again, and the title, that was not touched before.
    await write((await now()).filter((e) => e.n).map((e) => [e, { due: '2026-08-15', title: `${e.title}!` }] as const), hands)
    expect(await undo!()).toBe(true)
    expect((await now()).filter((e) => e.n).map((e) => [e.title, e.who, e.due])).toEqual([['Door!', ['Iván'], '2026-08-15'], ['Draw!', [], '2026-08-15']])
  })
  it('asking for a look at a problem and taking it back, without another status for the rest of the app', async () => {
    await start()
    const first = async (): Promise<Entry> => (await now())[0]
    await write([[await first(), { col: 'review' }]], hands)
    expect((await first()).col).toBe('review'); expect((await storedIssues())![0].status).toBe('in_progress')
    await write([[await first(), { col: 'doing' }]], hands)
    expect((await first()).col).toBe('doing')
  })
  it('what its person called done can be sent back, and that stays', async () => {
    await start()
    const first = async (): Promise<Entry> => (await now())[0], said = [{ id: 's', at: '2026-06-10T08:00:00.000Z', by: 'Iván', what: 'done', deliveryId: 'd1', label: 'v1' }] as unknown as Issue['said']
    await changeIssues((l) => ({ issues: l.map((i) => ({ ...i, assignee: 'Iván', said })) }))
    expect((await first()).col).toBe('review')
    await write([[await first(), { col: 'todo' }]], hands)
    expect((await first()).col).toBe('todo')
  })
  it('its days go with it to another project', async () => {
    await start()
    const e = (await now()).find((x) => x.kind === 'task')!
    await write([[e, { start: '2026-06-20', due: '2026-06-25' }]], hands)
    await write([[(await now()).find((x) => x.kind === 'task')!, { projectId: 'q' }]], hands)
    expect(extrasOf((await placesOf('q')).rows).work.get(e.key)).toMatchObject({ start: '2026-06-20' })
  })
})

describe('two people at the same time', () => {
  it('what each wrote stays, in the rows and in the tasks', async () => {
    await sayWork('p', 'Marta', 'i-1', { hours: 4 })
    const both = (await rowsOut('p')) as Row[]
    await sayWork('p', 'Marta', 'i-1', { start: '2026-06-11' })
    const marta = (await rowsOut('p')) as Row[]
    await dropRows('p'); await rowsIn('p', both); await sayWork('p', 'Iván', 'i-1', { after: ['i-2'] }); await rowsIn('p', marta)
    expect((await extras()).work.get('i-1')).toMatchObject({ hours: 4, start: '2026-06-11', after: ['i-2'] })
    const a = task('Draw', { ask: true, job: { do: 'fix', of: 'ids' } }), there = setState([a], a.n, 'doing', 'Iván', at(6))
    expect(mergeWork([a], there)[0]).toMatchObject({ ask: true, job: { do: 'fix', of: 'ids' }, state: 'doing' })
  })
  it('two answers to one delivery are both kept, and a later sending asks again', async () => {
    const h = async (): Promise<ReturnType<Extras['handover']['get']>> => (await extras()).handover.get('d2')
    const wait = (): Promise<void> => new Promise((r) => setTimeout(r, 3))
    await sayHandover('p', 'Marta', 'd2', { by: 'Marta', what: 'New stairs', type: 'fixes', who: ['Iván', 'Pau'], state: 'draft' }); expect((await h())!.state).toBe('draft'); await wait()
    await sayHandover('p', 'Marta', 'd2', { state: 'ready' }); expect((await h())!.state).toBe('ready'); await wait()
    const base = (await rowsOut('p')) as Row[]
    await sayHandover('p', 'Iván', 'd2', { answer: { who: 'Iván', ok: true, why: '' } })
    const ivan = (await rowsOut('p')) as Row[]
    await dropRows('p'); await rowsIn('p', base)
    await sayHandover('p', 'Pau', 'd2', { answer: { who: 'pau', ok: false, why: 'The landing is short' } }); await rowsIn('p', ivan); await wait()
    expect(await h()).toMatchObject({ state: 'returned', answers: expect.arrayContaining([expect.objectContaining({ who: 'Iván', ok: true }), expect.objectContaining({ why: 'The landing is short' })]) })
    await sayHandover('p', 'Marta', 'd2', { state: 'ready' }); expect((await h())!.state).toBe('ready'); await wait()
    await sayHandover('p', 'Pau', 'd2', { answer: { who: 'Pau', ok: true, why: '' } }); expect((await h())!.state).toBe('ready')
    const last = await sayHandover('p', 'Iván', 'd2', { answer: { who: 'Iván', ok: true, why: '' } }); expect((await h())!.state).toBe('accepted')
    // Pressed by mistake.
    await untellRows('p', last!); expect((await h())!.state).toBe('ready')
  })
  it('one that was sent back is finished when a later one of its discipline is accepted, and what was said of it stays', async () => {
    await sayHandover('p', 'Marta', 'd1', { by: 'Marta', what: 'First', type: 'progress', who: ['Iván'], state: 'ready' }); await sayHandover('p', 'Iván', 'd1', { answer: { who: 'Iván', ok: false, why: 'A wall is missing' } })
    const of = async (id: string): Promise<Entry> => read({ extras: await extras() }).find((e) => e.key === `d-${id}`)!
    expect((await of('d1')).col).toBe('doing')
    await sayHandover('p', 'Marta', 'd2', { by: 'Marta', what: 'With the wall', type: 'fixes', who: ['Iván'], state: 'ready' }); expect((await of('d1')).col).toBe('doing')
    const yes = await sayHandover('p', 'Iván', 'd2', { answer: { who: 'Iván', ok: true, why: '' } })
    expect(await of('d1')).toMatchObject({ col: 'done', who: [], of: { by: { id: 'd2' }, handover: { state: 'returned' } } })
    await untellRows('p', yes!); expect((await of('d1')).col).toBe('doing')
  })
})

describe('the board', () => {
  it('a card stays where it was dropped, also between two that nobody moved', () => {
    const work = [task('a', {}, '2026-06-01T10:00:00.000Z'), { ...task('b', {}, '2026-06-01T10:00:01.000Z'), n: 2 }, { ...task('c', {}, '2026-06-01T10:00:02.000Z'), n: 3 }], x = noExtras()
    const col = (): Entry[] => columns(read({ work, projects: [], extras: x })).todo
    expect(col().map((e) => e.title)).toEqual(['c', 'b', 'a'])
    const [c, b, a] = col(); x.work.set(a.key, { rank: rankAt([c, b], 1) })
    expect(col().map((e) => e.title)).toEqual(['c', 'a', 'b'])
    x.work.set(b.key, { rank: rankAt([c, col()[1]], 0) }); expect(col().map((e) => e.title)).toEqual(['b', 'c', 'a'])
  })
})

describe('the days', () => {
  const e = (key: string, start: string, due: string, after: string[] = [], col: Entry['col'] = 'todo'): Entry => ({ ...read({ work: [task(key)], projects: [] })[0], key, title: key, start, due, after, col })
  const l = [e('structure', '2026-06-01', '2026-06-05'), e('ducts', '2026-06-06', '2026-06-08', ['structure']), e('ceiling', '2026-06-10', '2026-06-11', ['ducts']), e('garden', '2026-06-06', '2026-06-07')]
  it('one with a single day is that day, and a first day after the last is not one', () => { expect(barOf({ start: '', due: T })).toEqual({ from: T, to: T }); expect(barOf({ start: '2026-07-01', due: T })).toEqual({ from: T, to: T }); expect(barOf({ start: '', due: '' })).toBeNull() })
  it('what waits goes behind, as long as it was, and the rest stays', () => {
    expect([...pushed(l, 'structure', { from: '2026-06-01', to: '2026-06-09' })]).toEqual([['ducts', { from: '2026-06-10', to: '2026-06-12' }], ['ceiling', { from: '2026-06-15', to: '2026-06-16' }]])
    expect(pushed(l, 'garden', { from: '2026-06-20', to: '2026-06-21' }).size).toBe(0)
    // There was room between them.
    expect([...pushed(l, 'structure', { from: '2026-06-01', to: '2026-06-06' }).keys()]).toEqual(['ducts'])
  })
  it('says what is late if this one is', () => { expect(lateIf(l, 'structure', 4).map((x) => [x.entry.title, x.was, x.now])).toEqual([['ducts', '2026-06-08', '2026-06-12'], ['ceiling', '2026-06-11', '2026-06-16']]) })
  it('two never wait for each other, and a circle that came from outside ends', () => {
    expect(mayWait(l, 'structure', 'ceiling')).toBe(false); expect(mayWait(l, 'ceiling', 'garden')).toBe(true)
    const circle = [e('a', '2026-06-01', '2026-06-02', ['b']), e('b', '2026-06-03', '2026-06-04', ['a'])]
    expect(followers(circle, 'a').map((x) => x.key)).toEqual(['b']); expect(pushed(circle, 'a', { from: '2026-06-05', to: '2026-06-09' }).size).toBe(1)
  })
})

describe('who has done this before', () => {
  it('needs three, and does not put anybody first', () => {
    const done = (n: number, who: string): Issue[] => Array.from({ length: n }, (_, k) => issue(`x${k}`, { guid: `${who}${k}`, status: 'resolved', assignee: who, labels: ['fire'] }))
    expect(whoKnows(read({ issues: [...done(9, 'Pau'), ...done(3, 'Ana'), ...done(2, 'Luis')] }), { labels: ['fire'] }).map((x) => [x.who, x.n])).toEqual([['Ana', 3], ['Pau', 9]])
    expect(whoKnows([], {})).toEqual([])
  })
})

it('two thousand things are read, filtered and put in columns without being noticed', () => {
  const issues = Array.from({ length: 1200 }, (_, k) => issue(`Problem ${k}`, { guid: `g${k}`, n: k + 1, assignee: `Person ${k % 14}`, due: k % 3 ? addDays(T, (k % 60) - 20) : null })), work = Array.from({ length: 800 }, (_, k) => ({ ...task(`Task ${k}`, { due: addDays(T, k % 40) }, new Date(Date.UTC(2026, 4, 1) + k * 1000).toISOString()), n: k + 1 }))
  const t0 = performance.now(), l = read({ issues, work }), t1 = performance.now(), f = filterEntries(l, { ...NO_FILTER, find: 'problem 11' }, T), t2 = performance.now(); columns(l); byWhen(l, T); const t3 = performance.now()
  console.info(`2,000: read ${(t1 - t0).toFixed(1)} ms, filter ${(t2 - t1).toFixed(1)} ms, order ${(t3 - t2).toFixed(1)} ms`)
  expect(l).toHaveLength(2002); expect(f.length).toBeGreaterThan(50); expect(t3 - t0).toBeLessThan(1500); expect(l.filter((e) => isLate(e, T)).length).toBeGreaterThan(100)
})
it('one that is put before the end of what it waits for is found, and not when that is finished', () => {
  const x = (key: string, o: Partial<Entry>): Entry => ({ key, kind: 'task', col: 'todo', due: '', start: '', after: [], ...o }) as Entry, by = (...l: Entry[]): Map<string, Entry> => new Map(l.map((e) => [e.key, e]))
  const wall = x('wall', { start: '2027-01-11', due: '2027-01-20' }), paint = x('paint', { due: '2027-01-01', after: ['wall'] })
  expect(tooSoon(by(wall, paint), paint)?.key).toBe('wall'); expect(tooSoon(by(wall), { ...paint, due: '2027-01-20' })?.key).toBe('wall'); expect(tooSoon(by(wall), { ...paint, due: '2027-01-21' })).toBeNull()
  expect(tooSoon(by({ ...wall, col: 'done' }), paint)).toBeNull(); expect(tooSoon(by(wall), { ...paint, col: 'done' })).toBeNull(); expect(tooSoon(by(wall), { ...paint, due: '' })).toBeNull()
})

it('what goes behind jumps over the weekend with its days of work, unless it was put on a weekend', () => {
  // 2 January 2027 is a Saturday.
  expect(laterBar({ from: '2026-12-30', to: '2026-12-31' }, '2027-01-01')).toEqual({ from: '2027-01-01', to: '2027-01-04' })
  expect(laterBar({ from: '2026-12-29', to: '2026-12-29' }, '2027-01-02')).toEqual({ from: '2027-01-04', to: '2027-01-04' })
  expect(laterBar({ from: '2026-12-31', to: '2027-01-05' }, '2027-01-04')).toEqual({ from: '2027-01-04', to: '2027-01-07' })
  expect(laterBar({ from: '2027-01-02', to: '2027-01-03' }, '2027-01-08')).toEqual({ from: '2027-01-08', to: '2027-01-09' })
})
