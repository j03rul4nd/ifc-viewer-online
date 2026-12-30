// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, fullStores, installBrowser } from '../round/test-kit'
import { dropRows, placesOf, rowsIn, rowsOut, type Row } from '../../evidence/rows'
import { memoryCdeStore } from '../cde/store'
import { makeFullBackup, restoreFullBackup } from '../projects/full-backup'
import { savePerson } from '../projects/gate'
import { addDelivery, createProject } from '../projects/model'
import { changeProjects, loadProjects } from '../projects/store'
import { extrasOf, sayWork } from '../work/extra'
import { createWork, setState, type WorkItem } from '../work/model'
import { entriesOf, ME, type Entry } from '../work/work-all'
import { book, bookingsOf, dayTotal, firmsOf, hoursRow, sayFirm, weekOf, type Booking, type Put } from './book'
import { hoursCsv } from './csv'
import { hoursIn, keepWork } from './orphans'
import { between, isDay, readHours, spanOf, weekDays } from './period'
import { partsOf } from './count'
import { booked, choicesFor, ignored, likeIt, stillAsks } from './took'
import { linesOf, sameAsLast, type WeekOf } from './week'

const TODAY = '2026-06-12' // a Friday
const projects = ['p', 'q'], ctx = { projects, today: TODAY }
const now = async (...ids: string[]): Promise<Booking[]> => bookingsOf((await Promise.all((ids.length ? ids : ['-', ...projects]).map(async (p) => (await placesOf(p)).rows))).flat())
const put = (day: number, hours: number, o: Partial<Put> = {}): Put => ({ day: `2026-06-${String(day).padStart(2, '0')}`, project: 'p', thing: '', hours, ...o })
const short = (l: Booking[]): string[] => l.map((b) => `${b.who} ${b.day.slice(8)} ${b.home} ${b.thing || '-'} ${b.hours}`).sort()
const wait = (): Promise<void> => new Promise((r) => setTimeout(r, 3))
const yes = async (who: string, ...p: Put[]): Promise<() => Promise<boolean>> => { const r = await book(who, 'Marta', p, ctx); if (!r.ok) throw new Error(r.why); await wait(); return r.undo! }

beforeEach(async () => { await installBrowser({ validator: async () => undefined, ids: async () => undefined }); clearDbs(); localStorage.clear() })

describe('booking', () => {
  it('is kept, changed, taken off and undone, and one undo is for all that was written at once', async () => {
    const undo = await yes('Ana', put(8, 4), put(9, 2, { project: 'q' })); expect(short(await now())).toEqual(['Ana 08 p - 4', 'Ana 09 q - 2'])
    const second = await yes('Ana', put(8, 6)); expect(short(await now('p'))).toEqual(['Ana 08 p - 6'])
    await second(); expect(short(await now('p'))).toEqual(['Ana 08 p - 4'])
    const gone = await yes('Ana', put(8, 0)); expect(await now('p')).toEqual([]); await gone(); expect(short(await now('p'))).toEqual(['Ana 08 p - 4'])
    await undo(); expect(await now()).toEqual([])
  })
  it('the same again writes nothing', async () => { await yes('Ana', put(8, 4)); const was = JSON.stringify(await rowsOut('p')); expect(await book('ana ', 'Marta', [put(8, 4)], ctx)).toEqual({ ok: true, undo: null }); expect(JSON.stringify(await rowsOut('p'))).toBe(was) })
  it('a day has 24 hours for all the projects together: it is said, nothing is cut, and nothing is half written', async () => {
    await yes('Ana', put(8, 20)); const was = short(await now())
    expect(await book('Ana', 'Marta', [put(9, 1), put(8, 4.25, { project: 'q' })], ctx)).toEqual({ ok: false, why: 'day', day: '2026-06-08', total: 24.25 }); expect(short(await now())).toEqual(was)
    await yes('Ana', put(8, 4, { project: 'q' })); await yes('Ana López', put(8, 8)); expect([dayTotal(await now(), 'ANA', '2026-06-08'), dayTotal(await now(), 'Ana López', '2026-06-08')]).toEqual([24, 8])
  })
  it('two computers joined can give more than a day: it can be seen, and hours can be taken off', async () => {
    await yes('Ana', put(8, 20)); const here = await rowsOut('p'); await dropRows('p'); await yes('Ana', put(8, 20, { project: 'q' })); await rowsIn('p', here!)
    expect(dayTotal(await now(), 'Ana', '2026-06-08')).toBe(40); await yes('Ana', put(8, 18)); expect(dayTotal(await now(), 'Ana', '2026-06-08')).toBe(38)
    expect(await book('Ana', 'Marta', [put(8, 19)], ctx)).toMatchObject({ ok: false, why: 'day' })
  })
  it('two cells written at the same instant do not pass the 24 together, and the same one twice is written once', async () => {
    expect((await Promise.all([book('Ana', 'Marta', [put(8, 13)], ctx), book('Ana', 'Marta', [put(8, 13, { project: 'q' })], ctx)])).map((r) => r.ok)).toEqual([true, false])
    const twice = await Promise.all([book('Ana', 'Marta', [put(9, 2)], ctx), book('Ana', 'Marta', [put(9, 2)], ctx)]); expect(twice[1]).toEqual({ ok: true, undo: null })
  })
  it('only in quarters, only days that have come, and only of somebody', async () => {
    expect(await book('Ana', 'Marta', [put(8, 1.3)], ctx)).toEqual({ ok: false, why: 'step' }); expect(await book('Ana', 'Marta', [put(8, -1)], ctx)).toEqual({ ok: false, why: 'step' })
    expect(await book('Ana', 'Marta', [put(13, 1)], ctx)).toEqual({ ok: false, why: 'future' }); expect(await book(' ', 'Marta', [put(8, 1)], ctx)).toEqual({ ok: false, why: 'name' }); expect(await now()).toEqual([])
  })
  it('the same cell written in two computers is one booking, and what each one wrote apart stays', async () => {
    await yes('Ana', put(8, 4)); const one = await rowsOut('p'); await dropRows('p')
    await yes('ana', put(8, 5), put(9, 3)); await rowsIn('p', one!); expect(short(await now())).toEqual(['Ana 08 p - 5', 'Ana 09 p - 3'].map((s) => s.replace('Ana', s.includes('09') ? 'ana' : 'Ana')))
  })
  it('the hours of a thing that changed project are changed where they are, and not booked twice', async () => {
    await yes('Ana', put(8, 4, { thing: 't-1', title: 'Slab' })); await yes('Ana', put(8, 6, { thing: 't-1', project: 'q' })); expect(short(await now())).toEqual(['Ana 08 p t-1 6']); expect((await now())[0].title).toBe('Slab')
  })
  it('a note goes with it, alone or with the hours', async () => { await yes('Ana', put(8, 4, { note: ' With Luis ' })); await yes('Ana', { ...put(8, 0, { note: 'Alone' }), hours: undefined }); expect((await now())[0]).toMatchObject({ hours: 4, note: 'Alone', by: 'Marta' }) })
  it('says it when it could not be kept, and leaves nothing of it', async () => { fullStores.add('rows'); expect(await book('Ana', 'Marta', [put(8, 4)], ctx)).toEqual({ ok: false, why: 'full' }); fullStores.clear(); expect(await now()).toEqual([]) })
  it('a year of twenty people is a row for each week, and is read without being noticed', async () => {
    const said = Array.from({ length: 5 }, (_, d) => ({ id: `l${d}`, at: '2026-01-01T10:00:00.000Z', by: 'Ana', from: 'person' as const, set: { who: '', cells: {} as Record<string, object> } })), rows: Row[] = []
    for (let p = 0; p < 20; p++) for (let w = 0; w < 50; w++) { const day = weekDays(new Date(Date.UTC(2026, 0, 5 + w * 7)).toISOString().slice(0, 10)); rows.push({ v: 1, id: hoursRow(`P${p}`, day[0]), projectId: 'p', kind: 'hours', said: said.map((l, d) => ({ ...l, set: { who: `P${p}`, cells: { [`${day[d]}|`]: { h: 8 } } } })) } as Row) }
    const t = performance.now(), l = bookingsOf(rows); expect(l).toHaveLength(5000); expect(performance.now() - t).toBeLessThan(500)
  })
})

describe('a project that is deleted', () => {
  const kept = async (): Promise<string[]> => short(await now('-')), drop = async (): Promise<void> => { expect(await hoursIn('p')).toBeGreaterThan(0); expect(await keepWork('p', 'School', 'Marta')).toBe(true); await dropRows('p') }
  it('leaves the hours of the people as they were, with its name in the ones without a task, and its tasks go on coming back', async () => {
    await yes('Ana', put(8, 4), put(9, 2, { thing: 't-1', title: 'Doors' })); await yes('Ana', put(8, 5)); await sayWork('p', 'Marta', 't-1', { every: 'week', hours: 6 }); await yes('Ana', put(8, 1, { project: 'q' })); await drop()
    expect(await kept()).toEqual(['Ana 08 - p:p 5', 'Ana 09 - t-1 2']); expect((await now('-')).map((b) => b.title).sort()).toEqual(['Doors', 'School']); expect(short(await now('q'))).toEqual(['Ana 08 q - 1']); expect(extrasOf((await placesOf('-')).rows).work.get('t-1')).toMatchObject({ every: 'week', hours: 6 })
    // They are of the person: they can still be corrected.
    await yes('Ana', { ...put(8, 3), project: '-', thing: 'p:p' }); expect(await kept()).toEqual(['Ana 08 - p:p 3', 'Ana 09 - t-1 2'])
  })
  it('the same thing worked in both places counts both times', async () => {
    const r = (await rowsOut('p'))!; expect(r).toEqual([]); await yes('Ana', { ...put(9, 2), project: '-', thing: 't-1' }); const one = (await rowsOut('-'))!; await dropRows('-'); await yes('Ana', put(9, 3, { thing: 't-1' })); await rowsIn('-', one); expect(short(await now())).toEqual(['Ana 09 - t-1 2', 'Ana 09 p t-1 3']); await drop(); expect(await kept()).toEqual(['Ana 09 - t-1 5'])
  })
  it('when a copy brings it back nothing is counted twice, and what was corrected meanwhile stays', async () => {
    await yes('Ana', put(8, 4), put(9, 2, { thing: 't-1' })); const copy = (await rowsOut('p'))!; await drop(); await yes('Ana', { ...put(9, 6), project: '-', thing: 't-1' }); await rowsIn('p', copy)
    expect((await now()).map((b) => b.hours).sort()).toEqual([4, 6]); await yes('Ana', put(9, 7, { thing: 't-1' })); expect((await now()).map((b) => b.hours).sort()).toEqual([4, 7])
  })
  it('when it cannot be written nothing is dropped', async () => { await yes('Ana', put(8, 4)); fullStores.add('rows'); expect(await keepWork('p', 'School', 'Marta')).toBe(false); fullStores.clear(); expect(short(await now())).toEqual(['Ana 08 p - 4']) })
})

describe('the company of a person', () => {
  it('goes with their hours to each project, is changed, undone, and taken off', async () => {
    const firms = async (...ids: string[]) => [...firmsOf((await Promise.all(ids.map(async (p) => (await placesOf(p)).rows))).flat()).values()].map((f) => f.firm)
    const undo = await sayFirm('Luis', ' Montajes Sur ', 'Marta', []); await wait(); expect(await firms('-')).toEqual(['Montajes Sur'])
    await yes('Luis', put(8, 4)); expect(await firms('p')).toEqual(['Montajes Sur'])
    const other = await sayFirm('luis', 'Otra', 'Marta', ['p']); expect(await firms('-', 'p')).toEqual(['Otra']); await other!(); expect(await firms('-', 'p')).toEqual(['Montajes Sur'])
    await wait(); await sayFirm('Luis', '', 'Marta', ['p']); expect(await firms('-', 'p')).toEqual([]); await undo!(); expect(await firms('-')).toEqual([])
  })
})

describe('it travels, and nobody loses it', () => {
  const start = (): string[] => { savePerson('Marta'); changeProjects((l) => createProject(l, { name: 'Hospital', client: '', discipline: '', check: { kind: 'health' } } as never)[0]); const id = loadProjects()[0].id; changeProjects((l) => addDelivery(l, id, { fileName: 'a.ifc', size: 1, sha256: 'abc', score: 90, errors: 0, warnings: 0, byRule: {}, issues: [] } as never, null)[0]); return [id] }
  it('a full copy brings the hours, the notes and the company to an empty browser, and twice changes nothing', async () => {
    const [id] = start(); await yes('Ana', put(8, 4, { project: id, note: 'x' }), put(9, 2, { project: '-' })); await sayFirm('Ana', 'Montajes Sur', 'Marta', [id])
    const was = await now(id, '-'), b = (await makeFullBackup(memoryCdeStore()))!; clearDbs(); localStorage.clear(); changeProjects(() => []); expect(await now(id, '-')).toEqual([])
    expect(await restoreFullBackup(b.blob, memoryCdeStore())).toMatchObject({ ok: true }); expect(await now(id, '-')).toEqual(was); expect(was).toHaveLength(2); expect([...firmsOf((await placesOf(id)).rows).values()]).toEqual([{ who: 'Ana', firm: 'Montajes Sur' }])
    const rows = JSON.stringify(await rowsOut(id)); await restoreFullBackup(b.blob, memoryCdeStore()); expect(JSON.stringify(await rowsOut(id))).toBe(rows)
  })
  it('code that does not know a kind of row keeps it: read, joined, copied and brought back as it was', async () => {
    const [id] = start(), odd = { v: 1, id: 'z:1', projectId: id, kind: 'of-the-year-2030', said: [{ id: 'l', at: '2026-06-01T10:00:00.000Z', by: 'Ana', from: 'person', set: { who: 'Ana', deep: { a: [1] } } }] }
    await rowsIn(id, [odd]); await yes('Ana', put(8, 4, { project: id })); await rowsIn(id, [odd])
    const b = (await makeFullBackup(memoryCdeStore()))!; clearDbs(); localStorage.clear(); changeProjects(() => []); await restoreFullBackup(b.blob, memoryCdeStore())
    expect((await rowsOut(id))!.find((r) => (r as Row).id === 'z:1')).toEqual(odd)
    // And the list of work, that knows nothing of the hours, reads the same with them there.
    await sayWork(id, 'Marta', 'i-1', { hours: 4 }); const x = extrasOf((await placesOf(id)).rows); expect([x.work.size, x.room.size, x.goal.size, x.handover.size]).toEqual([1, 0, 0, 0])
  })
  it('what is damaged is not counted, and does not stop the rest', () => {
    const line = (set: unknown) => ({ id: 'l', at: '2026-06-01T10:00:00.000Z', by: 'Ana', from: 'person', set }), row = (...said: unknown[]) => ({ v: 1, id: 'b:x', projectId: 'p', kind: 'hours', said }) as unknown as Row
    expect(short(bookingsOf([row(line({ who: 'Ana', cells: { '2026-06-08|': { h: 3 }, bad: { h: 2 }, '2026-06-09|': { h: 'x' }, '2026-06-10|': null, '2026-06-11|': { h: -4 } } }), line({ who: 4, cells: {} }), line({ cells: null })), { v: 1, id: 'f:x', projectId: 'p', kind: 'firm', said: [] }]))).toEqual(['Ana 08 p - 3'])
  })
})

describe('days and hours as they are written', () => {
  it('the week begins on Monday, also over the change of the clock and the new year', () => {
    expect([weekOf('2026-06-08'), weekOf('2026-06-14'), weekOf('2026-03-29'), weekOf('2026-10-25'), weekOf('2027-01-01'), weekOf('1969-12-30')]).toEqual(['2026-06-08', '2026-06-08', '2026-03-23', '2026-10-19', '2026-12-28', '1969-12-29'])
    expect(weekDays('2026-10-28')).toEqual(['2026-10-26', '2026-10-27', '2026-10-28', '2026-10-29', '2026-10-30', '2026-10-31', '2026-11-01'])
  })
  it('each span', () => {
    expect([spanOf('week', TODAY), spanOf('last-week', TODAY), spanOf('month', TODAY), spanOf('last-month', '2026-03-31'), spanOf('month', '2028-02-10'), spanOf('last-month', '2027-01-05')]).toEqual([{ from: '2026-06-08', to: '2026-06-14' }, { from: '2026-06-01', to: '2026-06-07' }, { from: '2026-06-01', to: '2026-06-30' }, { from: '2026-02-01', to: '2026-02-28' }, { from: '2028-02-01', to: '2028-02-29' }, { from: '2026-12-01', to: '2026-12-31' }])
    expect(between('2026-06-09', '2026-06-01')).toEqual({ from: '2026-06-01', to: '2026-06-09' }); expect(['2026-02-30', '2026-6-1', '', null].map(isDay)).toEqual([false, false, false, false])
  })
  it('reads what people write, and says what it cannot', () => {
    const ok = ['1,5', '1.5', '1:30', '1h30', '1 h 30 min', '1.5 h', '１．５'].map(readHours); for (const r of ok) expect(r).toEqual({ ok: true, hours: 1.5 })
    expect([readHours(''), readHours('0'), readHours(',25'), readHours('24')]).toEqual([0, 0, 0.25, 24].map((hours) => ({ ok: true, hours })))
    expect(['1.3', '1:20', '25', 'x', '-2', '1:75', '1.200,5'].map((s) => { const r = readHours(s); return r.ok ? r.hours : r.why })).toEqual(['step', 'step', 'day', 'form', 'form', 'form', 'form'])
  })
})

describe('the week of a person', () => {
  const at = (n: number): string => `2026-06-0${n}T10:00:00.00${n}Z`
  const work = (): WorkItem[] => { let l: WorkItem[] = []; const add = (title: string, k: number, o: object = {}): void => { [l] = createWork(l, { title, author: ME, projectId: 'p', assignees: [ME], ...o }, at(k)) }; add('Slab', 1); add('Wall', 2); add('Roof', 3); add('Of Iván', 4, { assignees: ['Iván'] }); l = setState(l, 1, 'done', ME, '2026-06-05T10:00:00.000Z'); return setState(l, 2, 'doing', ME, at(6)) }
  const entries = (w = work()): Map<string, Entry> => new Map(entriesOf({ work: w, issues: [], projects: [], extras: extrasOf([]), me: 'Marta' }).map((e) => [e.key, e]))
  const of = (l: Booking[], o: Partial<WeekOf> = {}): WeekOf => ({ who: 'Marta', mine: true, bookings: l, entries: entries(), projects: [{ id: 'p', name: 'Norte' }, { id: 'q', name: 'Este' }], day: TODAY, today: TODAY, ...o })
  it('has what is on their hands and what they booked, and not everything', async () => {
    await yes('Marta', put(1, 3, { thing: `t-${at(1)}` }), put(2, 5, { project: 'q' }), put(8, 2, { thing: `t-${at(3)}` }))
    // Slab was finished last week: it is not offered. Of Iván is of another.
    expect(linesOf(of(await now())).map((l) => [l.project, l.title, l.hours])).toEqual([['q', '', {}], ['p', 'Roof', { '2026-06-08': 2 }], ['p', 'Wall', {}]])
    expect(linesOf(of(await now()), [{ project: 'q', thing: '' }, { project: 'p', thing: `t-${at(1)}` }]).map((l) => l.title)).toEqual(['', 'Roof', 'Slab', 'Wall'])
  })
  it('with nothing, their projects', () => { expect(linesOf(of([], { who: 'Zoe', mine: false })).map((l) => l.id)).toEqual(['p:q', 'p:p']); expect(linesOf(of([], { who: 'Iván', mine: false })).map((l) => l.id)).toEqual(['p:p', `t:t-${at(4)}`]) })
  it('this week has a line for what they have to do, the nearest day first and few; a week that has passed does not', () => {
    let l: WorkItem[] = []; for (let i = 0; i < 12; i++) [l] = createWork(l, { title: `T${String(i).padStart(2, '0')}`, author: ME, projectId: 'p', assignees: [ME], ...(i > 9 ? { due: `2026-06-1${i - 8}` } : {}) }, `2026-06-01T10:00:00.0${10 + i}Z`)
    const w = of([], { entries: entries(l) }), titles = linesOf(w).map((x) => x.title); expect(titles).toContain('T10'); expect(titles).toContain('T11'); expect(titles.filter(Boolean)).toHaveLength(8)
    expect(linesOf({ ...w, day: '2026-06-01' }).filter((x) => x.thing)).toEqual([])
  })
  it('the same as last week fills the empty days that have come, and does not book again what was finished', async () => {
    await yes('Marta', put(1, 8, { project: 'q' }), put(2, 6, { thing: `t-${at(2)}` }), put(3, 4, { thing: `t-${at(1)}` }), put(4, 7, { project: 'q' }), put(6, 1, { project: 'q' }), put(9, 1, { project: 'q' })); await yes('Ana', put(1, 3))
    const s = sameAsLast(of(await now())); expect([s.puts.map((p) => [p.day, p.project, p.thing, p.hours]), s.hours, s.left]).toEqual([[['2026-06-08', 'q', '', 8], ['2026-06-11', 'q', '', 7]], 15, 1])
    await yes('Marta', ...s.puts); expect(sameAsLast(of(await now())).puts).toEqual([])
  })
})

describe('how long did it take', () => {
  const T = (n: number): string => `2026-06-01T10:00:00.${String(n).padStart(3, '0')}Z`
  const world = (n: number, labels = ['fire']): Map<string, Entry> => { let l: WorkItem[] = []; for (let k = 1; k <= n; k++) { [l] = createWork(l, { title: `x${k}`, author: ME, labels }, T(k)); if (k > 1) l = setState(l, k, 'done', ME, '2026-06-05T10:00:00.000Z') } return new Map(entriesOf({ work: l, issues: [], projects: [], extras: { ...extrasOf([]), work: new Map([[`t-${T(1)}`, { hours: 2 }]]) }, me: 'Marta' }).map((e) => [e.key, e])) }
  const took = (k: number, hours: number, who = 'Ana'): Booking => ({ who, day: '2026-06-02', thing: `t-${T(k)}`, home: 'p', hours, note: '', title: '', by: who, turns: [] })
  it('what was planned first, and what similar ones took only from three on', () => {
    const e = world(5), one = e.get(`t-${T(1)}`)!
    expect(likeIt(one, e, [took(2, 3), took(3, 5)])).toBeNull(); expect(likeIt(one, world(5, []), [took(2, 3), took(3, 5), took(4, 4)])).toBeNull()
    expect(choicesFor(one, e, [took(2, 3), took(3, 5), took(4, 4)], 'Marta')).toEqual({ had: 0, list: [{ hours: 2, why: 'planned' }, { hours: 4, why: 'like', n: 3 }] })
    // Two people in one thing are two answers, and still one thing.
    expect(likeIt(one, e, [took(2, 3), took(2, 5, 'Luis'), took(3, 4)])).toBeNull()
  })
  it('what is already booked is not asked again', () => { const e = world(5), one = e.get(`t-${T(1)}`)!; expect(choicesFor(one, e, [took(1, 2, 'marta')], 'Marta')).toEqual({ had: 2, list: [] }) })
  it('stops after three times without an answer, and asks again when they book', () => {
    ignored(); ignored(); expect(stillAsks()).toBe(true); booked(); ignored(); ignored(); expect(stillAsks()).toBe(true); ignored(); expect(stillAsks()).toBe(false); booked(); expect(stillAsks()).toBe(true)
  })
})

it('the table has one line for each piece, and no cell of it is a formula', () => {
  const b: Booking = { who: '=cmd()', day: '2026-06-08', thing: '', home: 'p', hours: 1.5, note: '+1; "x"', title: '', by: '@me', turns: [] }
  const c = (lang: string): string => hoursCsv(partsOf([b], new Map()), { head: ['Day', 'Person', 'Company', 'Project', 'Task', 'Hours', 'What', 'Note', 'By'], firm: () => '-', project: () => 'Norte', fate: () => 'Without a task', lang })
  // Where the comma is of the decimals, Excel waits for a semicolon.
  expect(c('es-ES')).toBe('\uFEFFDay;Person;Company;Project;Task;Hours;What;Note;By\r\n2026-06-08;\'=cmd();\'-;Norte;;"1,5";Without a task;"\'+1; ""x""";\'@me\r\n')
  expect(c('en')).toContain(',Norte,,1.5,Without a task,')
})
