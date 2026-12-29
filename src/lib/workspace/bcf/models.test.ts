// @vitest-environment node
// Eight issues of three files, out and in again, against fixtures/several/truth.json (written before).

import { readFileSync, writeFileSync } from 'node:fs'
import { unzipSync } from 'fflate'
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { IfcAPI } from 'web-ifc'
import { buildSnapshot } from '../../compare/snapshot'
import type { ModelSnapshot } from '../../compare/types'
import type { Issue } from '../issues/model'
import type { Project } from '../projects/model'
import { clearDbs, installBrowser } from '../round/test-kit'
import { filesNamed, piecesOf, sortOut, type Sorted } from './models'

const DIR = 'fixtures/several/', T = JSON.parse(readFileSync(`${DIR}truth.json`, 'utf8')).bcf as { issues: Array<{ title: string; pieces: Record<string, string[]> }>; chosen: string[]; back: { installations_not_here: { whole: string[]; in_part: Record<string, string[]> } } }
const FILES = ['S-v4.ifc', 'A-v4.ifc', 'I-v4.ifc']
const snaps = vi.hoisted(() => new Map<string, unknown>())
vi.mock('../round/store', async (real) => ({ ...(await real<object>()), getSnapshot: async (id: string) => snaps.get(id) ?? null }))
let I: typeof import('../issues/store'), M: typeof import('../issues/model'), W: typeof import('../issues/bcf-file'), P: typeof import('../projects/store'), F: typeof import('./test-file'), B: typeof import('./bring')
const byFile = new Map<string, ModelSnapshot>(), name = new Map<string, string>(), guid = new Map<string, string>()
beforeAll(async () => {
  await installBrowser({ validator: async () => undefined, ids: async () => undefined }); vi.stubEnv('VITE_FEATURE_SITE', '1')
  F = await import('./test-file'); I = await import('../issues/store'); M = await import('../issues/model'); W = await import('../issues/bcf-file'); P = await import('../projects/store'); B = await import('./bring')
  const api = new IfcAPI(); await api.Init()
  for (const f of FILES) { const b = new Uint8Array(readFileSync(DIR + f)), id = api.OpenModel(b), s = await buildSnapshot(api, id, { id: f, fileName: f, sourceBytes: b.length, geometry: true, exact: true, unit: f === 'I-v4.ifc' ? 0.001 : 1 }); api.CloseModel(id); byFile.set(f, s); for (const e of s.elements) if (e.globalId && e.name) { name.set(e.globalId, e.name); guid.set(e.name, e.globalId) } }
}, 60_000)

type D = [id: string, stream: string, file: string, of: string]
const project = (l: D[]): Project => { snaps.clear(); for (const [id, , , of] of l) snaps.set(id, byFile.get(of)); return { id: 'p1', name: 'Obra', deliveries: l.map(([id, stream, fileName]) => ({ id, stream, label: 'v4', at: '2027-06-01T10:00:00Z', fileName, byRule: {} })) } as unknown as Project }
const THREE: D[] = [['s', 'S', 'S-v4.ifc', 'S-v4.ifc'], ['a', 'A', 'A-v4.ifc', 'A-v4.ifc'], ['i', 'M', 'I-v4.ifc', 'I-v4.ifc']]
const issues = (): Issue[] => T.issues.map((x, n) => ({ ...M.newIssue({ title: x.title, projectId: 'p1', elements: Object.values(x.pieces).flat().map((p) => ({ g: guid.get(p)! })) }, n + 1, 'Marta', '2027-06-02T10:00:00.000Z')! }))
const zipOf = async (l: Issue[], v?: '3.0'): Promise<Record<string, Uint8Array>> => unzipSync(new Uint8Array(await (await W.writeBcf(l, v)).blob.arrayBuffer()))
const read = async (id: string) => { const s = snaps.get(id) as ModelSnapshot | undefined; return s ? new Map(s.elements.flatMap((e) => (e.globalId ? [[e.globalId, { n: e.name ?? undefined, c: e.ifcClass }] as const] : []))) : null }
let z: Record<string, Uint8Array>, came: Awaited<ReturnType<typeof F.bring>>
beforeEach(async () => { clearDbs(); const p = project(THREE); P.changeProjects(() => [p]); z ??= await zipOf(issues()); came = await F.bring(z) })
const sort = (l: D[]): Promise<Sorted> => sortOut(project(l), came.topics, came.kept, read)
const names = (ids: readonly string[]): string[] => ids.map((g) => name.get(g)!).sort()

describe('out', () => {
  it.each([undefined, '3.0'] as const)('each issue says its files and its pieces (%s)', async (v) => {
    const b = await F.bring(await zipOf(issues(), v))
    expect(b.topics.map((t) => t.title).sort()).toEqual(T.issues.map((x) => x.title).sort())
    for (const x of T.issues) { const t = b.topics.find((y) => y.title === x.title)!, k = b.kept.find((y) => y.guid === t.guid)!; expect(filesNamed(k.markup).map((f) => f.name).sort(), x.title).toEqual(Object.keys(x.pieces).sort()); expect(names(t.viewpoints.flatMap((w) => w.componentGuids ?? [])), x.title).toEqual(Object.values(x.pieces).flat().sort()) }
  })
  it('only the ones that were chosen', async () => {
    const l = issues().filter((i) => T.chosen.includes(i.title)), out = await zipOf(l); expect(Object.keys(out).filter((p) => p.endsWith('markup.bcf'))).toHaveLength(5); expect((await F.bring(out)).topics.map((t) => t.title).sort()).toEqual([...T.chosen].sort())
    if (process.env.BCF_OUT) writeFileSync(process.env.BCF_OUT, new Uint8Array(await (await W.writeBcf(l)).blob.arrayBuffer()))
  })
  it('a piece that is said to be of one model goes with the file of that one', async () => {
    const p = project([...THREE, ['s2', 'S2', 'Otra.ifc', 'S-v4.ifc']]); P.changeProjects(() => [p]); const i = issues()[0]
    const head = async (m?: string): Promise<string[]> => filesNamed(new TextDecoder().decode((await zipOf([{ ...i, elements: i.elements.map((e) => ({ ...e, ...(m ? { m } : {}) })) }]))[`${i.guid}/markup.bcf`])).map((f) => f.name)
    expect(await head('S2')).toEqual(['Otra.ifc']); expect(await head('S')).toEqual(['S-v4.ifc'])
  })
})

describe('in', () => {
  it('all here: each piece in the model it is of', async () => {
    const s = await sort(THREE); expect([s.away, s.renamed, s.twice]).toEqual([[], [], []])
    const p = P.loadProjects()[0], c = { name: 'a.bcfzip', version: '2.1', topics: came.topics, kept: came.kept, whole: came.whole, left: [] }, d = await B.bring(c, (await B.plan(c))!, new Set(), 'Pau', p.id, undefined, piecesOf(s, new Map())); expect(d.ok).toBe(true)
    const of: Record<string, string> = { S: 'S-v4.ifc', A: 'A-v4.ifc', M: 'I-v4.ifc' }, got = (await I.allIssues()).map((i) => { const pieces: Record<string, string[]> = {}; for (const e of i.elements) (pieces[of[e.m!]] ??= []).push(e.n!); return { title: i.title, pieces: Object.fromEntries(Object.entries(pieces).map(([k, l]) => [k, l.sort()])) } })
    const flat = (l: typeof got): unknown => l.map((x) => [x.title, Object.entries(x.pieces).map(([k, v]) => [k, [...v].sort()]).sort()]).sort(); expect(flat(got)).toEqual(flat(T.issues))
  })
  it('the installations are not here: which issues, whole or in part, and the name of the file', async () => {
    const s = await sort(THREE.slice(0, 2)), t = T.back.installations_not_here; expect(s.away.map((x) => x.file)).toEqual(['I-v4.ifc']); expect(s.away[0].whole).toEqual(t.whole)
    expect(Object.fromEntries(s.away[0].part.map((x) => [x.title, x.ids.length]))).toEqual(Object.fromEntries(Object.entries(t.in_part).map(([k, l]) => [k, l.length]))); expect(names(s.away[0].part[0].ids)).toEqual(['C-1']); expect(s.renamed).toEqual([])
  })
  it('the architecture has another name: it is found by its pieces, and it is said', async () => {
    const s = await sort([THREE[0], ['a', 'A', 'Arquitectura final.ifc', 'A-v4.ifc'], THREE[2]]); expect(s.renamed.map((x) => [x.file, x.d.id])).toEqual([['A-v4.ifc', 'a']]); expect(s.away).toEqual([])
  })
  it('the structure is twice: which pieces, and nobody chooses for them', async () => {
    const s = await sort([...THREE, ['s2', 'S2', 'S copia.ifc', 'S-v4.ifc']]); expect(s.twice).toHaveLength(1); expect(names(s.twice[0].ids)).toEqual(['L-1', 'P-03', 'P-09', 'V-02', 'V-05', 'Z-05']); expect([s.twice[0].streams, s.twice[0].hint]).toEqual([['S', 'S2'], 'S'])
    const g = guid.get('P-03')!; expect(piecesOf(s, new Map())(g)).toEqual({ n: 'P-03', c: byFile.get('S-v4.ifc')!.elements.find((e) => e.globalId === g)!.ifcClass }); expect(piecesOf(s, new Map([[s.twice[0].key, 'S2']]))(g)).toMatchObject({ n: 'P-03', m: 'S2' })
  })
  it('one that nobody can look into is not said to be missing pieces by name only', async () => { project(THREE.slice(0, 2)); const s = await sortOut({ ...project(THREE), deliveries: project(THREE).deliveries } as Project, came.topics, came.kept, async (id) => (id === 'i' ? null : read(id))); expect(s.away).toEqual([]) })
})
