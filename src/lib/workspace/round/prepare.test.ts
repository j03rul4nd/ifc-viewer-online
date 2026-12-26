// @vitest-environment node
// From the drop to the round with the real engines: the validator, web-ifc and
// the stores, on the revision fixtures. What it must never do: leave something
// behind, save twice, or call fixed what was cut, deleted or not looked at.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { ROUND_STATES } from './types'
import { clearDbs, engines, fullStores, installBrowser, rowsOf, storage } from './test-kit'

vi.mock('web-ifc', async (orig) => {
  const m = await orig<typeof import('web-ifc')>()
  class IfcAPI extends m.IfcAPI { SetWasmPath(): void { /* Node default */ } }
  return { ...m, IfcAPI }
})

type Mods = typeof import('./prepare') & typeof import('./store') & Pick<typeof import('../projects/store'), 'loadProjects' | 'changeProjects' | 'getFindings' | 'putIssues'> & Pick<typeof import('../issues/store'), 'allIssues' | 'changeIssues'> & Pick<typeof import('../projects/deliver'), 'deliver'>
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: () => import('../../../workers/validator.worker'), ids: () => import('../../../workers/ids.worker') })
  m = { ...await import('./prepare'), ...await import('./store'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../projects/deliver') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.started = []; engines.fail = {}; engines.hold = null })

const text = (id: string, which: 'a' | 'b'): string => readFileSync(join(process.cwd(), 'tests/fixtures/revision', id, `${which}.ifc`), 'latin1')
const file = (t: string, name: string): File => new File([Buffer.from(t, 'latin1')], name)
const CHECK = { kind: 'profile' as const, id: 'quality' }
const A = text('F2', 'a'), B = text('F2', 'b'), WALL = '3CRjRC0nPVKgXvAR3Evmu0'
/** The wall that moves in F2 has no name in one version. */
const noName = (t: string, g = WALL): string => t.replace(new RegExp(`('${g.replace(/\$/g, '\\$')}'\\s*,[^,]*,\\s*)'(?:[^']|'')*'`), '$1$')
/** The model without one element: its line and every relation that names it. */
const without = (t: string, g: string): string => {
  const step = new RegExp(`#(\\d+)=IFC\\w+\\('${g.replace(/\$/g, '\\$')}'`).exec(t)![1]
  return t.split('\n').filter((l) => !l.startsWith(`#${step}=`)).map((l) => (/=IFCREL/.test(l) ? l.replace(new RegExp(`,#${step}(?=[,)])`), '').replace(new RegExp(`\\(#${step},`), '(') : l)).join('\n')
}
const dropOn = async (t: string, name: string, to?: { projectId: string; stream: string }, more: Partial<Parameters<Mods['prepareRound']>[0]> = {}): Promise<Awaited<ReturnType<Mods['prepareRound']>>> => {
  const droppedAt = Date.now(), opened = await m.openFile(file(t, name))
  return m.prepareRound({ opened, to: to ?? { newProject: { name: 'Hall', check: CHECK } }, by: 'me', droppedAt, ...more })
}
const ok = (r: Awaited<ReturnType<Mods['prepareRound']>>) => { if (!r.ok) throw new Error(r.why); return r }
const nameless = (r: import('./types').Round, s: string): string[] => r.items.filter((i) => i.rule === 'RULE_EMPTY_NAME' && i.state === s).map((i) => i.el!.g)
const nothing = async (): Promise<void> => {
  expect(m.loadProjects()).toEqual([])
  expect(Object.keys(JSON.parse(storage.getItem('ifc:workspace-cde:v1') ?? '{"nodes":{}}').nodes)).toEqual([])
  for (const [db, os] of [['ifc-workspace-cde', 'blobs'], ['ifc-workspace-projects', 'issues'], ['ifc-workspace-rounds', 'rounds'], ['ifc-workspace-rounds', 'snapshots']]) expect([os, [...rowsOf(db, os).keys()].filter((k) => !String(k).startsWith('#kept:'))]).toEqual([os, []])
}

describe('the drop', () => {
  it('makes the project with its first version: problems found, nothing compared', async () => {
    const steps = new Set<string>()
    const r = ok(await dropOn(noName(A), 'hall_v1.ifc', undefined, { onStep: (s) => steps.add(s) }))
    expect(r.round).toMatchObject({ id: r.delivery.id, fromId: null, stream: '', model: { failure: 'first' } })
    expect(r.round.counts).toEqual({ new: r.round.items.length, same: 0, fixed: 0, gone: 0, unknown: 0 })
    expect([nameless(r.round, 'new'), r.kept, r.delivery.label, r.delivery.gid?.length]).toEqual([[WALL], true, 'v1', 22])
    expect(m.loadProjects()).toMatchObject([{ name: 'Hall', deliveries: [{ id: r.delivery.id, newIssues: r.delivery.total, fixedIssues: 0 }] }])
    expect(await m.getRound(r.delivery.id)).toEqual(r.round)
    expect((await m.getSnapshot(r.delivery.id))?.elements.length).toBeGreaterThan(10)
    expect([...steps].sort()).toEqual(['compare', 'model', 'rules'])
    expect(r.round.timings).toMatchObject({ total: expect.any(Number), check: expect.any(Number), snapshot: expect.any(Number), compare: expect.any(Number) })
  })
  it('the next version is recognised, compared with the snapshot kept, and says what moved', async () => {
    const one = ok(await dropOn(noName(A), 'hall_v1.ifc'))
    engines.started = []
    const opened = await m.openFile(file(B, 'hall_v2.ifc'))
    expect(opened.proposal).toMatchObject({ kind: 'sure', pick: { projectId: one.projectId, stream: '', newStream: false, label: 'v2', afterId: one.delivery.id } })
    const two = ok(await m.prepareRound({ opened, to: { projectId: one.projectId, stream: '' }, by: 'me', droppedAt: Date.now() }))
    // One snapshot: the version before is not read again.
    expect(engines.started.filter((k) => k === 'snapshot')).toEqual(['snapshot'])
    expect(two.round).toMatchObject({ fromId: one.delivery.id, model: { failure: null, byKind: { moved: 1 }, overlap: 1 } })
    expect(nameless(two.round, 'fixed')).toEqual([WALL])
    expect(two.delivery).toMatchObject({ label: 'v2', newIssues: 0, fixedIssues: 1 })
    expect(ROUND_STATES.reduce((n, s) => n + two.round.counts[s], 0)).toBe(two.round.items.length)
    // Dropped again: nothing new is made.
    expect((await m.openFile(file(B, 'other.ifc'))).proposal).toMatchObject({ kind: 'twin', deliveryId: two.delivery.id })
    expect(await dropOn(B, 'other.ifc', { projectId: one.projectId, stream: '' })).toMatchObject({ ok: false, why: 'twin', label: 'v2', deliveryId: two.delivery.id })
  })
  it('keeps a structure apart from the architecture it arrives after', async () => {
    const one = ok(await dropOn(A, 'hall_ARQ_v1.ifc'))
    const s = ok(await dropOn(text('F5', 'b'), 'hall_EST_v1.ifc', { projectId: one.projectId, stream: 'S' }))
    expect([s.delivery.label, s.delivery.stream, s.round.stream, s.round.fromId, s.round.model.failure]).toEqual(['v1', 'S', 'S', null, 'first'])
  })
})

describe('refused at the door', () => {
  it('a file cut short, before anything is worked out', async () => {
    const e = await m.openFile(file(A.slice(0, Math.floor(A.length * 0.6)), 'cut.ifc')).catch((x: unknown) => x)
    expect(e).toBeInstanceOf(m.DamagedIfcError)
    expect(e).toBeInstanceOf(m.NotIfcError)
    expect(engines.started).toEqual([])
  })
  it('something that is not an IFC', async () => {
    const e = await m.openFile(file('hello', 'x.ifc')).catch((x: unknown) => x)
    expect([e instanceof m.NotIfcError, e instanceof m.DamagedIfcError]).toEqual([true, false])
  })
})

describe('stopping leaves nothing', () => {
  for (const at of ['rules', 'model', 'compare'] as const) it(`at "${at}"`, async () => {
    const c = new AbortController()
    expect(await dropOn(A, 'hall.ifc', undefined, { signal: c.signal, onStep: (s) => { if (s === at) c.abort() } })).toEqual({ ok: false, why: 'stopped' })
    await nothing()
  })
  it('before it starts', async () => {
    const c = new AbortController(), opened = await m.openFile(file(A, 'a.ifc'))
    c.abort()
    expect(await m.prepareRound({ opened, to: { newProject: { name: 'Hall', check: CHECK } }, by: '', droppedAt: Date.now(), signal: c.signal })).toEqual({ ok: false, why: 'stopped' })
    expect(engines.started).toEqual([])
    await expect(m.openFile(file(A, 'a.ifc'), c.signal)).rejects.toMatchObject({ name: 'AbortError' })
  })
})

describe('when it does not fit', () => {
  it('no room for the project: says so and leaves nothing', async () => {
    const opened = await m.openFile(file(A, 'a.ifc'))
    let calls = 0
    const set = storage.setItem
    storage.setItem = (k, v) => { if (k === 'ifc:workspace-projects:v1') { calls++; throw new Error('QuotaExceededError') } set(k, v) }
    try { expect(await m.prepareRound({ opened, to: { newProject: { name: 'Hall', check: CHECK } }, by: '', droppedAt: Date.now() })).toEqual({ ok: false, why: 'no-room' }) } finally { storage.setItem = set }
    expect(calls).toBe(1)
    await nothing()
  })
  it('no room for the file: the check is kept and it says the file is not', async () => {
    fullStores.add('blobs')
    const r = ok(await dropOn(A, 'a.ifc'))
    expect([r.kept, r.delivery.fileId, m.loadProjects()[0].deliveries.length]).toEqual([false, undefined, 1])
    expect(JSON.parse(storage.getItem('ifc:workspace-cde:v1') ?? '{"nodes":{}}').nodes).toEqual({})
  })
  it('a model that does not fit in memory is delivered without the comparison, and what is missing is said', async () => {
    const one = ok(await dropOn(noName(A), 'hall_v1.ifc'))
    engines.fail.snapshot = 'out-of-memory: abort()'
    const two = ok(await dropOn(B, 'hall_v2.ifc', { projectId: one.projectId, stream: '' }))
    expect(two.round.model).toMatchObject({ failure: 'too-big', changes: [] })
    // It is not in the list any more, but whether the wall is still there was not seen.
    expect([nameless(two.round, 'fixed'), nameless(two.round, 'gone'), two.round.items.find((i) => i.rule === 'RULE_EMPTY_NAME')]).toMatchObject([[], [], { state: 'unknown', why: 'no-snapshot' }])
    engines.fail = {}
    const again = (await m.makeRound(one.projectId, two.delivery.id))!
    expect([again.model.failure, nameless(again, 'fixed')]).toEqual([null, [WALL]])
  })
  it('a file the geometry engine cannot read says so', async () => {
    engines.fail.snapshot = 'bad file'
    expect(ok(await dropOn(A, 'a.ifc')).round.counts.unknown).toBe(0)
  })
})

describe('two tabs', () => {
  it('the same drop twice makes one delivery', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc')), to = { projectId: one.projectId, stream: '' }
    const both = await Promise.all([dropOn(B, 'hall_v2.ifc', to), dropOn(B, 'hall_v2.ifc', to)])
    expect(both.map((r) => r.ok || r.why).sort()).toEqual([true, 'twin'].sort())
    expect(m.loadProjects()[0].deliveries).toHaveLength(2)
    expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(2)
  })
  it('the same new project twice makes one', async () => {
    const both = await Promise.all([dropOn(A, 'hall_v1.ifc'), dropOn(A, 'hall_v1.ifc')])
    expect(both.map((r) => r.ok || r.why).sort()).toEqual([true, 'twin'].sort())
    expect(m.loadProjects().map((p) => p.deliveries.length)).toEqual([1])
  })
  it('the other tab ends while this one is still being asked: it is the same file, not another project', async () => {
    const droppedAt = Date.now() - 5000, opened = await m.openFile(file(A, 'hall_v1.ifc')), one = ok(await dropOn(A, 'hall_v1.ifc'))
    await new Promise((r) => setTimeout(r, 5))
    const two = await m.prepareRound({ opened, to: { newProject: { name: 'Hall', check: CHECK } }, by: 'me', droppedAt })
    expect(two).toMatchObject({ ok: false, why: 'twin', projectId: one.projectId, deliveryId: one.delivery.id })
    expect(m.loadProjects()).toHaveLength(1)
  })
  it('another version arrives while this one is read: it is compared with that one', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc')), to = { projectId: one.projectId, stream: '' }
    const rs = (await Promise.all([dropOn(B, 'hall_v2.ifc', to), dropOn(text('F3', 'b'), 'hall_v2b.ifc', to)])).map(ok)
    expect(rs.map((r) => r.delivery.label).sort()).toEqual(['v2', 'v3'])
    const [v2, v3] = rs.sort((a, b) => a.delivery.label.localeCompare(b.delivery.label))
    expect(v3.round.fromId).toBe(v2.delivery.id)
    expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(3)
  })
  it('another discipline arrives first from another tab to the empty project: this one is not a version of it', async () => {
    const { createProject } = await import('../projects/model'), [list, p] = createProject([], { name: 'Hall', check: CHECK }); m.changeProjects(() => list); const to = { projectId: p!.id, stream: '', blank: true as const }
    const rs = (await Promise.all([dropOn(A, 'NAVE-ARQ-P01.ifc', to), dropOn(B, 'NAVE-FON-P01.ifc', to)])).map(ok), l = m.loadProjects()[0].deliveries
    expect(l.map((d) => d.label)).toEqual(['v1', 'v1']); expect(new Set(l.map((d) => d.stream ?? '')).size).toBe(2); expect(rs.every((r) => !r.round.fromId)).toBe(true)
    // Of the same discipline, or put there by a person, it is what was said.
    const two = ok(await dropOn(text('F3', 'b'), 'NAVE-FON-P02.ifc', { projectId: p!.id, stream: '' })); expect(two.delivery.stream ?? '').toBe('')
  })
  it('the project is deleted meanwhile', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc'))
    const r = await dropOn(B, 'hall_v2.ifc', { projectId: one.projectId, stream: '' }, { onStep: (s) => { if (s === 'compare') m.changeProjects(() => []) } })
    expect(r).toEqual({ ok: false, why: 'gone' })
    expect(rowsOf('ifc-workspace-cde', 'blobs').size).toBe(1)
  })
})

describe('the issues', () => {
  const start = async (onDelivery?: { open: 'none' | 'errors' | 'all'; assignee: string; days: number | null; sync: boolean }, first = noName(A)) => {
    const one = ok(await dropOn(first, 'hall_v1.ifc', undefined, {}))
    const { fromRule, newIssue } = await import('../issues/model')
    m.changeProjects((l) => l.map((p) => ({ ...p, onDelivery })))
    const p = m.loadProjects()[0], found = (await m.getFindings(one.delivery.id))!
    await m.changeIssues((l, next) => ({ issues: [...l, newIssue({ title: 'Name the wall', ...fromRule(p, one.delivery, 'RULE_EMPTY_NAME', found) }, next(), 'me', '2026-01-01T00:00:00Z')!] }))
    return { projectId: one.projectId, stream: '' }
  }
  it('are only suggested when the project does not ask for more', async () => {
    const two = ok(await dropOn(B, 'hall_v2.ifc', await start()))
    expect(two.round.proposals).toMatchObject([{ title: 'Name the wall', suggest: 'resolve', left: 0, of: 1, gone: 0, unknown: 0, now: [WALL], before: [WALL] }])
    expect((await m.allIssues()).map((i) => i.status)).toEqual(['open'])
  })
  it('with sync the round resolves, says so, and opens it again by itself when the problem is back', async () => {
    const to = await start({ open: 'none', assignee: '', days: null, sync: true })
    const two = ok(await dropOn(B, 'hall_v2.ifc', to))
    expect(two.round.proposals[0].done).toMatchObject({ what: 'resolved', by: 'v2' })
    expect((await m.getRound(two.delivery.id))!.proposals[0].done).toBeTruthy()
    const [i] = await m.allIssues()
    expect([i.status, i.events[i.events.length - 1]]).toMatchObject(['resolved', { what: 'status', to: 'resolved', via: 'round', by: 'v2' }])
    m.changeProjects((l) => l.map((p) => ({ ...p, onDelivery: undefined })))
    const three = ok(await dropOn(noName(A) + '\n', 'hall_v3.ifc', to))
    expect(three.round.proposals).toMatchObject([{ suggest: 'reopen', left: 1, done: { what: 'reopened', by: 'v3' } }])
    expect((await m.allIssues())[0].status).toBe('open')
  })
  it('one deleted is asked about, never resolved, also with sync', async () => {
    const to = await start({ open: 'none', assignee: '', days: null, sync: true })
    const two = ok(await dropOn(without(A, WALL), 'hall_v2.ifc', to))
    expect([nameless(two.round, 'gone'), nameless(two.round, 'fixed'), two.delivery.fixedIssues]).toEqual([[WALL], [], 0])
    expect(two.round.model).toMatchObject({ byKind: { removed: 1 }, notCompared: { unreadable: 0 } })
    expect(two.round.proposals).toMatchObject([{ suggest: 'ask', gone: 1, left: 0 }])
    expect([two.round.proposals[0].done, (await m.allIssues())[0].status]).toEqual([undefined, 'open'])
  })
  it('one deleted two versions ago is still deleted, not impossible to compare', async () => {
    const first = noName(noName(A), '2m8cVCd9TMCOq8D0uvKFoQ'), to = await start(undefined, first)
    const two = ok(await dropOn(without(first, WALL), 'hall_v2.ifc', to))
    // The other one still fails: nothing to decide yet.
    expect(two.round).toMatchObject({ gone: [WALL], proposals: [] })
    // A round kept without that list still says which elements went.
    const { gone: _, ...kept } = (await m.getRound(two.delivery.id))!
    await m.putRound(kept)
    for (const [name, end] of [['hall_v3.ifc', '\n'], ['hall_v4.ifc', '\n\n']]) {
      const later = ok(await dropOn(without(A, WALL) + end, name, to))
      expect(later.round).toMatchObject({ gone: [WALL], proposals: [{ suggest: 'ask', gone: 1, left: 0, unknown: 0, of: 2 }] })
    }
    // Back in the file: it is there again.
    const five = ok(await dropOn(A, 'hall_v5.ifc', to))
    expect(five.round.gone).toBeUndefined()
    expect(five.round.proposals).toMatchObject([{ suggest: 'resolve', gone: 0, unknown: 0 }])
  })
  it('opens one for each rule as before when the project asks, and not again for the same element with a new id', async () => {
    const to = await start({ open: 'all', assignee: 'Ana', days: 3, sync: false }, noName(text('F9', 'a')))
    const map = JSON.parse(readFileSync(join(process.cwd(), 'tests/fixtures/revision/F9/expected.json'), 'utf8')).guidMap as Record<string, string>
    const two = ok(await dropOn(noName(text('F9', 'b'), map[WALL]), 'hall_v2.ifc', to))
    expect(two.round.model.guidRegenerated).toBe(true)
    const list = await m.allIssues(), mine = list.filter((i) => i.origin?.rule === 'RULE_EMPTY_NAME')
    expect(mine.map((i) => i.elements.map((e) => e.g))).toEqual([[WALL]])
    expect(two.round.renamed).toEqual({ [WALL]: map[WALL] })
    expect(list.length).toBe(new Set((await m.getFindings(two.delivery.id))!.map((f) => f.r)).size)
    // Followed one export later, although the issue still has the first id.
    const three = ok(await dropOn(text('F9', 'b'), 'hall_v3.ifc', to))
    expect(three.round.proposals.find((p) => p.guid === mine[0].guid)).toMatchObject({ suggest: 'resolve', now: [map[WALL]] })
    expect(three.round.renamed).toEqual({ [WALL]: map[WALL] })
  })
})

describe('deliveries from before', () => {
  it('makes the round of two deliveries saved without it', async () => {
    const { createProject } = await import('../projects/model')
    m.changeProjects((l) => createProject(l, { name: 'Old', check: CHECK })[0])
    const id = m.loadProjects()[0].id
    for (const [t, n] of [[noName(A), 'hall_v1.ifc'], [B, 'hall_v2.ifc']]) expect((await m.deliver(id, file(t, n), 'me')).ok).toBe(true)
    const [a, b] = m.loadProjects()[0].deliveries
    expect(await m.getRound(b.id)).toBeNull()
    const r = (await m.makeRound(id, b.id))!
    expect([r.fromId, nameless(r, 'fixed'), r.model.byKind.moved]).toEqual([a.id, [WALL], 1])
    // Both snapshots are kept now.
    engines.started = []
    expect((await m.makeRound(id, b.id))!.items).toEqual(r.items)
    expect(engines.started).toEqual([])
    expect((await m.makeRound(id, a.id))!.model.failure).toBe('first')
    expect(await m.makeRound(id, 'nope')).toBeNull()
  })
  it('the file of the version before is not here: what is certain is said, the rest is not', async () => {
    const one = ok(await dropOn(noName(A), 'hall_v1.ifc'))
    await m.dropRounds([one.delivery.id])
    const { localCdeStore } = await import('../cde/store')
    await localCdeStore.deleteBlobs([one.delivery.fileId!])
    const two = ok(await dropOn(B, 'hall_v2.ifc', { projectId: one.projectId, stream: '' }))
    // The wall is seen in the new version, so it is not failing there: that much is known without the old one.
    expect([two.round.model.failure, nameless(two.round, 'fixed')]).toEqual(['no-file', [WALL]])
    expect(two.round.items.filter((i) => i.state === 'gone')).toEqual([])
  })
  it('what was decided stays when it is made again', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc'))
    expect(await m.changeRound(one.delivery.id, (r) => ({ ...r, proposals: [{ guid: 'x', n: 1, title: 't', assignee: '', suggest: 'ask', left: 0, of: 1, gone: 1, unknown: 0, now: [], before: [], done: { what: 'kept', at: '', by: 'me' }, shots: { after: `${r.id}|x` } }] }))).toBe(true)
    expect((await m.makeRound(one.projectId, one.delivery.id))!.proposals).toMatchObject([{ guid: 'x', done: { what: 'kept' } }])
    expect(await m.changeRound('nope', (r) => r)).toBe(false)
  })
})

describe('the store', () => {
  it('drops everything of a delivery, pictures included', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc')), id = one.delivery.id
    expect(await m.putShot(`${id}|x|after`, 'data:image/jpeg;base64,AA')).toBe(true)
    await m.putShot('other|after', 'data:image/jpeg;base64,BB')
    expect(await m.getShots([`${id}|x|after`, 'none'])).toEqual({ [`${id}|x|after`]: 'data:image/jpeg;base64,AA' })
    await m.dropRounds([id])
    expect([await m.getRound(id), await m.getSnapshot(id), await m.getShots([`${id}|x|after`, 'other|after'])]).toEqual([null, null, { 'other|after': 'data:image/jpeg;base64,BB' }])
    expect(rowsOf('ifc-workspace-rounds', 'snapshots').size).toBe(0)
  })
  it('a full disk is a false, not a silence', async () => {
    const one = ok(await dropOn(A, 'hall_v1.ifc'))
    fullStores.add('rounds'); fullStores.add('snapshots')
    expect([await m.putRound(one.round), await m.putSnapshot('d', (await m.getSnapshot(one.delivery.id))!)]).toEqual([false, false])
    expect(await m.getRound(one.delivery.id)).toEqual(one.round)
  })
})
