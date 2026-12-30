// @vitest-environment node
// A number that two people see and that each computer could work out by itself:
// whoever works it out leaves it for the other, and both say the same.
import { beforeAll, describe, expect, it, vi } from 'vitest'
import type { CheckedFile, Delivery, ProjectCheck, StoredIssue } from '../projects/model'
import type { Round } from '../round/types'
import type { ClashRun } from '../round-clash/types'
import { computer, during, on, pass, seed, server, type Computer } from './two.test-kit'

vi.mock('../../cloud/paid-client', () => ({ paidApi: (globalThis as never as { twoComputers: { paidApi: object } }).twoComputers.paidApi, paidApiBase: () => '', devSession: () => null }))
vi.mock('../live/socket', () => (globalThis as never as { twoComputers: { socket: object } }).twoComputers.socket)

let ana: Computer, bruno: Computer, P = '', V1 = '', V2 = ''
const OLD: ProjectCheck = { kind: 'profile', id: 'basic' }, NEW: ProjectCheck = { kind: 'ids', name: 'Rules of Inma', xml: '<ids>new</ids>' }, OTHER: ProjectCheck = { kind: 'ids', name: 'Rules of Bruno', xml: '<ids>the other ones</ids>' }
const found = (n: number, r: string): StoredIssue[] => Array.from({ length: n }, (_, k) => ({ r, s: 'error', g: `${r}${k}`.padEnd(22, '0'), c: 'IfcWall', n: `Wall ${k}`, m: 'missing' }))
const checked = (key: string, n: number, sha = 'a'): CheckedFile => ({ fileName: 'a.ifc', size: 1, sha256: sha.repeat(64), score: 100 - n, total: n, errors: n, warnings: 0, byRule: { r: n }, checkKey: key })
const roundOf = (id: string, fromId: string | null, key: string, n: number, at: string): Round => ({ v: 1, id, projectId: P, fromId, checkKey: key, stream: '', at, items: found(n, key).map((f, k) => ({ id: `${key}${k}`, state: 'new', rule: f.r, severity: 'error', m: f.m, el: { g: f.g, n: f.n, c: f.c } })), counts: { new: n }, model: { failure: null, changes: [], byKind: {}, elements: { before: 1, after: 1 }, overlap: 1, guidRegenerated: false, originShift: null, notCompared: {} }, proposals: [], quantities: null, timings: {} } as unknown as Round)
const now = (c: Computer): string => on(c, () => new Date().toISOString())
/** What ../round/recheck and ../round/prepare leave, without the engines. */
const recheck = (c: Computer, id: string, check: ProjectCheck, n: number, slow = 3000): Promise<void> => on(c, async (m) => {
  const key = m.project.checkKey(check), d = m.projects.loadProjects()[0].deliveries.find((x) => x.id === id)!, first = !m.project.previous(m.projects.loadProjects()[0], id)
  const old = await m.projects.getFindings(id); if (old) await m.projects.putIssues(m.project.pastFindings(id, d.checkKey), old)
  await m.projects.putIssues(id, found(n, key))
  m.projects.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((x) => (x.id === id ? m.project.withCheck(x, checked(key, n), new Date().toISOString(), first) : x)) })))
  await new Promise((r) => setTimeout(r, slow))
  await m.rounds.putRound(roundOf(id, first ? null : V1, key, n, new Date().toISOString()))
  m.projects.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((x) => { const { recount: _, ...r } = x; return x.id === id ? { ...r, newIssues: n } : x }) })))
})
const rules = (c: Computer, check: ProjectCheck): void => { on(c, (m) => m.projects.changeProjects((l) => m.project.updateProject(l, P, { check }))) }
interface Says { key: string; total: number; score: number; fresh: number; recount: boolean; was: number; findings: number | null; past: Array<number | null>; round: number | null; ofNow: boolean; note?: string }
const says = (c: Computer, id: string): Promise<Says> => during(on(c, async (m) => {
  const p = m.projects.loadProjects()[0], d = p.deliveries.find((x) => x.id === id)!, r = await m.rounds.getRound(id), n = async (k: string): Promise<number | null> => (await m.projects.getFindings(k))?.length ?? null
  return { key: d.checkKey, total: d.total, score: d.score, fresh: d.newIssues, recount: !!d.recount, was: d.was?.length ?? 0, findings: await n(id), past: await Promise.all((d.was ?? []).map((w) => n(m.project.pastFindings(id, w.checkKey)))), round: r?.items.length ?? null, ofNow: r?.checkKey === d.checkKey, ...(d.note ? { note: d.note } : {}) }
}))
const settle = (ms = 9000): Promise<void> => pass(ms)
/** With nobody doing anything, nothing goes. */
const still = async (): Promise<void> => { const n = server.saves; await pass(20_000); expect(server.saves - n).toBe(0) }

beforeAll(async () => {
  seed(3); ana = await computer('Ana'); bruno = await computer('Bruno')
  await during(on(ana, async (m) => {
    m.projects.changeProjects((l) => m.project.createProject(l, { name: 'Edificio', check: OLD })[0]); P = m.projects.loadProjects()[0].id
    const key = m.project.checkKey(OLD)
    for (const [n, sha] of [[20, 'a'], [16, 'b']] as const) { let d: Delivery | null = null; m.projects.changeProjects((l) => { const [x, y] = m.project.addDelivery(l, P, checked(key, n, sha), null); d = y; return x }); const id = d!.id; if (V1) V2 = id; else V1 = id; await m.projects.putIssues(id, found(n, key)); await m.rounds.putRound(roundOf(id, id === V1 ? null : V1, key, n, new Date().toISOString())) }
  }))
  on(ana, (m) => m.live.startSharing()); on(bruno, (m) => m.live.startSharing()); await pass(2000)
  expect(await during(on(ana, (m) => m.live.shareNow(P, false)))).toBe('fine'); expect(await during(on(bruno, (m) => m.live.bringNow(P)))).toBe('fine'); await pass(2000)
}, 60_000)

describe('what the rules say of a version', () => {
  it('one checks it with the rules of now: the other has the 47, its problems and its round', async () => {
    expect(await says(bruno, V2)).toMatchObject({ total: 16, findings: 16, round: 16 })
    rules(ana, NEW); await settle(); await during(recheck(ana, V2, NEW, 47)); await settle()
    const a = await says(ana, V2), b = await says(bruno, V2)
    expect(a).toMatchObject({ total: 47, score: 53, fresh: 47, recount: false, was: 1, findings: 47, past: [16], round: 47, ofNow: true }); expect(b).toEqual(a); await still()
  })
  it('the other goes back to what it said before, and both say it', async () => {
    await during(on(bruno, async (m) => { const d = m.projects.loadProjects()[0].deliveries.find((x) => x.id === V2)!, k = m.project.pastFindings(V2, d.was![0].checkKey), old = await m.projects.getFindings(k); await m.projects.putIssues(V2, old!); m.projects.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((x) => (x.id === V2 ? m.project.withoutCheck(x) : x)) }))); await m.projects.dropFindings(k); await m.rounds.putRound(roundOf(V2, V1, d.was![0].checkKey, 16, new Date().toISOString())) })); await settle()
    const a = await says(ana, V2); expect(a).toMatchObject({ total: 16, was: 0, findings: 16, round: 16, ofNow: true }); expect(await says(bruno, V2)).toEqual(a); await still()
  })
  it('both check it at once, with any clock: one result, and nothing goes for ever', async () => {
    for (const skew of [0, -600_000, 600_000]) {
      bruno.skew = skew
      await during(Promise.all([recheck(ana, V2, NEW, 47, 2000), recheck(bruno, V2, NEW, 47, 2600)])); await settle(15_000)
      const a = await says(ana, V2); expect(a).toMatchObject({ total: 47, fresh: 47, recount: false, findings: 47, round: 47, ofNow: true }); expect(await says(bruno, V2)).toMatchObject({ ...a }); await still()
      const back = (c: Computer): Promise<unknown> => on(c, async (m) => { const d = m.projects.loadProjects()[0].deliveries.find((x) => x.id === V2)!, k = m.project.pastFindings(V2, d.was![0].checkKey); await m.projects.putIssues(V2, (await m.projects.getFindings(k))!); m.projects.changeProjects((l) => l.map((p) => ({ ...p, deliveries: p.deliveries.map((x) => (x.id === V2 ? m.project.withoutCheck(x) : x)) }))); await m.rounds.putRound(roundOf(V2, V1, d.was![0].checkKey, 16, new Date().toISOString())) })
      await during(back(ana)); await settle(); expect(await says(bruno, V2)).toMatchObject({ total: 16, round: 16 })
    }
    bruno.skew = 0
  }, 60_000)
  it('each one with other rules at the same moment: the rules that stay in the project decide, in both', async () => {
    rules(ana, NEW); rules(bruno, OTHER); await during(Promise.all([recheck(ana, V2, NEW, 47, 100), recheck(bruno, V2, OTHER, 5, 100)])); await settle(15_000)
    const a = await says(ana, V2), check = on(ana, (m) => m.project.checkKey(m.projects.loadProjects()[0].check)); expect(on(bruno, (m) => m.project.checkKey(m.projects.loadProjects()[0].check))).toBe(check)
    expect(a.key).toBe(check); expect(a.findings).toBe(a.total); expect(a.round).toBe(a.total); expect(await says(bruno, V2)).toMatchObject({ key: a.key, total: a.total, findings: a.total, round: a.total, ofNow: true }); await still()
  })
  it('the note of a version', async () => {
    on(bruno, (m) => m.projects.changeProjects((l) => m.project.setDeliveryNote(l, P, V2, 'Sent to the client'))); await settle(); expect((await says(ana, V2)).note).toBe('Sent to the client')
    on(ana, (m) => m.projects.changeProjects((l) => m.project.setDeliveryNote(l, P, V2, 'Not sent yet'))); await settle(); expect((await says(bruno, V2)).note).toBe('Not sent yet'); await still()
  })
})

describe('the clashes, looked for again', () => {
  const run = (n: number, at: string): ClashRun => ({ v: 1, id: V2, projectId: P, at, sides: [{ deliveryId: V1, stream: '' }, { deliveryId: V2, stream: 'M' }], clashes: Array.from({ length: n }, (_, k) => ({ a: { d: 0, g: `a${k}` }, b: { d: 1, g: `b${k}` }, at: [k, 0, 0] })), total: n, causes: n ? [{ clashes: Array.from({ length: n }, (_, k) => k), show: 0, classes: [], storeys: [], params: {} }] : [], notChecked: [], noShape: 0 } as unknown as ClashRun)
  const total = (c: Computer): Promise<number | undefined> => during(on(c, async (m) => (await m.clashes.loadClashRun(V2))?.total))
  it('the last search is the one that both see', async () => {
    const { CLASH_RUN_VERSION } = await import('../round-clash/types')
    const put = (c: Computer, n: number): Promise<unknown> => during(on(c, async (m) => { await m.clashes.keepClashRun({ ...run(n, now(c)), v: CLASH_RUN_VERSION }); m.projects.changeProjects((l) => l.map((p) => ({ ...p, updated: new Date().toISOString() }))) }))
    await put(ana, 9); await settle(); expect(await total(bruno)).toBe(9)
    await put(bruno, 4); await settle(); expect(await total(ana)).toBe(4)
    bruno.skew = -600_000; await put(bruno, 6); await settle(); expect(await total(ana)).toBe(6); expect(await total(bruno)).toBe(6); bruno.skew = 0; await still()
  })
})

describe('what people say, and what is counted from it', () => {
  it('a decision, and taking it back: the same are left in both', async () => {
    const open = (c: Computer): Promise<number> => during(on(c, async (m) => { const l = await m.decide.decisionsOf(P); return l.filter((x) => x.what !== 'undo' && !l.some((y) => y.what === 'undo' && y.of === x.id)).length }))
    const [d] = (await during(on(ana, (m) => m.decide.decide([1, 2].map((k) => ({ projectId: P, stream: '', deliveryId: V2, label: 'v2', by: 'Ana', what: 'accept' as const, why: 'As agreed', prints: [{ k: 'problem' as const, key: `r|g${k}`, rule: 'r', g: `g${k}`, n: 'Wall', c: 'IfcWall', m: 'missing' }] }))))))!
    await settle(); expect(await open(bruno)).toBe(2)
    await during(on(bruno, (m) => m.decide.undoDecision(d.id, 'Bruno'))); await settle(); expect([await open(ana), await open(bruno)]).toEqual([1, 1]); await still()
  })
  it('hours of the same cell written by the two: one figure', async () => {
    const put = (c: Computer, hours: number): Promise<unknown> => during(on(c, (m) => m.hours.book('Ana', c.name, [{ day: '2026-12-22', project: P, thing: '', hours }], { projects: [P], today: '2026-12-27' })))
    const read = (c: Computer): Promise<number[]> => during(on(c, async (m) => m.hours.bookingsOf((await m.rows.placesOf(P)).rows).map((b) => b.hours)))
    for (const skew of [0, -600_000, 600_000]) { bruno.skew = skew; await during(Promise.all([put(ana, 2), put(bruno, 3)])); await settle(15_000); const a = await read(ana); expect(a).toHaveLength(1); expect(await read(bruno)).toEqual(a); await still() }
    bruno.skew = 0
  })
})
