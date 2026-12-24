// @vitest-environment node
// What a search writes: in the issues, and in the rounds of the project.
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import { newIssue, patchIssue, type Issue } from '../issues/model'
import type { Project } from '../projects/model'
import type { Round } from '../round/types'
import type { Seen } from './follow'
import type { ClashRun, ClashSide } from './types'

type Mods = typeof import('./settle') & Pick<typeof import('./store'), 'keepClashRun'> & typeof import('../round/store') & typeof import('../projects/store') & Pick<typeof import('../issues/store'), 'allIssues' | 'changeIssues'> & typeof import('../../../components/workspace/sections/round/decisions')
let m: Mods
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined })
  m = { ...await import('./settle'), keepClashRun: (await import('./store')).keepClashRun, ...await import('../round/store'), ...await import('../projects/store'), ...await import('../issues/store'), ...await import('../../../components/workspace/sections/round/decisions') }
}, 60_000)

const day = (n: number): string => `2026-01-${String(n).padStart(2, '0')}T08:00:00.000Z`
const dl = (stream: string, v: number, at: number) => ({ id: `${stream}${v}`, stream, label: `v${v}`, at: day(at), fileName: `${stream}.ifc`, sha256: 'x', checkKey: 'k', size: 1, score: 1, total: 0, errors: 0, warnings: 0, newIssues: 0, fixedIssues: 0, byRule: {} })
const project = (o: Partial<Project> = {}, extra: ReturnType<typeof dl>[] = []): void => storage.setItem('ifc:workspace-projects:v1', JSON.stringify({ v: 1, projects: [{ id: 'p', name: 'P', client: '', discipline: '', check: { kind: 'profile', id: 'quality' }, minScore: 0, created: day(1), updated: day(1), deliveries: [dl('A', 1, 1), dl('S', 1, 2), dl('A', 2, 5), ...extra], ...o }] }))
const round = (id: string, o: Partial<Round> = {}): Round => ({ v: 1, id, projectId: 'p', fromId: null, stream: id[0], at: '', items: [], counts: {}, proposals: [], model: { changes: [] }, quantities: null, timings: { total: 1 }, ...o }) as unknown as Round
const side = (stream: string, v: number): ClashSide => ({ deliveryId: `${stream}${v}`, stream, label: `v${v}`, fileName: '' })
const el = (d: number, g: string) => ({ d, g, n: '', c: 'IFCBEAM' })
const run = (pairs: Array<[string, string]> = [], o: Partial<ClashRun> = {}): ClashRun => ({ v: 1, id: 'A2', projectId: 'p', at: '', sides: [side('A', 2), side('S', 1)], clashes: pairs.map(([a, b]) => ({ a: el(0, a), b: el(1, b), kind: 'hard', at: [0, 0, 0] })), total: pairs.length, causes: [], notChecked: [], noShape: 0, tolerance: 0.01, ms: 1, ...o })
const seen: Seen = { files: new Map([['A', { times: new Map([['a', 1]]), noShape: new Set<string>() }], ['S', { times: new Map([['s', 1]]), noShape: new Set<string>() }]]), normal: new Set() }
const issue = (): Issue => newIssue({ title: 'x', projectId: 'p', elements: [{ g: 'a' }, { g: 's' }], clash: { cause: 'c', pairs: ['A|a~S|s'], versions: { A: 'A1', S: 'S1' } } }, 1, 'Ana', day(3))!
const lost = (o: Partial<Issue> = {}): Issue => ({ ...newIssue({ title: 'y', projectId: 'p', elements: [{ g: 'a' }, { g: 's' }], lost: [{ pair: 'A|a~S|s', had: 'touch' }, { pair: 'A|a~S|t', had: 'hole' }] }, 1, 'Ana', day(3))!, ...o })
const start = async (i: Issue, o: Partial<Project> = {}, extra: ReturnType<typeof dl>[] = []): Promise<void> => {
  project(o, extra)
  await m.changeIssues(() => ({ issues: [i] }))
  for (const id of ['A1', 'S1', 'A2', ...extra.map((x) => x.id)]) await m.putRound(round(id))
}
const now = async (): Promise<Issue> => (await m.allIssues())[0]
const said = async (id = 'A2') => (await m.getRound(id))!.proposals.map((p) => [p.suggest, p.done?.what])
beforeEach(async () => { clearDbs(); storage.clear(); await m.changeIssues(() => ({ issues: [] })); clearDbs() })

describe('after a search', () => {
  it('an option being tried is not crossed, and does not stop the ones that are official', async () => {
    await start(issue(), {}, [dl('S~oB', 1, 5)]); await m.settleClashes(run(), seen)
    expect(await said()).toEqual([['resolve', undefined]])
  })
  it('the proposal is in the round, the issue waits for a person, and the other rounds know there was a search', async () => {
    await start(issue()); await m.settleClashes(run(), seen)
    expect(await said()).toEqual([['resolve', undefined]]); expect((await now()).status).toBe('open')
    expect((await m.getRound('S1'))!.searched).toEqual({ A: 'A2', S: 'S1' }); expect((await m.getRound('A1'))!.searched).toBeUndefined()
  })
  it('one of the two that had that id was deleted, and the other goes on with it: nobody can say it was fixed', async () => {
    const twice: Seen = { ...seen, files: new Map([...seen.files, ['A', { times: new Map([['a', 2]]), noShape: new Set<string>() }]]) }
    await start(issue(), { onDelivery: { open: 'none', sync: true, assignee: '', days: null } })
    await m.keepClashRun(run([['a', 's']], { id: 'A1', sides: [side('A', 1), side('S', 1)], causes: [{ id: 'c', kind: 'same-pair', clashes: [0], classes: ['', ''], storeys: [], params: {}, show: 0 }] }), twice)
    await m.settleClashes(run(), seen)
    expect(await said()).toEqual([['ask', undefined]]); expect((await now()).status).toBe('open')
    expect((await m.getRound('A2'))!.proposals[0].clash!.why).toEqual({ 'repeated-id': 1 })
  })
  it('it was repeated before the version it was made with, and not in it: it is not in doubt', async () => {
    const twice: Seen = { ...seen, files: new Map([...seen.files, ['A', { times: new Map([['a', 2]]), noShape: new Set<string>() }]]) }, later = issue()
    await start({ ...later, clash: { ...later.clash!, versions: { A: 'A2', S: 'S1' } } }, {}, [dl('A', 3, 7)])
    await m.keepClashRun(run([['a', 's']], { id: 'A1', sides: [side('A', 1), side('S', 1)], causes: [{ id: 'c', kind: 'same-pair', clashes: [0], classes: ['', ''], storeys: [], params: {}, show: 0 }] }), twice)
    await m.settleClashes(run([], { id: 'A3', sides: [side('A', 3), side('S', 1)] }), seen)
    expect(await said('A3')).toEqual([['resolve', undefined]])
  })
  it('a person takes it as fixed and takes it back: the same as any other issue', async () => {
    await start(issue()); await m.settleClashes(run(), seen)
    let r = (await m.getRound('A2'))!
    expect(await m.settle(r, 'v2', r.proposals, 'resolved', () => 'text')).toBe(true)
    expect([(await now()).status, (await now()).events.slice(-1)[0].via, (await now()).comments[0].text, await said()]).toEqual(['resolved', 'round', 'text', [['resolve', 'resolved']]])
    r = (await m.getRound('A2'))!
    expect(await m.undo(r, 'v2', r.proposals[0])).toBe(true)
    expect([(await now()).status, await said()]).toEqual(['open', [['resolve', undefined]]])
  })
  it('back in a later version: one a round resolved opens by itself, and that can be undone', async () => {
    await start(patchIssue(issue(), { status: 'resolved' }, 'v1', day(4), 'round')); await m.settleClashes(run([['a', 's']]), seen)
    expect([(await now()).status, await said()]).toEqual(['open', [['reopen', 'reopened']]])
    const r = (await m.getRound('A2'))!
    await m.undo(r, 'v2', r.proposals[0])
    expect([(await now()).status, await said()]).toEqual(['resolved', [['reopen', 'kept']]])
    // The same search again: that person has the last word.
    await m.settleClashes(run([['a', 's']]), seen)
    expect([(await now()).status, await said()]).toEqual(['resolved', [['reopen', 'kept']]])
  })
  it('one a person resolved is only proposed, and a closed one is not even that', async () => {
    await start(patchIssue(issue(), { status: 'resolved' }, 'Ana', day(4))); await m.settleClashes(run([['a', 's']]), seen)
    expect([(await now()).status, await said()]).toEqual(['resolved', [['reopen', undefined]]])
    clearDbs(); const closed = patchIssue(issue(), { status: 'closed' }, 'Ana', day(4))
    await start(closed); await m.settleClashes(run([['a', 's']]), seen)
    expect([await now(), await said()]).toEqual([closed, []])
  })
  it('a project that keeps its issues up to date: resolved alone, once', async () => {
    await start(issue(), { onDelivery: { open: 'none', sync: true, assignee: '', days: null } }); await m.settleClashes(run(), seen)
    expect([(await now()).status, await said()]).toEqual(['resolved', [['resolve', 'resolved']]])
    const r = (await m.getRound('A2'))!
    await m.undo(r, 'v2', r.proposals[0]); await m.settleClashes(run(), seen)
    expect([(await now()).status, await said()]).toEqual(['open', [['resolve', undefined]]])
  })
  it('an old version, or one that got old while it was searched, says nothing', async () => {
    await start(issue()); await m.settleClashes(run([], { id: 'A1', sides: [side('A', 1), side('S', 1)] }), seen)
    expect([await said('A1'), await said()]).toEqual([[], []])
    clearDbs(); await start(issue(), {}, [dl('S', 2, 6)]); await m.settleClashes(run(), seen)
    expect([await said(), await said('S2')]).toEqual([[], []])
  })
  it('new ids go with the run, so the clash finds its issue', async () => {
    await start(issue()); await m.putRound(round('A2', { renamed: { a: 'b' } }))
    const files = new Map([...seen.files, ['A', { times: new Map([['b', 1]]), noShape: new Set<string>() }] as const])
    expect((await m.settleClashes(run([['b', 's']]), { ...seen, files })).renamed).toEqual({ a: 'b' }); expect(await said()).toEqual([])
  })
})

describe('an issue about something that was lost', () => {
  const again = (l: string[]): ClashRun => run([], { affected: [{ d: 0, from: { deliveryId: 'A1', label: 'v1', fileName: '' }, items: [], total: 0, counts: [], changed: 1, again: l }] })
  const said = async (l: string[], i = lost()): Promise<unknown> => { await start(i); await m.settleClashes(again(l), seen); return (await m.getRound('A2'))!.proposals.map((p) => [p.guid === i.guid, p.suggest, p.of, p.clash?.with]) }
  it('all of it is there again: closing it is proposed, and it is not closed alone', async () => {
    expect(await said(['A|a~S|s', 'A|a~S|t'])).toEqual([[true, 'resolve', 2, { A: 'A2', S: 'S1' }]]); expect((await m.allIssues())[0].status).toBe('open')
  })
  it('a part of it, or nothing: closing it is not proposed, and it is said what is still missing', async () => {
    for (const [l, left] of [[['A|a~S|s'], 1], [[], 2]] as const) { expect(await said([...l])).toEqual([]); expect((await m.getRound('S1'))!.still?.map((x) => [x.left, x.of])).toEqual([[left, 2]]) }
  })
  it('a version that could not be compared says nothing', async () => { await start(lost()); await m.settleClashes(run([], { affected: [{ d: 0, from: { deliveryId: 'A1', label: 'v1', fileName: '' }, failed: 'no-file', items: [], total: 0, counts: [], changed: 0 }] }), seen); expect((await m.getRound('A2'))!.still ?? []).toEqual([]) })
})
