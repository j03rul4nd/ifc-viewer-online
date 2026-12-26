import { beforeEach, expect, it, vi } from 'vitest'
import type { Project } from '../../../../../lib/workspace/projects/model'

const w = vi.hoisted(() => ({ run: null as unknown, projects: [] as unknown[], started: [] as string[], stopped: [] as string[], busy: false, round: null as unknown, site: true, subs: new Set<() => void>() }))
vi.mock('../../../../../lib/workspace/projects/store', async (real) => ({ ...await real<object>(), loadProjects: () => w.projects }))
vi.mock('../../../../../lib/workspace/decide/open', () => ({ runOf: async () => w.run }))
vi.mock('../../../../../lib/workspace/round/store', async (real) => ({ ...await real<object>(), getRound: async () => w.round }))
vi.mock('../../../../../lib/evidence/flag', () => ({ isSiteOn: () => w.site }))
vi.mock('../doing', async (real) => ({ ...await real<object>(), doing: async () => undefined, changeRow: async () => undefined }))
vi.mock('./session', () => ({ clashes: { job: (id: string) => (w.busy && id === 'S1' ? { state: 'working' } : undefined), stop: (id: string) => { w.stopped.push(id); w.busy = false }, start: (_: unknown, id: string) => { w.started.push(id) }, subscribe: (f: () => void) => { w.subs.add(f); return () => { w.subs.delete(f) } } } }))
import { searchArrived, searchPlaced } from './alone'

const d = (id: string, discipline: string) => ({ id, label: 'v1', at: '2026-01-01', stream: discipline, discipline, fileName: `${id}.ifc`, size: 10, fileId: `f${id}` })
const project = { id: 'p', name: 'P', deliveries: [d('A1', 'architecture'), d('S1', 'structure')] } as unknown as Project
const settle = (ms = 150) => new Promise((r) => setTimeout(r, ms))
beforeEach(() => { Object.assign(w, { run: { elsewhere: true }, projects: [project], started: [], stopped: [], busy: false, round: null, site: true }) })

it('two placed one after the other are one search', async () => {
  searchPlaced('p', 'A1', 10); searchPlaced('p', 'S1', 10); await vi.waitFor(() => expect(w.started).toEqual(['S1']), 5000); await settle(); expect(w.started).toEqual(['S1'])
})
it('one that was going on was with the model where it is not any more', async () => {
  w.busy = true; searchPlaced('p', 'A1', 5); await vi.waitFor(() => expect(w.started).toEqual(['A1']), 5000)
  expect(w.stopped).toEqual(['S1'])
})
it('nobody had looked, or it is still where it was: nothing is searched', async () => {
  w.run = null; searchPlaced('p', 'A1', 5); await settle(); w.run = {}; searchPlaced('p', 'A1', 5); await settle()
  w.run = { elsewhere: true }; w.projects = []; searchPlaced('p', 'A1', 5); await settle()
  expect(w.started).toEqual([])
})
it('the first search was going on when it was put there: it is looked at when it ends, and once', async () => {
  w.run = null; w.busy = true; searchPlaced('p', 'A1', 5); await settle(); expect([w.started, w.stopped]).toEqual([[], []])
  w.run = { elsewhere: true }; w.busy = false; w.subs.forEach((f) => f()); await vi.waitFor(() => expect(w.started).toEqual(['A1']), 5000)
})
it('one of them is not of its real size: the others are searched, and it is said which one; without the site, nothing is', async () => {
  w.round = { model: { scale: 0.3 } }; searchArrived([{ projectId: 'p', deliveryId: 'S1', kept: true }]); await vi.waitFor(() => expect(w.started).toEqual(['S1']), 5000)
  w.site = false; searchArrived([{ projectId: 'p', deliveryId: 'S1', kept: true }]); await settle(); expect(w.started).toEqual(['S1'])
})
