// @vitest-environment node
// Where decisions live, on the little IndexedDB of the round tests: all or none,
// two tabs, a full disk, and a copy that somebody touched.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { gzipSync, strToU8, unzipSync, zipSync } from 'fflate'
import { memoryCdeStore } from '../cde/store'
import { clearDbs, fullStores, installBrowser, rowsOf, storage } from '../round/test-kit'
import type { Delivery, Project } from '../projects/model'
import type { Round } from '../round/types'
import type { ClashRun } from '../round-clash/types'
import type { Draft } from './line'
import type { Decision, ProblemPrint } from './types'

type Mods = typeof import('./log') & typeof import('../projects/backup') & typeof import('../projects/full-backup') & typeof import('../projects/store') & typeof import('../round/store') & typeof import('../round-clash/store')
const load = async (): Promise<Mods> => ({ ...await import('./log'), ...await import('../projects/backup'), ...await import('../projects/full-backup'), ...await import('../projects/store'), ...await import('../round/store'), ...await import('../round-clash/store') })
let m: Mods
beforeAll(async () => { await installBrowser({ validator: () => Promise.resolve(), ids: () => Promise.resolve() }); m = await load() }, 60_000)
const wipe = (): void => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear() }
beforeEach(wipe)

const print = (k: number): ProblemPrint => ({ k: 'problem', rule: 'RULE_EMPTY_NAME', key: `RULE_EMPTY_NAME|g${k}`, g: `g${k}`, n: 'Beam', c: 'IfcBeam', m: 'Element has no Name' })
const draft = (o: Partial<Draft> = {}): Draft => ({ projectId: 'p', stream: 'S', deliveryId: 'd1', label: 'v1', by: 'Ana', what: 'accept', why: 'As agreed', prints: [print(1)], ...o })
const DB = 'ifc-workspace-decisions', rows = (): Map<unknown, unknown> => rowsOf(DB, 'decisions')

describe('writing', () => {
  it('says it is saved when it is, with everything it was given', async () => {
    const [d] = (await m.decide([draft({ group: { kind: 'rule', rule: 'RULE_EMPTY_NAME' } })]))!
    expect(await m.decisionsOf('p')).toEqual([d])
    expect(d).toMatchObject({ v: 1, what: 'accept', why: 'As agreed', prints: [print(1)] })
    expect(await m.decisionsOf('q')).toEqual([])
  })
  it('refuses what cannot be: no reason, nothing accepted, something nobody has seen', async () => {
    for (const o of [{ why: ' ' }, { prints: [] }, { prints: [{ ...print(1), key: 'RULE_EMPTY_NAME|(not-kept)', g: null }] }, { what: 'undo' as const, of: 'x' }, { what: 'assign' as const }]) expect(await m.decide([draft(), draft(o)])).toBeNull()
    expect(rows().size).toBe(0)
  })
  it('12,000 go in three lines, and one undo takes back all of them; the undo of the undo brings them back', async () => {
    const made = (await m.decide([draft({ prints: Array.from({ length: 12_000 }, (_, k) => print(k)) })]))!
    expect(made.map((d) => d.prints.length)).toEqual([5000, 5000, 2000]); expect(new Set(made.map((d) => d.at)).size).toBe(1)
    const { liveOf } = await import('./line'), live = async (): Promise<number> => liveOf(await m.decisionsOf('p')).length
    const u = (await m.undoDecision(made[1].id, 'Joan'))!
    expect([u.of, u.by, await live()]).toEqual([made[1].id, 'Joan', 0])
    // Again, from another tab: it was already taken back.
    expect((await m.undoDecision(made[1].id, 'Pep'))!.id).toBe(u.id)
    await m.undoDecision(u.id, 'Joan')
    expect(await live()).toBe(3)
  })
  it('several are taken back in one go, and one that is not there leaves all of them', async () => {
    const { liveOf } = await import('./line'), live = async (): Promise<number> => liveOf(await m.decisionsOf('p')).length
    const made = (await m.decide([1, 2, 3].map((k) => draft({ prints: [print(k)] }))))!, ids = made.map((d) => d.id)
    expect(await m.undoDecisions([...ids, 'nothing'], 'Ana')).toBeNull()
    expect(await live()).toBe(3)
    expect((await m.undoDecisions(ids, 'Ana'))!.map((u) => u.of)).toEqual(ids)
    expect(await live()).toBe(0)
  })
  it('no room in the middle: none of them, and it says so', async () => {
    await m.decide([draft()])
    const before = [...rows().keys()], real = Map.prototype.set
    let left = 2
    // The disk fills up after two of the lines.
    vi.spyOn(rows(), 'set').mockImplementation(function (this: Map<unknown, unknown>, k, v) { if (left-- <= 0) fullStores.add('decisions'); return real.call(this, k, v) })
    expect(await m.decide([draft({ prints: Array.from({ length: 20_001 }, (_, k) => print(k)) })])).toBeNull()
    fullStores.clear(); vi.restoreAllMocks()
    expect([...rows().keys()]).toEqual(before)
    expect(await m.decide([draft()])).not.toBeNull()
  })
  it('two tabs at once: no line is lost, and the last word is the last', async () => {
    vi.resetModules()
    const other = await import('./log')
    const all = await Promise.all(Array.from({ length: 40 }, (_, k) => (k % 2 ? m : other).decide([draft({ why: `n${k}` })])))
    expect(all.every(Boolean)).toBe(true)
    const log = await m.decisionsOf('p')
    expect([log.length, await other.decisionsOf('p')]).toEqual([40, log])
    // A clock that went back: what is said now still comes after.
    vi.useFakeTimers({ now: new Date('2020-01-01'), toFake: ['Date'] })
    const [last] = (await other.decide([draft({ why: 'the last' })]))!
    vi.useRealTimers()
    expect((await m.decisionsOf('p')).pop()).toEqual(last)
  })
  it('a line that cannot be read stays where it is, is counted, and says nothing', async () => {
    const [d] = (await m.decide([draft()]))!
    rows().set('new', { ...d, id: 'new', v: 2, what: 'delegate' }); rows().set('bad', { id: 'bad', projectId: 'p', at: 3 })
    expect(await m.logOf('p')).toEqual({ lines: [d], unread: 2, ok: true })
    await m.decide([draft()]); await m.undoDecision(d.id, 'x')
    expect(rows().has('new') && rows().has('bad')).toBe(true)
  })
  it('goes when its project does, and only then', async () => {
    await m.decide([draft(), draft({ projectId: 'q' })])
    await m.dropDecisions(['p'])
    expect([(await m.decisionsOf('p')).length, (await m.decisionsOf('q')).length]).toEqual([0, 1])
  })
})

// ── The copies ────────────────────────────────────────────────────────────────

const delivery = (id: string, n: number): Delivery => ({ id, label: `v${n}`, at: `2026-12-${String(n).padStart(2, '0')}T00:00:00.000Z`, fileName: `${id}.ifc`, size: 1, sha256: id, score: 90, total: 1, errors: 0, warnings: 0, byRule: {}, newIssues: 0, fixedIssues: 0, checkKey: 'k' })
const project = (n: number, id = 'p'): Project => ({ id, name: `Hall ${id}`, client: '', discipline: '', check: { kind: 'profile', id: 'basic' }, minScore: null, created: '2026-12-01', updated: '2026-12-01', deliveries: Array.from({ length: n }, (_, k) => delivery(`${id === 'p' ? 'd' : id}${k + 1}`, k + 1)) })
const round = (id: string, fromId: string | null, o: Partial<Round> = {}): Round => ({ v: 1, id, projectId: 'p', fromId, stream: '', at: '2026-12-01', items: [{ id: 'x', state: 'new', rule: 'R', severity: 'error', el: { g: 'g1', n: '', c: '' }, m: 'm' }], counts: { new: 1, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: null, changes: [], byKind: {}, elements: { before: 1, after: 1 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: { noIdentity: 0, unreadable: 0, noGeometry: 0, meshOnly: 0 } }, proposals: [], quantities: null, timings: { total: 1 }, ...o })
const answered = { guid: 'i', n: 1, title: 't', assignee: '', suggest: 'resolve' as const, left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [], done: { what: 'kept' as const, at: '2026-12-02', by: 'Ana' }, shots: { before: 'd2/i/b', after: 'd2/i/a' } }
const run: ClashRun = { v: 1, id: 'd2', projectId: 'p', at: '2026-12-02', sides: [{ deliveryId: 'd2', stream: '', label: 'v2', fileName: '' }], clashes: [], total: 0, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1 }
const SHOT = `data:image/jpeg;base64,${'A'.repeat(40)}`
async function work(): Promise<Decision[]> {
  m.changeProjects(() => [project(2)])
  await m.putRound(round('d1', null))
  await m.putRound(round('d2', 'd1', { renamed: { g1: 'h1', other: 'h9' }, gone: ['g2'], lost: { g3: 'not-recognised' }, proposals: [answered] }))
  await m.keepClashRun(run, { files: new Map([['', { times: new Map([['g1', 2]]), noShape: new Set(['g4']) }]]), normal: new Set(['|a~|b']) })
  await m.putShot('d2/i/a', SHOT)
  await m.decide([draft({ prints: [print(1), print(2), print(3)] })])
  const u = (await m.undoDecision((await m.decisionsOf('p'))[0].id, 'Joan'))!
  await m.undoDecision(u.id, 'Ana')
  return m.decisionsOf('p')
}

describe('the weekly copy', () => {
  it('in a clean browser: the same decisions, and what the rounds remember waits for them', async () => {
    const log = await work(), text = JSON.stringify(await m.makeBackup())
    wipe()
    expect(await m.restoreBackup(text)).toEqual({ ok: true, projects: 1, deliveries: 2, decided: log.length })
    expect(await m.decisionsOf('p')).toEqual(log)
    expect(await m.getMemory('d2')).toMatchObject({ fromId: 'd1', renamed: { g1: 'h1' }, gone: ['g2'], lost: { g3: 'not-recognised' }, proposals: [{ guid: 'i', done: { what: 'kept' } }] })
    expect((await m.getMemory('d2'))!.renamed).not.toHaveProperty('other')
    // A second time nothing is doubled, and the copy of the copy still has it all.
    await m.restoreBackup(text)
    expect(await m.decisionsOf('p')).toEqual(log)
    expect((await m.makeBackup()).memory).toEqual(JSON.parse(text).memory)
  })
  it('joins two logs line by line and replaces none', async () => {
    await work()
    const text = JSON.stringify(await m.makeBackup()), theirs = await m.decisionsOf('p')
    wipe(); m.changeProjects(() => [project(2)])
    const [mine] = (await m.decide([draft({ why: 'mine' })]))!, [same] = [{ ...theirs[0], why: 'written over' }]
    rows().set(same.id, same)
    await m.restoreBackup(text)
    const now = await m.decisionsOf('p')
    expect(now.map((d) => d.id).sort()).toEqual([mine.id, ...theirs.map((d) => d.id)].sort())
    expect(now.find((d) => d.id === same.id)!.why).toBe('written over')
  })
  it('one from before there were decisions restores as always, and leaves the ones here', async () => {
    m.changeProjects(() => [project(1)])
    const { decisions: _d, memory: _m, missing: _x, ...old } = await m.makeBackup()
    const [d] = (await m.decide([draft()]))!
    expect(await m.restoreBackup(JSON.stringify(old))).toEqual({ ok: true, projects: 0, deliveries: 0 })
    expect(await m.decisionsOf('p')).toEqual([d])
  })
  it('a hostile one: only whole lines of projects that are there; the ones of a newer app are kept unread', async () => {
    const [good] = await work(), b = JSON.parse(JSON.stringify(await m.makeBackup())) as Record<string, unknown>
    wipe()
    const bad = [null, 7, 'x', { id: 'a' }, { ...good, id: 'b', at: 'never' }, { ...good, id: 'c', prints: [{}] }, { ...good, id: 'd', projectId: 'nobody', deliveryId: 'nowhere' }, { ...good, id: '__proto__', prints: 'x' }], newer = { ...good, id: 'z', v: 7 }
    b.decisions = [...bad, good, newer]
    b.memory = { d2: { fromId: 'd1', proposals: [{ guid: 1 }], renamed: { a: 3 } }, d1: 'x', nowhere: { fromId: null, proposals: [] } }
    expect((await m.restoreBackup(JSON.stringify(b))).ok).toBe(true)
    expect([...rows().keys()].sort()).toEqual([good.id, 'z'].sort())
    expect(await m.logOf('p')).toMatchObject({ lines: [good], unread: 1 })
    expect(await m.getMemory('d2')).toBeNull()
    for (const text of [JSON.stringify(b).slice(0, 900), '{}', 'null', '']) expect(await m.restoreBackup(text)).toEqual({ ok: false, why: 'not-a-backup' })
    for (const odd of ['x', { length: 9 }, 5]) expect((await m.restoreBackup(JSON.stringify({ ...b, decisions: odd, memory: odd }))).ok).toBe(true)
  })
  it('no room for the decisions is said', async () => {
    await work()
    const text = JSON.stringify(await m.makeBackup())
    wipe(); fullStores.add('decisions')
    expect(await m.restoreBackup(text)).toEqual({ ok: false, why: 'no-room' })
    fullStores.clear()
    expect((await m.restoreBackup(text)).ok).toBe(true)
  })
  it('a version that is in another project here takes its decisions there', async () => {
    const log = await work(), text = JSON.stringify(await m.makeBackup())
    wipe(); m.changeProjects(() => [{ ...project(2), id: 'q' }])
    await m.restoreBackup(text)
    expect((await m.decisionsOf('q')).map((d) => d.id)).toEqual(log.map((d) => d.id))
  })
  it('how big: 12 deliveries and 5,000 decisions', async () => {
    m.changeProjects(() => [project(12)])
    const g = (k: number): string => `0fJ$x${String(k).padStart(17, '0')}`, ids = Array.from({ length: 5000 }, (_, k) => g(k))
    const lines = ids.map((id, k) => ({ v: 1, id: `l${k}`, projectId: 'p', stream: 'S', deliveryId: `d${(k % 12) + 1}`, label: 'v1', at: new Date(Date.UTC(2026, 11, 1) + k * 1000).toISOString(), by: 'Ana Coordinadora', what: 'accept', why: 'Agreed on site with the structural engineer, it stays as it is', prints: [{ ...print(k), key: `RULE_EMPTY_NAME|${id}`, g: id, n: 'Basic Wall:Exterior 200 mm:138584' }] }))
    expect(await m.joinDecisions(lines)).toBe(true)
    // The worst: every id made again in every version.
    for (let d = 2; d <= 12; d++) await m.putRound(round(`d${d}`, `d${d - 1}`, { renamed: Object.fromEntries(ids.map((id, k) => [id, g(k + d * 10_000)])) }))
    const b = await m.makeBackup(), size = (v: unknown): number => JSON.stringify(v).length / 1e6
    console.info(`weekly copy: ${size(b).toFixed(1)} MB (decisions ${size(b.decisions).toFixed(1)}, rounds at the very worst ${size(b.memory).toFixed(1)}); in a ZIP ${(gzipSync(strToU8(JSON.stringify(b))).length / 1e6).toFixed(1)} MB`)
    const clash = { k: 'clash', a: { s: 'Arquitectura', g: ids[0], n: 'Basic Wall:Exterior 200 mm:138584', c: 'IFCWALLSTANDARDCASE' }, b: { s: 'Estructura', g: ids[1], n: 'HEB-Vigas:HEB 300:412207', c: 'IFCBEAM' }, kind: 'hard', depth: 0.021, rel: [1.234, -0.456, 2.891] }
    console.info(`if they were all clashes: ${size(lines.map((l) => ({ ...l, prints: [clash] }))).toFixed(1)} MB of decisions`)
    expect(size(b.decisions)).toBeLessThan(3)
    expect(size(b)).toBeLessThan(8)
  })
})

describe('the full copy', () => {
  it('in a clean browser gives the rounds, the clashes and the pictures too, and a second time changes nothing', async () => {
    const log = await work(), all = async (): Promise<unknown[]> => [await m.getRound('d1'), await m.getRound('d2'), await m.loadClashRun('d2'), await m.loadSeen('d2'), await m.getShots(['d2/i/a']), await m.decisionsOf('p')], before = await all()
    const { blob } = (await m.makeFullBackup(memoryCdeStore()))!
    wipe()
    for (let i = 0; i < 2; i++) { expect(await m.restoreFullBackup(blob, memoryCdeStore())).toMatchObject({ ok: true, files: 0 }); expect(await all()).toEqual(before) }
    expect(before[5]).toEqual(log)
  })
  it('the round here stays, and learns what the other one knew', async () => {
    await work()
    const { blob } = (await m.makeFullBackup(memoryCdeStore()))!
    await m.putRound(round('d2', 'd1', { items: [], lost: { g1: 'no-snapshot' }, proposals: [{ ...answered, done: undefined }] }))
    await m.restoreFullBackup(blob, memoryCdeStore())
    expect(await m.getRound('d2')).toMatchObject({ items: [], renamed: { g1: 'h1' }, lost: { g3: 'not-recognised' }, proposals: [{ done: { what: 'kept' } }] })
  })
  it('touched or without room for the rounds: the decisions are there, and it says how many are missing', async () => {
    const log = await work(), { blob } = (await m.makeFullBackup(memoryCdeStore()))!, zip = unzipSync(new Uint8Array(await blob.arrayBuffer()))
    zip['rounds/d1.gz'] = strToU8('not a gzip'); zip['rounds/d2.gz'] = gzipSync(strToU8('{"v":1,"items":{}}')); zip['rounds/..%2Fx.gz'] = zip['rounds/d1.gz']; zip['clashes/d2.gz'] = gzipSync(strToU8('[]')); zip['shots/d2%2Fi%2Fz'] = strToU8('javascript:alert(1)')
    wipe()
    expect(await m.restoreFullBackup(new Blob([zipSync(zip) as BlobPart]), memoryCdeStore())).toMatchObject({ ok: true, missing: 2 })
    expect([await m.decisionsOf('p'), await m.getRound('d1'), await m.loadClashRun('d2'), await m.getShots(['d2/i/z'])]).toEqual([log, null, null, {}])
    wipe(); fullStores.add('rounds')
    const r = await m.restoreFullBackup(blob, memoryCdeStore())
    expect([r.ok, (await m.decisionsOf('p')).length]).toEqual([false, 3])
  })
})

it('the same rule decided in two disciplines a moment apart is not the same thing decided twice', async () => {
  const { atOnce } = await import('./review'), at = (s: number): string => `2026-12-24T10:00:${String(s).padStart(2, '0')}.000Z`
  const line = (id: string, stream: string, s: number, o: Partial<Decision> = {}): Decision => ({ ...draft({ stream, prints: [print(1)] }), v: 1, id, at: at(s), ...o }) as Decision
  const a = line('a', 'A', 1), s = line('s', 'S', 5, { why: 'Other' }), twice = line('b', 'A', 9, { by: 'Luis' })
  expect(atOnce(a, [a, s])).toEqual([]); expect(atOnce(a, [a, s, twice]).map((x) => x.id)).toEqual(['b'])
})
