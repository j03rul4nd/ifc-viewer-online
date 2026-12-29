import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { FederationManifestV1 } from '../federation-manifest'
import type { Row } from '../evidence/rows'
import type { Delivery, Project } from './projects/model'

// What the viewer is given when somebody opens a set: the storage and the loader are made up, the rest is the real thing.
const h = vi.hoisted(() => ({ project: null as unknown, rows: [] as unknown[], files: new Set<string>(), opened: [] as Array<{ m: FederationManifestV1; files: string[] }>, said: [] as string[] }))
vi.mock('./projects/store', () => ({ loadProjects: () => (h.project ? [h.project] : []), keptFile: async (id?: string) => (id && h.files.has(id) ? { id } : null) }))
vi.mock('./cde/store', () => ({ localCdeStore: { getBlob: async (id: string) => new Blob([id]) } }))
vi.mock('../evidence/rows', async (real) => ({ ...(await real<object>()), placesOf: async () => ({ rows: h.rows, unread: 0, ok: true }) }))
vi.mock('../federation-restore', () => ({ restoreAndReport: async (m: FederationManifestV1, f: File[]) => { h.opened.push({ m, files: f.map((x) => x.name) }) } }))
vi.mock('../../stores/toastStore', () => ({ toast: (s: string) => { h.said.push(s) } }))
vi.mock('../../i18n/config', () => ({ default: { language: 'es' } }))
import { openTogether } from './open-together'

const d = (stream: string, n: number): Delivery => ({ id: `${stream}${n}`, stream, label: `v${n}`, at: `2026-03-0${n}T09:00:00Z`, fileName: `${stream}-v${n}.ifc`, fileId: `f${stream}${n}`, size: 1 }) as unknown as Delivery
const set = { name: 'Entrega de marzo', day: '2026-03-25', sides: [{ stream: 'A', delivery: 'A1', position: null }, { stream: 'S', delivery: 'S1', position: [3, 0, 0, 12.345678912] }, { stream: 'M', delivery: null, position: null }] }
const row = (kind: string, id: string, v: object): Row => ({ v: 1, id, projectId: 'p', kind, said: [{ id, at: '1', by: '', from: 'person', set: v }] }) as unknown as Row
beforeEach(() => {
  h.project = { id: 'p', name: 'Casa', check: { kind: 'profile', id: 'quality' }, deliveries: [d('A', 1), d('A', 2), d('S', 1), d('S', 2), d('M', 1)] } as unknown as Project
  // Today the structure goes somewhere else than in the set.
  h.rows = [row('set', 'st:x', set), row('position', 'po:S', { stream: 'S', from: 'S2', why: 'by-hand', dx: 50, dy: 0, dz: 0, turnDeg: 0, pivot: [0, 0] })]
  h.files = new Set(['fA1', 'fA2', 'fS1', 'fS2', 'fM1']); h.opened = []; h.said = []
})

describe('opening a set that somebody saved', () => {
  it('its versions, each where it was then, and not the ones of today', async () => {
    expect(await openTogether('p', null, 'x')).toBe('ok'); expect(h.said).toEqual([]); expect(h.opened[0].files).toEqual(['A-v1.ifc', 'S-v1.ifc'])
    expect(h.opened[0].m.name).toBe('Casa · Entrega de marzo'); expect(h.opened[0].m.models.map((x) => [x.fileName, x.placing?.dx, x.placing?.turnDeg])).toEqual([['A-v1.ifc', undefined, undefined], ['S-v1.ifc', 3, 12.345678912]])
  })
  it('without a set, the last versions where they go today, as before', async () => { expect(await openTogether('p', null)).toBe('ok'); expect(h.opened[0].m.models.map((x) => [x.fileName, x.placing?.dx])).toEqual([['A-v2.ifc', undefined], ['S-v2.ifc', 50], ['M-v1.ifc', undefined]]) })
  it('one whose file is not here any more is told by its name, and the others open', async () => { h.files.delete('fS1'); expect(await openTogether('p', null, 'x')).toBe('said'); expect(h.opened[0].files).toEqual(['A-v1.ifc']); expect(h.said).toEqual(['El archivo de Estructura (v1) ya no está en este navegador']) })
  it('one that was deleted is told, and the version after it does not take its place', async () => { (h.project as Project).deliveries = [d('A', 1), d('A', 2), d('S', 2)]; await openTogether('p', null, 'x'); expect(h.opened[0].files).toEqual(['A-v1.ifc']); expect(h.said).toEqual(['Estructura: su versión ya no está en el proyecto']) })
  it('nothing of it is here: it says which ones and opens nothing', async () => { h.files.clear(); expect(await openTogether('p', null, 'x')).toBe('said'); expect(h.opened).toEqual([]); expect(h.said[0]).toContain('Estructura (v1)') })
  it('a set that is not here never opens the last versions instead', async () => { expect(await openTogether('p', null, 'other')).toBe('said'); expect(h.opened).toEqual([]); expect(h.said).toEqual(['Este conjunto no está en este navegador.']) })
  it('the very versions that are asked for, not the last ones, and never another in the place of one that was deleted', async () => {
    const v1 = (h.project as Project).deliveries.filter((x) => x.fileName.endsWith('-v1.ifc'))
    expect(await openTogether('p', v1.map((x) => `@${x.id}`))).toBe('ok'); expect(h.opened[0].files).toEqual(v1.map((x) => x.fileName))
    h.opened.length = 0; expect(await openTogether('p', [`@${v1[0].id}`, '@deleted'])).toBe('none'); expect(h.opened).toEqual([])
  })
  it('is checked with what the project asks for, only this time', async () => {
    const { useValidationStore } = await import('../../stores/validationStore'), { DEFAULT_RULES, VALIDATION_PROFILES } = await import('../../types'), of = () => useValidationStore.getState(), kept = JSON.stringify(localStorage)
    await openTogether('p', null); expect([of().activeProfileId, of().rules]).toEqual(['quality', VALIDATION_PROFILES.find((x) => x.id === 'quality')!.rules]); expect(JSON.stringify(localStorage)).toBe(kept)
    // With the client's own file, the rest is checked as in the project: with the usual rules, and not with the ones of the time before.
    h.project = { ...(h.project as Project), check: { kind: 'ids', name: 'a.ids', xml: '' } }
    await openTogether('p', null); expect([of().activeProfileId, of().rules]).toEqual([null, DEFAULT_RULES])
  })
  it('only some of its models', async () => { await openTogether('p', ['S'], 'x'); expect(h.opened[0].files).toEqual(['S-v1.ifc']); expect(h.opened[0].m.models[0].placing).toMatchObject({ dx: 3 }) })
})
