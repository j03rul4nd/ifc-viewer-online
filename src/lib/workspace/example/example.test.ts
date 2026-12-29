// @vitest-environment node
// The example goes through the real engines, and leaving it leaves nothing: the
// browser is compared, store by store, with how it was before.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, engines, rowsOf, storage } from '../round/test-kit'
import { reviewOf } from '../decide/review'
import { loadClashRun } from '../round-clash/store'
import { install } from '../decide/truth/kit'
import { airIfc, houseIfc, partsOf } from './house'

type Mods = typeof import('./example') & Pick<typeof import('../round/store'), 'getRound'> & Pick<typeof import('../projects/store'), 'loadProjects' | 'changeProjects'> & Pick<typeof import('../issues/store'), 'allIssues' | 'changeIssues'> & Pick<typeof import('../issues/model'), 'newIssue'> & Pick<typeof import('../quick-access'), 'recordVisit' | 'toggleFavourite'> & Pick<typeof import('../work/store'), 'saveWork' | 'loadWork'> & Pick<typeof import('../work/model'), 'createWork'> & Pick<typeof import('../round/prepare'), 'openFile' | 'prepareRound'> & Pick<typeof import('../decide/log'), 'decide'> & Pick<typeof import('../decide/print'), 'printsOf'>
let m: Mods
beforeAll(async () => {
  await install()
  m = { ...await import('./example'), ...await import('../round/store'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../issues/model'), ...await import('../quick-access'), ...await import('../work/store'), ...await import('../work/model'), ...await import('../round/prepare'), ...await import('../decide/log'), ...await import('../decide/print') }
}, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); m.changeProjects(() => []); storage.clear(); engines.started = []; engines.fail = {}; engines.hold = null })

const WORDS = { name: 'Example: small house', material: 'Walls without a material', unnamed: 'Elements without a name' }
const STORES: Array<[string, string]> = [['ifc-workspace-cde', 'blobs'], ['ifc-workspace-projects', 'issues'], ['ifc-workspace-rounds', 'rounds'], ['ifc-workspace-rounds', 'snapshots'], ['ifc-workspace-rounds', 'shots'], ['ifc-workspace-issues', 'issues'], ['ifc-workspace-issues', 'pictures'], ['ifc-workspace-issues', 'meta'], ['ifc-workspace-round-clash', 'runs'], ['ifc-workspace-decisions', 'decisions']]
const KEYS = ['ifc:workspace-projects:v1', 'ifc:workspace-cde:v1', 'ifc:workspace-work:v1', 'ifc-ws-quick:recents', 'ifc-ws-quick:counts', 'ifc-ws-quick:favourites', 'ifc:workspace-rounds-seen', 'ifc:workspace-gate-log:v1', 'ifc:workspace-file-scenes:v1']
/** An empty list and no list are the same to a person. The copies of the lists (../keep) say what the lists say. */
const all = (): unknown => ({ dbs: STORES.map(([db, os]) => [os, [...rowsOf(db, os)].filter(([k, v]) => !(k === 'last' && v === 0) && !String(k).startsWith('#kept:')).map(([k]) => k)]), last: rowsOf('ifc-workspace-issues', 'meta').get('last') || 0, keys: KEYS.map((k) => { const t = storage.getItem(k) ?? ''; return [k, /^(|\[\]|\{\}|\{"v":1,"\w+":\[\]\}|\{"nodes":\{\}\})$/.test(t) ? null : JSON.parse(t)] }) })

describe('the house', () => {
  it('is light, and the same every time', () => {
    for (const v of [1, 2] as const) { expect(houseIfc(v).length).toBeLessThan(40_000); expect(houseIfc(v)).toBe(houseIfc(v)); expect(houseIfc(v)).toMatch(/^ISO-10303-21;/) }
    expect(airIfc().length).toBeLessThan(15_000)
    expect(new Set(partsOf(2).map((p) => p.key)).size).toBe(partsOf(2).length)
  })
})

describe('the example', () => {
  it('goes the way of any version, with things fixed, new, gone, the same and back', async () => {
    const steps: number[] = [], made = await m.addExample(WORDS, { onStep: (n) => steps.push(n) })
    const [p] = m.loadProjects(), r = (await m.getRound(made!.deliveryId))!
    expect(p).toMatchObject({ name: WORDS.name, example: true, deliveries: [{ label: 'v1' }, { label: 'v1', stream: 'M' }, { label: 'v2' }] })
    // Its wall was moved, and goes through a duct that was clear of it.
    const was = (await loadClashRun(p.deliveries[1].id))!, run = (await loadClashRun(made!.deliveryId))!; expect([was.total, run.total, run.clashes.map((x) => [x.a.n, x.b.n].sort()), run.notChecked]).toEqual([0, 1, [['K-01', 'W-05']], []])
    expect((await m.getRound(p.deliveries[1].id))!.items.map((x) => x.rule)).toEqual([])
    expect(r.model.failure).toBeNull()
    expect(r.counts).toEqual({ new: 2, same: 3, fixed: 6, gone: 1, unknown: 0 })
    expect(r.proposals.map((x) => [x.title, x.suggest, x.done])).toEqual([[WORDS.material, 'resolve', undefined], [WORDS.unnamed, 'reopen', undefined]])
    // The first thing it asks is one that anybody understands: a duct in a wall, before a name that is missing once more.
    const items = reviewOf({ project: p, delivery: p.deliveries[2], round: r, clashes: run, trend: null, issues: await m.allIssues(), decisions: [] } as unknown as Parameters<typeof reviewOf>[0])
    expect(items.map((x) => [x.about, x.group]).slice(0, 2)).toEqual([['cause', expect.anything()], ['issue', 'back']])
    // The checks a person would see first are not noise about the file itself.
    expect(r.items.filter((x) => !x.el)).toEqual([])
    expect(steps[steps.length - 1]).toBeGreaterThan(90)
    // Asked for twice, it is the same one.
    expect((await m.addExample(WORDS))?.deliveryId).toBe(made!.deliveryId)
  }, 120_000)

  it('leaves the browser as it was, with work of the person in it', async () => {
    await m.changeIssues((l, next) => ({ issues: [...l, m.newIssue({ title: 'Mine' }, next(), 'me')!] }))
    m.recordVisit({ kind: 'section', id: 'files', label: 'Files' })
    const mine = await m.openFile(new File([houseIfc(1)], 'MINE-A-0001_v1.ifc'))
    await m.prepareRound({ opened: mine, to: { newProject: { name: 'Mine', check: { kind: 'profile', id: 'basic' } } }, by: 'me', droppedAt: Date.now() })
    const [work] = m.createWork([], { title: 'My task', author: 'me' }); m.saveWork(work)
    const before = structuredClone(all())

    const made = (await m.addExample(WORDS))!, p = m.loadProjects().find((x) => x.id === made.projectId)!
    m.recordVisit({ kind: 'project', id: p.id, label: p.name }); m.toggleFavourite({ kind: 'file', id: p.deliveries[0].fileId!, label: 'x' })
    m.saveWork(m.createWork(work, { title: 'Of the example', author: 'me', projectId: p.id })[0])
    storage.setItem('ifc:workspace-rounds-seen', JSON.stringify([made.deliveryId]))
    const d = p.deliveries.find((x) => x.id === made.deliveryId)!, r = (await m.getRound(d.id))!
    expect(await m.decide([{ projectId: p.id, stream: '', deliveryId: d.id, label: d.label, by: 'me', what: 'accept', why: 'Agreed', prints: m.printsOf(r.items).slice(0, 1) }])).toHaveLength(1)
    expect(all()).not.toEqual(before)

    expect(await m.removeExample()).toBe(true)
    // What a person wrote about it stays, without a project that is not there.
    const left = m.loadWork()!; expect(left.map((x) => [x.title, x.projectId, x.links ?? []]).sort()).toEqual([['My task', undefined, []], ['Of the example', undefined, []]])
    m.saveWork(left.filter((x) => x.title === 'My task'))
    const after = all() as { keys: unknown }
    expect(after).toEqual(before)
    expect(JSON.stringify(after.keys)).not.toContain(p.id)
    // The next issue of the person takes the number after theirs.
    await m.changeIssues((l, next) => ({ issues: [...l, m.newIssue({ title: 'Second' }, next(), 'me')!] }))
    expect((await m.allIssues()).map((i) => i.n)).toEqual([1, 2])
  }, 120_000)

  it('stopped or broken half way, nothing is left', async () => {
    const before = structuredClone(all()), ctl = new AbortController()
    expect(await m.addExample(WORDS, { signal: ctl.signal, onStep: (n) => { if (n > 60) ctl.abort() } })).toBeNull()
    expect(all()).toEqual(before)
  }, 120_000)

  it('no file of the person is offered a place in it', async () => {
    await m.addExample(WORDS)
    const { proposal } = await m.openFile(new File([houseIfc(2)], 'IVO-H1-ZZ-XX-M3-A-0001_v3.ifc'))
    expect(proposal.kind).toBe('new')
  }, 120_000)
})
