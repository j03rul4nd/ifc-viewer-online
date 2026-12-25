// One search is of all the models it crossed: whoever opens the review of another of them reads it too.
import { beforeAll, beforeEach, expect, it } from 'vitest'
import { clearDbs, installBrowser, storage } from '../round/test-kit'
import type { Delivery, Project } from '../projects/model'
import type { ClashRun } from '../round-clash/types'

let open: typeof import('./open'), store: typeof import('../round-clash/store')
beforeAll(async () => { await installBrowser({ validator: async () => ({}), ids: async () => ({}) }); open = await import('./open'); store = await import('../round-clash/store') }, 60_000)
beforeEach(() => { clearDbs(); storage.clear() })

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
