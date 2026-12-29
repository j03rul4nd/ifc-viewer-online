// @vitest-environment node
// Another building in a project: out in one step, with all that is its own, and
// back as it was. The real engines on two buildings: a tunnel ("the house") and
// a pavilion ("the hospital"). What it must never do: lose or close something a
// person wrote, or call unchanged what was not compared.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { clearDbs, engines, fullStores, installBrowser, rowsOf, storage } from './test-kit'
import type { Delivery, Project } from '../projects/model'
import type { Issue } from '../issues/model'
import type { Round } from './types'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./separate') & typeof import('./prepare') & typeof import('./stale') & typeof import('./buildings') & typeof import('./store') & typeof import('../projects/store') & typeof import('../projects/model') & typeof import('../issues/store') & Pick<typeof import('../issues/model'), 'fromRule' | 'newIssue' | 'patchIssue'> & typeof import('../round-clash/store') & typeof import('../projects/gate') & Pick<typeof import('../projects/backup'), 'mergeProjects'> & typeof import('../cde/store')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./separate'), ...await import('./prepare'), ...await import('./stale'), ...await import('./buildings'), ...await import('./store'), ...await import('../projects/model'), ...await import('../projects/store'), ...await import('../issues/model'), ...await import('../issues/store'), ...await import('../round-clash/store'), ...await import('../projects/gate'), ...await import('../projects/backup'), ...await import('../cde/store') }
}, 60_000)
beforeEach(async () => { clearDbs(); storage.clear(); m.changeProjects(() => []); await m.changeIssues(() => ({ issues: [] })); clearDbs(); storage.clear(); engines.started = []; engines.fail = {} })

const KEY = 'ifc:workspace-projects:v1', CDE = 'ifc:workspace-cde:v1'
const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
/** Some elements without a name, so there is something to find. */
const unnamed = (t: string, from: number, to: number): string => { let n = 0; return t.replace(/(=IFC(?:WALL|SLAB|COLUMN|BEAM|PIPESEGMENT|CABLECARRIERSEGMENT|DUCTSEGMENT|MEMBER|PLATE|BUILDINGELEMENTPROXY|ROOF|FURNITURE)\('[^']{22}',[^,]*,)'(?:[^']|'')*'/g, (all, head: string) => { n++; return n > from && n <= to ? `${head}$` : all }) }
const HOUSE = [unnamed(text('F2', 'a'), 0, 3), unnamed(text('F2', 'b'), 1, 3), unnamed(text('F3', 'b'), 2, 7)], OTHER = [unnamed(text('A3', 'a'), 0, 5), unnamed(text('A3', 'b'), 2, 6)]
const house = (n: number): string => `CASA-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`, other = (n: number): string => `HOSP-IVO-ZZ-XX-M3-A-0001-P0${n}.ifc`
const CHECK = { kind: 'profile' as const, id: 'quality' }
const now = (id: string): Project => m.loadProjects().find((p) => p.id === id)!
const labels = (p: Project): string[] => p.deliveries.map((d) => `${d.label} ${d.fileName.slice(0, 4)}${d.fileName.slice(-7, -4)}`)
const round = async (d: Delivery | string): Promise<Round> => (await m.getRound(typeof d === 'string' ? d : d.id))!

async function drop(t: string, name: string, projectId?: string, stream = ''): Promise<{ projectId: string; delivery: Delivery; round: Round }> {
  const opened = await m.openFile(new File([Buffer.from(t, 'latin1')], name))
  const r = await m.prepareRound({ opened, to: projectId ? { projectId, stream } : { newProject: { name: 'Tunnel', client: 'Ana SL', discipline: 'Architecture', check: CHECK, minScore: 60 } }, by: 'me', droppedAt: Date.now() })
  if (!r.ok) throw new Error(r.why)
  return r
}
/** Two versions of the house, two of the hospital and, when asked, the house again. */
async function mixed(again = false): Promise<{ id: string; ids: string[] }> {
  const { projectId: id } = await drop(HOUSE[0], house(1))
  await drop(HOUSE[1], house(2), id); await drop(OTHER[0], other(1), id); await drop(OTHER[1], other(2), id)
  if (again) await drop(HOUSE[2], house(3), id)
  return { id, ids: now(id).deliveries.map((d) => d.id) }
}
const issueOf = async (projectId: string, d: Delivery, title: string, n: number): Promise<Issue> => {
  const found = (await m.getFindings(d.id))!, rule = found.find((f) => f.g)!.r
  return m.newIssue({ title, ...m.fromRule(now(projectId), d, rule, found) }, n, 'me', '2026-01-01T00:00:00.000Z')!
}
const moved = async (r: Awaited<ReturnType<Mods['separate']>>) => { if (!r.ok) throw new Error(r.why); return r }

describe('which versions go together', () => {
  const p = (names: string[], streams: string[] = []): Project => ({ id: 'p', name: 'Casa', client: '', discipline: '', check: CHECK, minScore: null, created: '', updated: '', deliveries: names.map((n, i) => ({ id: `d${i + 1}`, label: `v${i + 1}`, at: `2026-01-0${i + 1}`, fileName: n, sha256: n, size: 1, score: 1, total: 5, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k', ...(streams[i] ? { stream: streams[i] } : {}) })) })
  it('up to the next one that is another model again, and only in its chain', () => {
    const x = p(['a', 'b', 'h', 'h2', 's', 'c'], ['', '', '', '', 'S', ''])
    expect(m.buildingFrom(x, 'd3', () => false).map((d) => d.id)).toEqual(['d3', 'd4', 'd6'])
    expect(m.buildingFrom(x, 'd3', (d) => d.id === 'd6' || d.id === 'd3').map((d) => d.id)).toEqual(['d3', 'd4'])
    expect(m.buildingFrom(x, 'nope', () => false)).toEqual([])
  })
  it('the first building again is in its place: the one between is not', () => {
    const x = p([house(1), house(2), other(1), other(2), house(3), other(3)]), breaks = (d: Delivery): boolean => ['d3', 'd5', 'd6'].includes(d.id), from = (id: string): string[] => m.outOfPlace(x, id, breaks).map((d) => d.id)
    expect([from('d3'), from('d5'), from('d6')]).toEqual([['d3', 'd4'], ['d3', 'd4'], ['d6']])
    // Names that say nothing: only the one asked about, never one that nobody is looking at.
    expect(m.outOfPlace(p(['a.ifc', 'b.ifc', 'c.ifc']), 'd3', (d) => d.id !== 'd1').map((d) => d.id)).toEqual(['d3'])
  })
  it('one without a round is told by its name', async () => {
    const x = p([house(1), other(1), other(2), house(2), other(3)])
    expect((await m.versionsTogether(x, 'd2')).map((d) => d.id)).toEqual(['d2', 'd3'])
  })
  it('a name for the project: what the file says, its code, or its whole name', () => {
    const list = [{ name: 'Duplex Apartment' }] as Project[]
    expect(m.nameFor({ fileName: other(1), projectName: 'Hospital Project' }, list)).toBe('Hospital Project')
    expect(m.nameFor({ fileName: other(1), projectName: 'duplex  apartment' }, list)).toBe('HOSP')
    expect(m.nameFor({ fileName: other(1), projectName: '' }, [...list, { name: 'hosp' } as Project])).toBe('HOSP-IVO-ZZ-XX-M3-A-0001-P01')
    expect(m.nameFor({ fileName: 'test.ifc', projectName: '' }, list)).toBeTruthy()
  })
  it('labels: only the numbers the app gave change, and a hole of before stays', () => {
    const x = p(['a', 'b', 'h', 'h2', 'c', 'd']); x.deliveries[4].label = 'As built'; x.deliveries[5].label = 'v9'
    const r = m.splitProjects([x], { from: 'p', ids: ['d3', 'd4'], to: { name: 'Hospital' }, at: '2026-02-01' })
    expect(r.list.map((q) => [q.name, q.deliveries.map((d) => d.label)])).toEqual([['Hospital', ['v1', 'v2']], ['Casa', ['v1', 'v2', 'As built', 'v7']]])
    expect(m.nextLabel(r.list[1])).toBe('v8')
  })
  it('into a project that already has some: by date, never on top of a newer one', () => {
    const x = p(['a', 'h2']), y = { ...p(['h1', 'h3']), id: 'q', name: 'Hospital' }
    y.deliveries = [{ ...y.deliveries[0], id: 'h1', at: '2026-01-01' }, { ...y.deliveries[1], id: 'h3', at: '2026-01-05' }]
    const r = m.splitProjects([x, y], { from: 'p', ids: ['d2'], to: { projectId: 'q' }, at: '2026-02-01' })
    expect(r.list[1].deliveries.map((d) => [d.id, d.label, d.recount])).toEqual([['h1', 'v1', undefined], ['d2', 'v2', true], ['h3', 'v3', true]])
    const back = m.joinProjects(r.list, 'q')
    expect(back.map(({ unsplit: _, ...q }) => q)).toEqual([x, y])
    expect(m.splitProjects([x, y], { from: 'p', ids: ['d1', 'd2'], to: { projectId: 'q' }, at: '' }).list.map((z) => z.deliveries.length)).toEqual([0, 4]); expect(m.splitProjects([x], { from: 'p', ids: ['d1', 'd2'], to: { name: 'Z' }, at: '' })).toMatchObject({ split: null, why: 'alone' })
    expect(m.splitProjects([x, { ...y, deliveries: [{ ...y.deliveries[0], sha256: 'h2' }], check: CHECK }], { from: 'p', ids: ['d2'], to: { projectId: 'q' }, at: '' }).why).toBeUndefined()
  })
  it('to the discipline that a person says: begins its own chain, says it, and goes back as it was', () => {
    const x = p(['a', 's']), y = { ...p(['h1', 'h2']), id: 'q', name: 'Hospital' }; y.deliveries = y.deliveries.map((d, i) => ({ ...d, id: `h${i}` }))
    const r = m.splitProjects([x, y], { from: 'p', ids: ['d2'], to: { projectId: 'q', stream: 'S' }, at: '2026-02-01' })
    expect(r.split).toMatchObject({ trade: 'S', was: { d2: { stream: '' } } }); expect(r.list[1].deliveries.filter((d) => d.stream === 'S').map((d) => [d.id, d.label])).toEqual([['d2', 'v1']]); expect(r.list[1].deliveries.filter((d) => !d.stream).map((d) => d.label)).toEqual(['v1', 'v2'])
    expect(m.joinProjects(r.list, 'q').map(({ unsplit: _, ...q }) => q)).toEqual([x, y])
  })
})

describe('options and parts of a discipline', () => {
  const x = (): Project => {
    const d = (id: string, n: number, stream?: string): Delivery => ({ id, label: `v${n}`, at: `2026-01-0${n}`, fileName: `${id}.ifc`, sha256: id, size: 1, score: 1, total: 5, errors: 0, warnings: 0, byRule: {}, newIssues: 1, fixedIssues: 1, checkKey: 'k', ...(stream ? { stream } : {}) })
    return { id: 'p', name: 'Casa', client: '', discipline: '', check: CHECK, minScore: null, created: '', updated: '', lines: [{ id: '~oA', at: '2026-01-02', from: 'b' }], deliveries: [d('a', 1), d('b', 2), d('o1', 1, '~oA'), d('o2', 2, '~oA')] }
  }
  it('an option of another building is the model of its new project, and an option again when it comes back', () => {
    const p = x(), r = m.splitProjects([p], { from: 'p', ids: ['o1', 'o2'], to: { name: 'Hospital' }, at: '2026-02-01' }), to = r.list[0]
    expect(to.deliveries.map((d) => [d.stream, d.label, d.newIssues, d.recount])).toEqual([['', 'v1', 5, undefined], ['', 'v2', 1, undefined]])
    expect(r.list[1].lines).toEqual(p.lines)
    expect(JSON.stringify(m.joinProjects(r.list, to.id).map(({ unsplit: _, ...q }) => q))).toBe(JSON.stringify([p]))
  })
  const plain = (l: Project[]): Project[] => l.map(({ unsplit: _, split: __, ...q }) => q)
  it('the version an option was made from goes: the option goes with it, and comes back with it', () => {
    const p = x(), r = m.splitProjects([p], { from: 'p', ids: ['b'], to: { name: 'Hospital' }, at: '2026-02-01' }), [to, from] = r.list
    expect([to.deliveries.map((d) => [d.id, d.stream, d.label]), to.lines, from.deliveries.map((d) => d.id), 'lines' in from]).toEqual([[['o1', '~oA', 'v1'], ['b', undefined, 'v1'], ['o2', '~oA', 'v2']], p.lines, ['a'], false])
    // It is still compared with the version it was made from.
    expect([to.deliveries[0].newIssues, to.deliveries[0].recount, r.split!.ids]).toEqual([1, undefined, ['b', 'o1', 'o2']])
    expect(plain(m.joinProjects(r.list, to.id))).toEqual([p])
  })
  it('an option goes to a project or a discipline where its letter is taken: it takes the next one, and gives it back', () => {
    const p = { ...x(), lines: [{ id: '~oA', at: '2026-01-02', from: 'b', name: 'patio' }] }, there: Project = { ...x(), id: 'q', name: 'Torre', deliveries: x().deliveries.map((d) => ({ ...d, id: `q${d.id}`, sha256: `q${d.id}`, stream: d.stream ? 'S~oA' : 'S' })), lines: [{ id: 'S~oA', at: '2026-01-02', from: 'qb' }] }
    p.deliveries = p.deliveries.map((d) => (d.stream ? { ...d, label: d.label.replace('v', 'A') } : d))
    const r = m.splitProjects([p, there], { from: 'p', ids: ['a', 'b'], to: { projectId: 'q', stream: 'S' }, at: '2026-02-01' }), to = r.list[1], of = (q: Project, s: string): string[] => q.deliveries.filter((d) => d.stream === s).map((d) => `${d.id} ${d.label}`)
    expect([of(to, 'S~oB'), of(to, 'S~oA').length, to.lines!.map((l) => [l.id, l.name])]).toEqual([['o1 B1', 'o2 B2'], 2, [['S~oA', undefined], ['S~oB', 'patio']]])
    expect([r.list[0].deliveries, r.split!.options]).toEqual([[], [['~oA', 'S~oB']]])
    // Its new name is not lost when all goes back.
    const named = r.list.map((q) => (q.id === 'q' ? { ...q, lines: q.lines!.map((l) => (l.name ? { ...l, name: 'stairs' } : l)) } : q))
    expect(plain(m.joinProjects(named, 'q'))).toEqual([{ ...p, lines: [{ ...p.lines[0], name: 'stairs' }] }, there])
    const own = { ...there, deliveries: [...there.deliveries, ...p.deliveries], lines: [...there.lines!, ...p.lines] }, t = m.retradeProjects([own], 'q', ['a', 'b'], 'S', '2026-02-01')
    expect([of(t.list[0], 'S~oB'), of(t.list[0], '~oA'), t.list[0].lines!.map((l) => l.id)]).toEqual([['o1 B1', 'o2 B2'], [], ['S~oA', 'S~oB']])
    expect(plain(m.joinProjects(t.list, 'q'))).toEqual([own])
  })
  it('an option that was chosen goes where the version it became goes', () => {
    const p = x(); p.lines = [{ id: '~oA', at: '2026-01-02', from: 'a', end: { what: 'chosen', at: '2026-01-03', by: 'Ana', as: 'b' } }]
    expect(m.splitProjects([p], { from: 'p', ids: ['a'], to: { name: 'Hospital' }, at: '2026-02-01' }).split!.ids).toEqual(['a'])
    expect(m.splitProjects([p], { from: 'p', ids: ['b'], to: { name: 'Hospital' }, at: '2026-02-01' }).split!.ids).toEqual(['b', 'o1', 'o2'])
  })
})

describe('the house and the hospital', () => {
  it('v3 and v4 go to their own project, and each one is a version of its building again', async () => {
    const { id, ids } = await mixed()
    expect((await round(ids[2])).model.failure).toBe('other-model')
    const second = now(id).deliveries[3], r = await moved(await m.separate(id, ids[2]))
    const a = now(id), b = now(r.projectId)
    expect([r.ids, r.label, r.done]).toEqual([[ids[2], ids[3]], 'v1', true])
    expect([labels(a), labels(b)]).toEqual([['v1 CASAP01', 'v2 CASAP02'], ['v1 HOSPP01', 'v2 HOSPP02']])
    expect(b).toMatchObject({ client: 'Ana SL', discipline: 'Architecture', check: CHECK, minScore: 60 })
    expect(b.name).not.toBe(a.name)
    const [x, y] = [await round(ids[2]), await round(ids[3])]
    expect(x).toMatchObject({ projectId: b.id, fromId: null, model: { failure: 'first' } })
    expect(x.counts.new).toBe(x.items.length)
    expect(y).toMatchObject({ projectId: b.id, fromId: ids[2], model: { failure: null } })
    expect(b.deliveries[0]).toMatchObject({ newIssues: b.deliveries[0].total, fixedIssues: 0 })
    // The second one still follows the first: what was said of it stays.
    expect(b.deliveries[1]).toEqual({ ...second, label: 'v2' })
    expect(second.newIssues + second.fixedIssues).toBeGreaterThan(0)
    expect([b.split?.todo, a.unsplit]).toEqual([undefined, undefined])
    // No file was opened for it.
    expect(engines.started.filter((k) => k === 'snapshot')).toHaveLength(4)
    // The files are in the folder of their project.
    const tree = JSON.parse(storage.getItem(CDE)!).nodes as Record<string, { name: string; parent: string | null }>
    expect([...a.deliveries, ...b.deliveries].map((d) => tree[tree[d.fileId!].parent!].name)).toEqual([a.name, a.name, b.name, b.name])
    // The next version of each one knows where it goes.
    for (const [t, n, p] of [[HOUSE[2], house(3), a], [`${OTHER[0]}\n`, other(3), b]] as const) expect((await m.openFile(new File([Buffer.from(t, 'latin1')], n))).proposal).toMatchObject({ kind: 'sure', pick: { projectId: p.id, label: 'v3' } })
    expect([...(await m.getKnownIds(ids)).keys()].sort()).toEqual([ids[1], ids[3]].sort())
  })

  it('the house again after it stays, and is compared with the last one of the house', async () => {
    const { id, ids } = await mixed(true)
    expect((await round(ids[4])).model.failure).toBe('other-model')
    const r = await moved(await m.separate(id, ids[2]))
    expect([labels(now(id)), labels(now(r.projectId))]).toEqual([['v1 CASAP01', 'v2 CASAP02', 'v3 CASAP03'], ['v1 HOSPP01', 'v2 HOSPP02']])
    expect([r.home, r.deliveryId]).toEqual([r.projectId, ids[2]])
    const x = await round(ids[4]), d = now(id).deliveries[2]
    expect(x).toMatchObject({ projectId: id, fromId: ids[1], model: { failure: null } })
    expect(d.newIssues * d.fixedIssues).toBeGreaterThan(0)
    expect([d.recount, d.newIssues, d.fixedIssues]).toEqual([undefined, x.items.filter((i) => i.state === 'new' && !i.rule.startsWith('ids:')).length, x.items.filter((i) => i.state === 'fixed').length])
  })

  it('asked from the house that came back, the hospital is the one that goes', async () => {
    const { id, ids } = await mixed(true), r = await moved(await m.separate(id, ids[4]))
    expect([r.ids, r.deliveryId, r.home]).toEqual([[ids[2], ids[3]], ids[2], id])
    expect(labels(now(id))).toEqual(['v1 CASAP01', 'v2 CASAP02', 'v3 CASAP03'])
    expect(await m.separate(id, ids[2])).toMatchObject({ ok: true, projectId: r.projectId, done: true })
  })

  it('undone, the list of projects is byte for byte the one of before, and so are the rounds, the issues and the files', async () => {
    const { id, ids } = await mixed(true)
    await m.changeIssues((l) => ({ issues: l }))
    const i = await issueOf(id, now(id).deliveries[3], 'Of the hospital', 1)
    await m.changeIssues(() => ({ issues: [i] }))
    storage.setItem('ifc:workspace-gate-log:v1', JSON.stringify({ v: 1, events: [{ at: '2026-01-01', type: 'published', by: 'Ana', projectId: id, project: 'Tunnel', deliveryId: ids[2], label: 'v3' }, { at: '2025-12-01', type: 'published', by: 'Ana', projectId: id, project: 'Tunnel', deliveryId: ids[1], label: 'v2' }] }))
    const all = async () => ({ list: storage.getItem(KEY), tree: storage.getItem(CDE), log: storage.getItem('ifc:workspace-gate-log:v1'), issues: await m.allIssues(), rounds: await Promise.all(ids.map(m.getRound)) })
    const before = await all(), r = await moved(await m.separate(id, ids[2]))
    // What was published in the house is the house's again.
    expect(m.publishedIn(m.loadLog(), now(id), '')?.d.id).toBe(ids[1])
    expect(m.publishedIn(m.loadLog(), now(r.projectId), '')?.d.label).toBe('v1')
    expect((await all()).list).not.toBe(before.list)
    expect(m.whyNoUndo(m.loadProjects(), r.projectId)).toBeNull()
    expect(await m.undoSeparate(r.projectId)).toEqual({ ok: true, projectId: id, deliveryId: ids[2], done: true })
    expect(await all()).toEqual(before)
    // No copy is left behind.
    expect([...rowsOf('ifc-workspace-rounds', 'rounds').keys()].sort()).toEqual([...ids].sort())
  })

  it('what was decided goes with its version, and all of it comes back', async () => {
    const log = await import('../decide/log')
    const { id, ids } = await mixed()
    const say = (projectId: string, k: number, why: string) => log.decide([{ projectId, stream: '', deliveryId: ids[k], label: labels(now(projectId))[0].slice(0, 2), by: 'Ana', what: 'accept' as const, why, prints: [
      { k: 'problem', rule: 'R', key: `R|g${k}`, g: `g${k}`, n: '', c: '', m: 'm' }, { k: 'clash', a: { s: '', g: `g${k}`, n: '', c: '' }, b: { s: 'S', g: 'x', n: '', c: '' }, kind: 'hard', depth: 0.02 }] }])
    await say(id, 1, 'of the house'); await say(id, 3, 'of the hospital')
    const before = await log.decisionsOf(id), r = await moved(await m.separate(id, ids[2]))
    expect((await log.decisionsOf(id)).map((d) => d.why)).toEqual(['of the house'])
    const there = await log.decisionsOf(r.projectId)
    expect(there).toEqual([{ ...before[1], projectId: r.projectId, label: 'v2' }])
    await say(r.projectId, 2, 'after')
    expect(await m.undoSeparate(r.projectId)).toMatchObject({ ok: true })
    const back = await log.decisionsOf(id)
    expect([back.map((d) => d.why), await log.decisionsOf(r.projectId)]).toEqual([['of the house', 'of the hospital', 'after'], []])
    expect(back[1].prints).toEqual(before[1].prints)
  })

  it('a page that compares again as soon as the list changes does not spoil the way back', async () => {
    const { id, ids } = await mixed(true), before = [storage.getItem(KEY), await round(ids[4])], real = m.loadProjects().length
    // The page of the house that came back: it is out of date the moment the hospital leaves.
    let made: Promise<unknown> | undefined
    const set = storage.setItem.bind(storage), spy = vi.spyOn(storage, 'setItem').mockImplementation((k: string, v: string) => { set(k, v); if (k === KEY && !made && JSON.parse(v).projects.length > real) made = Promise.resolve().then(() => m.makeRound(id, ids[4])) })
    const r = await moved(await m.separate(id, ids[4])); await made; spy.mockRestore()
    expect((await round(ids[4])).fromId).toBe(ids[1])
    expect((await m.undoSeparate(r.projectId)).ok).toBe(true)
    expect([storage.getItem(KEY), await round(ids[4])]).toEqual(before)
  })
  it('an issue a person closed goes with its version as it was, and the ones of the house stay', async () => {
    const { id, ids } = await mixed()
    const [, v2, v3, v4] = now(id).deliveries
    const closed = m.patchIssue({ ...await issueOf(id, v3, 'Doors', 1), assignee: 'Ana', comments: [{ guid: 'c', at: '2026-01-02', by: 'Ana', text: 'Not needed' }] }, { status: 'closed' }, 'Ana', '2026-01-03T00:00:00.000Z')
    const mine = { ...await issueOf(id, v2, 'Of the house', 2), assignee: 'Joan' }, open = await issueOf(id, v4, 'Walls', 3)
    const g = (await m.getFindings(v3.id))!.find((f) => f.g)!.g!
    const byHand = m.newIssue({ title: 'I saw this', projectId: id, elements: [{ g }] }, 4, 'Ana')!, bare = m.newIssue({ title: 'Call them', projectId: id }, 5, 'Ana')!
    await m.changeIssues(() => ({ issues: [closed, mine, open, byHand, bare] }))
    const r = await moved(await m.separate(id, ids[2])), after = await m.allIssues()
    expect(after.map((i) => [i.title, i.projectId === r.projectId ? 'hospital' : 'house', i.status, i.assignee, i.origin?.label])).toEqual([
      ['Doors', 'hospital', 'closed', 'Ana', 'v1'], ['Of the house', 'house', 'open', 'Joan', 'v2'], ['Walls', 'hospital', 'open', '', 'v2'], ['I saw this', 'hospital', 'open', '', undefined], ['Call them', 'house', 'open', '', undefined],
    ])
    expect(after[0]).toEqual({ ...closed, projectId: r.projectId, origin: { ...closed.origin, label: 'v1' } })
    // Something written after moving comes back too.
    await m.changeIssues((l, next) => ({ issues: [...l.map((i) => (i.n === 3 ? m.patchIssue(i, { assignee: 'Pau' }, 'me') : i)), m.newIssue({ title: 'New there', projectId: r.projectId }, next(), 'me')!] }))
    expect((await m.undoSeparate(r.projectId)).ok).toBe(true)
    const back = await m.allIssues()
    expect(back.map((i) => i.projectId)).toEqual(back.map(() => id))
    expect([back[0], back[2].assignee, back[2].origin?.label, back[5].title]).toEqual([closed, 'Pau', 'v4', 'New there'])
  })

  it('in a project that the company has, an issue that goes says since when and by whom', async () => {
    const { id, ids } = await mixed(), [, , v3] = now(id).deliveries, goes = await issueOf(id, v3, 'Doors', 1), stays = m.newIssue({ title: 'Call them', projectId: id }, 2, 'Ana')!
    await m.changeIssues(() => ({ issues: [goes, stays] })); storage.setItem('ifc:workspace-company:v1', JSON.stringify({ shared: { projects: [{ id }] } }))
    const r = await moved(await m.separate(id, ids[2])), after = await m.allIssues()
    expect(after.map((i) => i.projectId)).toEqual([r.projectId, id]); expect(after[0].home).toEqual({ at: expect.stringMatching(/^20\d\d-/), by: expect.any(String) }); expect(after[1].home).toBeUndefined()
  })

  it('the file of the version before is not here any more: it is said, never "no changes" nor "fixed"', async () => {
    const { id, ids } = await mixed(true)
    const v2 = now(id).deliveries[1]
    await m.localCdeStore.deleteBlobs([v2.fileId!])
    rowsOf('ifc-workspace-rounds', 'snapshots').delete(v2.id)
    await m.separate(id, ids[2])
    const x = await round(ids[4]), d = now(id).deliveries[2]
    expect([x.fromId, x.model.failure]).toEqual([ids[1], 'no-file'])
    // The counts of the list stay without an answer.
    expect([d.recount, d.newIssues, d.fixedIssues]).toEqual([true, 0, 0])
  })
  it('without its file and without what was read of it, the hospital still has its own problems', async () => {
    const { id, ids } = await mixed()
    for (const d of now(id).deliveries.slice(2)) { await m.localCdeStore.deleteBlobs([d.fileId!]); rowsOf('ifc-workspace-rounds', 'snapshots').delete(d.id) }
    const r = await moved(await m.separate(id, ids[2])), x = await round(ids[2])
    expect([r.done, now(r.projectId).name, x.model.failure, x.counts.fixed, x.counts.new]).toEqual([true, 'HOSP', 'first', 0, x.items.length])
    // The comparison of its second version was made and is kept.
    expect((await round(ids[3])).model.failure).toBeNull()
  })

  it('a search for clashes that crossed two buildings is put aside, and comes back', async () => {
    const { id, ids } = await mixed()
    const s = (await drop(HOUSE[0].replace("'Utility", "'Utility "), 'CASA-IVO-ZZ-XX-M3-S-0001-P01.ifc', id, 'S')).delivery
    const side = (d: string, stream: string, label: string) => ({ deliveryId: d, stream, label, fileName: 'x' })
    const run = { v: 1 as const, id: s.id, projectId: id, at: '', sides: [side(ids[3], '', 'v4'), side(s.id, 'S', 'v1')], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0, tolerance: 0, ms: 1 }
    await m.moveClashRun(run, s.id)
    const r = await moved(await m.separate(id, ids[2]))
    expect(await m.loadClashRun(s.id)).toBeNull()
    await m.undoSeparate(r.projectId)
    expect(await m.loadClashRun(s.id)).toEqual(run)
    // Searched again while it was away, with nothing beside it: that one does not stay in its place.
    const again = await m.separate(id, ids[3]) as { projectId: string }; await m.moveClashRun({ ...run, sides: [run.sides[1]], at: 'later' }, s.id)
    await m.undoSeparate(again.projectId); expect(await m.loadClashRun(s.id)).toEqual(run)
  })

  it('tasks and scenes of its files go with it; the rest stay', async () => {
    const { id, ids } = await mixed()
    const f = now(id).deliveries.map((d) => d.fileId!)
    const work = [{ n: 1, projectId: id, links: [{ type: 'file', id: f[2], label: '' }] }, { n: 2, projectId: id, links: [] }, { n: 3, projectId: id, links: [{ type: 'file', id: f[2], label: '' }, { type: 'file', id: f[0], label: '' }] }]
    storage.setItem('ifc:workspace-work:v1', JSON.stringify(work)); storage.setItem('ifc:workspace-file-scenes:v1', JSON.stringify([{ id: 's', projectId: id, fileIds: [f[3]] }]))
    const r = await moved(await m.separate(id, ids[2])), at = (k: string) => (JSON.parse(storage.getItem(k)!) as Array<{ projectId: string }>).map((x) => x.projectId === r.projectId)
    expect([at('ifc:workspace-work:v1'), at('ifc:workspace-file-scenes:v1')]).toEqual([[true, false, false], [true]])
    await m.undoSeparate(r.projectId)
    expect(JSON.parse(storage.getItem('ifc:workspace-work:v1')!)).toEqual(work)
  })
})

describe('a model of another discipline that came in as the next version', () => {
  it('goes to its discipline with the ones after it, and each one is compared with its own', async () => {
    const { id, ids } = await mixed(true), r = await moved(await m.retrade(id, ids[2], 'S')), p = now(id)
    expect([r.projectId, r.home, r.deliveryId, r.label, r.done, r.ids]).toEqual([id, id, ids[2], 'v1', true, [ids[2], ids[3]]])
    expect(p.deliveries.map((d) => [d.id, d.stream ?? '', d.label])).toEqual([[ids[0], '', 'v1'], [ids[1], '', 'v2'], [ids[2], 'S', 'v1'], [ids[3], 'S', 'v2'], [ids[4], '', 'v3']])
    const [a, b, c] = await Promise.all([ids[2], ids[3], ids[4]].map(round))
    expect([a.fromId, a.model.failure, a.stream]).toEqual([null, 'first', 'S']); expect([b.fromId, b.model.failure, b.stream]).toEqual([ids[2], null, 'S']); expect([c.fromId, c.model.failure]).toEqual([ids[1], null])
    expect(p.split?.todo).toBeUndefined()
    // And its next version knows where it goes.
    expect((await m.openFile(new File([Buffer.from(`${OTHER[0]}\n`, 'latin1')], other(3)))).proposal).toMatchObject({ kind: 'sure', pick: { projectId: id, label: 'v3' } })
  }, 60_000)
  it('taken back, everything is as it was: the list, the rounds and the issues', async () => {
    const { id, ids } = await mixed(true), i: Issue = { ...await issueOf(id, now(id).deliveries[3], 'Of the hospital', 1), clash: { cause: 'c', pairs: ['M|z~|b', '|a~|b'], versions: { '': ids[3], M: 'm1' } } }
    await m.changeIssues(() => ({ issues: [i] }))
    const all = async () => ({ list: storage.getItem(KEY), tree: storage.getItem(CDE), issues: await m.allIssues(), rounds: await Promise.all(ids.map(m.getRound)) }), before = await all()
    await moved(await m.retrade(id, ids[2], 'S'))
    expect((await m.allIssues())[0]).toMatchObject({ projectId: id, origin: { label: 'v2' }, clash: { pairs: ['M|z~S|b', 'S|a~S|b'], versions: { S: ids[3], M: 'm1' } } })
    expect(m.whyNoUndo(m.loadProjects(), id)).toBeNull(); expect(await m.undoSeparate(id)).toMatchObject({ ok: true, projectId: id, done: true })
    expect(await all()).toEqual(before)
  }, 60_000)
  it('after it, a version of another building can still go to its own project; and nowhere is not a place', async () => {
    const { id, ids } = await mixed()
    expect(await m.retrade(id, ids[2], '')).toEqual({ ok: false, why: 'gone' }); expect(await m.retrade(id, 'no', 'S')).toEqual({ ok: false, why: 'gone' })
    await moved(await m.retrade(id, ids[2], 'S')); await drop(HOUSE[0].replace('ISO-10303-21;', 'ISO-10303-21; '), house(9), id, 'S')
    const last = now(id).deliveries[4], r = await moved(await m.separate(id, last.id))
    expect(r.projectId).not.toBe(id); expect(now(id).deliveries.map((d) => d.id)).toEqual(ids)
  }, 60_000)
})

describe('two tabs and a full disk', () => {
  it('another tab adds a version while this one is getting ready: it goes with its building', async () => {
    const { projectId: id } = await drop(HOUSE[0], house(1))
    const h = await drop(OTHER[0], other(1), id), opened = await m.openFile(new File([Buffer.from(OTHER[1], 'latin1')], other(2)))
    // The first reading of the issues happens after choosing the versions: the other tab saves right then.
    const real = globalThis.indexedDB.open.bind(globalThis.indexedDB)
    let once = true
    const spy = vi.spyOn(globalThis.indexedDB, 'open').mockImplementation((name: string) => {
      if (once && name === 'ifc-workspace-issues') { once = false; m.changeProjects((l) => m.addDelivery(l, id, { fileName: other(2), size: 1, sha256: opened.sha256, score: 1, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'profile:quality' }, null)[0]) }
      return real(name)
    })
    const r = await moved(await m.separate(id, h.delivery.id)); spy.mockRestore()
    expect([labels(now(id)), labels(now(r.projectId))]).toEqual([['v1 CASAP01'], ['v1 HOSPP01', 'v2 HOSPP02']])
  })
  it('going back is refused when either project has another version, and nothing changes', async () => {
    const { id, ids } = await mixed(), r = await moved(await m.separate(id, ids[2])), clean = storage.getItem(KEY)!
    for (const at of [id, r.projectId]) {
      storage.setItem(KEY, clean)
      m.changeProjects((l) => m.addDelivery(l, at, { fileName: 'x.ifc', size: 1, sha256: at, score: 1, total: 0, errors: 0, warnings: 0, byRule: {}, checkKey: 'k' }, null)[0])
      const was = storage.getItem(KEY)
      expect(await m.undoSeparate(r.projectId)).toEqual({ ok: false, why: 'changed' })
      expect(storage.getItem(KEY)).toBe(was)
    }
    // A name or prices written in the new project would be lost too.
    storage.setItem(KEY, clean); m.changeProjects((l) => m.updateProject(l, r.projectId, { name: 'Clinic' }))
    expect(await m.undoSeparate(r.projectId)).toEqual({ ok: false, why: 'changed' })
    m.changeProjects((l) => m.removeProject(l, id))
    expect(await m.undoSeparate(r.projectId)).toEqual({ ok: false, why: 'gone' })
  })
  it('no room for the list: nothing moves', async () => {
    const { id, ids } = await mixed(), was = storage.getItem(KEY)!
    storage.max = was.length
    expect(await m.separate(id, ids[2])).toEqual({ ok: false, why: 'no-room' })
    storage.max = Infinity
    expect([storage.getItem(KEY), (await round(ids[2])).model.failure, m.loadProjects().length]).toEqual([was, 'other-model', 1])
  })
  it('no room for what comes after: nothing is lost, and asking again ends it', async () => {
    const { id, ids } = await mixed()
    await m.changeIssues(async0 => ({ issues: async0 }))
    const i = await issueOf(id, now(id).deliveries[2], 'Doors', 1)
    await m.changeIssues(() => ({ issues: [i] }))
    fullStores.add('issues'); fullStores.add('rounds')
    const r = await moved(await m.separate(id, ids[2]))
    expect([r.done, now(r.projectId).split?.todo, (await m.allIssues())[0]]).toEqual([false, true, i])
    fullStores.clear()
    expect(await m.separate(id, ids[2])).toMatchObject({ ok: true, projectId: r.projectId, done: true })
    expect([(await m.allIssues())[0].projectId, (await round(ids[2])).model.failure, now(r.projectId).split?.todo]).toEqual([r.projectId, 'first', undefined])
    // Cut short on the way back: the page of the project ends it.
    fullStores.add('issues')
    expect(await m.undoSeparate(r.projectId)).toMatchObject({ ok: true, done: false })
    expect(now(id).unsplit?.todo).toBe(true)
    fullStores.clear()
    expect(await m.finishSeparation(id)).toBe(true)
    expect([(await m.allIssues())[0], now(id).unsplit]).toEqual([i, undefined])
  })
  it('asked twice at once, it moves once', async () => {
    const { id, ids } = await mixed(), [a, b] = await Promise.all([m.separate(id, ids[2]), m.separate(id, ids[2])])
    expect(a).toEqual(b)
    expect(m.loadProjects()).toHaveLength(2)
  })
})

describe('what was saved before', () => {
  it('a round without the new field is still another building; saying it is the same project lasts when it is made again', async () => {
    const { id, ids } = await mixed(), old = await round(ids[2])
    expect(old).not.toHaveProperty('sameProject')
    expect([m.isOtherModel(old), m.isOtherModel(null)]).toEqual([true, false])
    await m.changeRound(ids[2], (r) => ({ ...r, sameProject: true }))
    expect(m.isOtherModel((await m.makeRound(id, ids[2]))!)).toBe(false)
    expect((await round(ids[2])).model.failure).toBe('other-model')
  })
  it('a record of a move that is damaged is no record, and the project is read all the same', () => {
    const p = { id: 'p', name: 'Casa', client: '', discipline: '', check: CHECK, minScore: null, created: '', updated: '', deliveries: [] }
    expect(m.readProjects({ projects: [p] })[0]).not.toHaveProperty('split')
    expect(m.readProjects({ projects: [{ ...p, split: { from: 'x' } }] })[0].split).toBeUndefined()
  })
  it('an old copy restored after the move does not put a version in two projects', async () => {
    const { id, ids } = await mixed(), copy = JSON.parse(storage.getItem(KEY)!).projects as Project[]
    const r = await moved(await m.separate(id, ids[2])), here = m.loadProjects()
    expect(m.mergeProjects(here, copy).flatMap((p) => p.deliveries.map((d) => d.id)).sort()).toEqual([...ids].sort())
    expect(m.mergeProjects(copy, here).map((p) => p.id)).toEqual([id])
    expect(r.ok).toBe(true)
  })
  it('with issues opened by the project, another building opens its own and does not grow the ones of the house', async () => {
    const { projectId: id } = await drop(HOUSE[0], house(1))
    m.changeProjects((l) => l.map((p) => ({ ...p, onDelivery: { open: 'all' as const, assignee: 'Ana', days: null, sync: false } })))
    await drop(HOUSE[1], house(2), id)
    const mine = await m.allIssues(), x = await drop(OTHER[0], other(1), id)
    const after = await m.allIssues()
    expect(after.slice(0, mine.length)).toEqual(mine)
    expect(after.slice(mine.length).every((i) => i.origin?.deliveryId === x.delivery.id)).toBe(true)
    const r = await moved(await m.separate(id, x.delivery.id))
    expect((await m.allIssues()).filter((i) => i.projectId === r.projectId)).toHaveLength(after.length - mine.length)
    expect(now(r.projectId).onDelivery?.assignee).toBe('Ana')
  })
})
