// One search is of all the models it crossed: whoever opens the review of another of them reads it too.
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import type { Delivery, Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'

/** Where the models are moved to today, by version. */
const site = vi.hoisted(() => ({ on: false, signs: new Map<string, string>() }))
vi.mock('../../evidence/flag', () => ({ isSiteOn: () => site.on }))
vi.mock('../../evidence/seats', async (real) => ({ ...await real<object>(), signsNow: async () => site.signs }))

let open: typeof import('./open'), store: typeof import('../round-clash/store')
beforeAll(async () => { await installBrowser({ validator: async () => ({}), ids: async () => ({}) }); open = await import('./open'); store = await import('../round-clash/store') }, 60_000)
beforeEach(() => { clearDbs(); storage.clear(); site.on = false; site.signs = new Map() })

const dl = (stream: string, v: number): Delivery => ({ id: `${stream}${v}`, stream, label: `v${v}`, at: `2026-12-0${v}T08:00:00.000Z`, fileName: `${stream}${v}.ifc`, checkKey: 'k', byRule: {}, total: 0 }) as unknown as Delivery
const P = (...d: Delivery[]): Project => ({ id: 'p', name: 'P', deliveries: d }) as unknown as Project
const side = (id: string) => ({ deliveryId: id, stream: id[0], label: `v${id[1]}`, fileName: `${id}.ifc` })
const run = (id: string, sides: string[], off: string[] = []): ClashRun => ({ v: 1, id, projectId: 'p', at: '', sides: sides.map(side), clashes: [], total: 0, causes: [], notChecked: off.map((x) => ({ side: side(x), why: 'too-big' as const })), noShape: 0, tolerance: 0.01, ms: 1 })
const ALL = P(dl('A', 1), dl('S', 1), dl('A', 2), dl('S', 2))

it('asked for from Structure, it is known in Architecture, and not once one of the two has changed', async () => {
  await store.keepClashRun(run('S2', ['A2'], ['S2']))
  expect((await open.runOf(ALL, 'A2'))?.id).toBe('S2')
  // A1 was never crossed with anything: the search of S2 has A2 in it, and says nothing of A1.
  expect(await open.runOf(ALL, 'A1')).toBeNull()
  expect(await open.runOf(P(...ALL.deliveries, dl('S', 3)), 'A2')).toBeNull()
})
it('an old version still has the search it was part of, though a newer one replaced it', async () => {
  await store.keepClashRun({ ...run('A1', ['A1', 'S1']), at: '1' }); await store.keepClashRun({ ...run('A2', ['A2', 'S1']), at: '2' }); await store.keepClashRun({ ...run('S2', ['A2', 'S2']), at: '3' })
  expect((await open.runOf(ALL, 'S1'))?.id).toBe('A2')
})
it('who was affected goes with the version it was measured against', async () => {
  await store.keepClashRun({ ...run('A2', ['A2', 'S2']), affected: [{ d: 0, from: side('A1'), items: [], total: 0, counts: [], changed: 0 }] })
  expect((await open.runOf(ALL, 'A2'))?.affected).toHaveLength(1)
  expect((await open.runOf(P(...ALL.deliveries.filter((d) => d.id !== 'A1')), 'A2'))?.affected).toEqual([])
})
it('its own, when it is as good', async () => {
  await store.keepClashRun(run('S2', ['A2', 'S2'])); await store.keepClashRun(run('A2', ['A2', 'S2']))
  expect((await open.runOf(ALL, 'A2'))?.id).toBe('A2')
  // Its own is of before S2 arrived, and there is one with everything.
  await store.keepClashRun(run('A2', ['A2', 'S1']))
  expect((await open.runOf(ALL, 'A2'))?.id).toBe('S2')
})
it('the one before may have been asked for from the other, and it never has a version newer than the ones of now', async () => {
  await store.keepClashRun(run('S1', ['A1', 'S1']))
  expect((await open.runBefore(ALL, run('A2', ['A2', 'S2'])))?.id).toBe('S1')
  await store.keepClashRun(run('S2', ['A1', 'S2'])); await store.dropClashRuns(['S1'])
  expect(await open.runBefore(ALL, run('A2', ['A2', 'S1']))).toBeNull()
})
it('a version that was deleted: what was searched with it, before this one came, is still what there was before', async () => {
  const at = (s: string, i: number): ReturnType<typeof dl> => ({ ...dl(s, i), at: `2026-12-0${i * 2}` }), left = P(at('S', 1), at('S', 2), at('A', 2))
  await store.keepClashRun({ ...run('S1', ['A1', 'S1']), at: '2026-12-03' }); expect((await open.runBefore(left, run('S2', ['A2', 'S2'])))?.id).toBe('S1')
  // Searched after it came: the one that is gone may have been newer.
  await store.keepClashRun({ ...run('S1', ['A9', 'S1']), at: '2026-12-08' }); expect(await open.runBefore(left, run('S2', ['A2', 'S2']))).toBeNull()
})

it('what came with a version is still new in it when another discipline sends one', async () => {
  const cross = (g: string) => ({ a: { d: 0, g, n: '', c: 'IFCWALL' }, b: { d: 1, g: 'b', n: '', c: 'IFCBEAM' }, kind: 'hard' as const, depth: 0.1, at: [0, 0, 0] as [number, number, number] })
  const searched = (id: string, sides: string[], at: string, l: string[]): ClashRun => ({ ...run(id, sides), at, clashes: l.map(cross), total: l.length, causes: [{ id: 'c', kind: 'same-pair', clashes: l.map((_, k) => k), classes: ['', ''], storeys: [], params: {}, show: 0 }] } as unknown as ClashRun)
  const seen = { files: new Map(['A', 'S'].map((s) => [s, { times: new Map(['old', 'new', 'later', 'b'].map((g) => [g, 1])), noShape: new Set<string>() }])), normal: new Set<string>() }
  await store.keepClashRun(searched('A1', ['A1', 'S1'], '2026-12-01', ['old']), seen); await store.keepClashRun(searched('A2', ['A2', 'S1'], '2026-12-02', ['old', 'new']), seen)
  expect((await open.trendOf(ALL, (await open.runOf(P(dl('A', 1), dl('S', 1), dl('A', 2)), 'A2'))!, 'A2')).now.map((x) => x.state)).toEqual(['same', 'new'])
  await store.keepClashRun(searched('S2', ['A2', 'S2'], '2026-12-03', ['old', 'new']), seen)
  const last = (await open.runOf(ALL, 'A2'))!; expect(last.id).toBe('S2')
  // Read from Architecture, against its v1; from Structure, against its own: that wall was there already.
  const [a, s] = [await open.trendOf(ALL, last, 'A2'), await open.trendOf(ALL, last, 'S2')]
  expect([a.now.map((x) => x.state), a.against?.label]).toEqual([['same', 'new'], 'v1']); expect(s.now.map((x) => x.state)).toEqual(['same', 'same'])
  // The pipes have only their first version: nothing was "there before" it, nor is new since.
  const three = P(...ALL.deliveries, dl('M', 1)), whole = { ...last, sides: [...last.sides, side('M1')] }
  expect((await open.trendOf(three, whole, 'M1')).now.map((x) => x.why)).toEqual(['first-run', 'first-run'])
})

describe('a placement that is taken off', () => {
  const AT = { dx: 9.6, dy: -13.5, dz: 0, turnDeg: 12, pivot: [-69, -39] as [number, number] }, two = P(dl('A', 1), dl('S', 1))
  const crossing = (over: Partial<ClashRun> = {}): ClashRun => ({ ...run('A1', ['A1', 'S1']), clashes: [{ a: { d: 0, g: 'w', n: '', c: 'IFCWALL' }, b: { d: 1, g: 'b', n: '', c: 'IFCWALL' }, kind: 'hard', depth: 0.19, at: [0, 0, 0] }], total: 1, causes: [{ id: 'c', kind: 'single', clashes: [0], classes: ['IFCWALL', 'IFCWALL'], storeys: [], params: {}, show: 0 }], seats: [{ ok: true, say: 'fits' }, { ok: true, say: 'fits', p: AT }], ...over })
  const saved = { guid: 'i', n: 3, title: 't', assignee: '', suggest: 'resolve', left: 0, of: 1, gone: 0, unknown: 0, now: [], before: [], clash: { with: { A: 'A1', S: 'S1' } } }
  const start = async (): Promise<string> => {
    const { signOf } = await import('../../evidence/positions'), { putRound } = await import('../round/store')
    site.on = true; storage.setItem('ifc:workspace-projects:v1', JSON.stringify({ version: 1, projects: [{ ...two, client: '', discipline: '', created: '', updated: '', deliveries: two.deliveries.map((d) => ({ ...d, size: 1, sha256: d.id, score: 90, errors: 0, warnings: 0, newIssues: 0, fixedIssues: 0 })) }] }))
    await store.keepClashRun(crossing())
    for (const [id, stream] of [['A1', 'A'], ['S1', 'S']]) await putRound({ v: 1, id, projectId: 'p', fromId: null, stream, at: '', items: [], counts: { new: 0, same: 0, fixed: 0, gone: 0, unknown: 0 }, model: { failure: 'first', changes: [], guidRegenerated: false }, proposals: id === 'A1' ? [saved] : [], renamed: {}, gone: [], cut: false } as never)
    return signOf(AT)
  }
  const asked = async (id: string) => { const o = await open.openReview('p', id); if (!o.ok) throw new Error(o.why); const { lookOver } = await import('./review'), { items, checked } = lookOver(o.input); return { asks: items.map((x) => x.id), clashes: checked.clashes, sure: checked.sure } }
  it('with it on, what crosses is asked about; once it is off, it is of before in the two, and nobody is asked', async () => {
    site.signs = new Map([['S1', await start()]])
    expect((await open.runOf(two, 'A1'))?.elsewhere).toBeUndefined(); expect((await asked('A1')).asks).toEqual(['cause:c']); expect((await open.roundNow(two, 'A1'))?.proposals).toHaveLength(1)
    site.signs = new Map()
    for (const id of ['A1', 'S1']) {
      // Structure never asked for a search, and that is not that nobody has looked.
      expect(await open.runOf(two, id)).toMatchObject({ id: 'A1', elsewhere: true })
      expect(await asked(id)).toMatchObject({ asks: [], clashes: { state: 'not-searched', elsewhere: true, now: 0 }, sure: false })
    }
    // How they sit today is known: that one is out is said, and not only that the search is of before.
    const seats = new Map([['A1', { ok: true, say: 'fits' }], ['S1', { ok: false, say: 'moved', by: 3, withId: 'A1' }]]); site.signs = Object.assign(new Map(), { seats }) as never
    const { readClashes } = await import('../../../components/workspace/sections/round/reads'), found = await open.runOf(two, 'A1')
    expect(found).toMatchObject({ elsewhere: true, today: [{ ok: true, say: 'fits' }, { ok: false, say: 'moved', by: 3, with: 0 }] })
    expect(readClashes(two, [found])).toMatchObject({ state: 'old', elsewhere: true, seats: { seats: [{ ok: true }, { say: 'moved' }] } })
    site.signs = new Map(); expect(readClashes(two, [await open.runOf(two, 'A1')]).seats).toBeUndefined()
    // What that search said of an issue neither.
    expect((await open.roundNow(two, 'A1'))?.proposals).toEqual([])
  })
  it('the other one has a new version: that is another thing, and it is asked about as before', async () => {
    await start(); const more = P(dl('A', 1), dl('S', 1), dl('S', 2))
    expect((await open.runOf(more, 'A1'))?.elsewhere).toBeUndefined()
  })
})
