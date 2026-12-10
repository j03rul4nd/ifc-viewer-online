// E-PROJECT P7: element probe on REAL hotel-vela A/S/M. The A file is mutated in
// text: one wall becomes an IfcColumn that carries the GlobalId of an S column, so
// the real pipeline raises X-05 (column in architecture) and X-04 (same GlobalId).
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { IfcAPI, IFCCOLUMN } from 'web-ifc'
import disciplines from '../../knowledge/disciplines.json'
import expectations from '../../knowledge/project-expectations.json'
import signatures from '../../knowledge/signatures.json'
import sourcesPack from '../../knowledge/sources.json'
import type { SignaturesPack } from '../../knowledge/types'
import { collectContextSummary } from '../../lib/context/collect'
import type { ContextSummaryV2 } from '../../lib/context/types'
import { shiftStorey } from '../../lib/project/__fixtures__/mutations'
import { buildProjectContext } from '../../lib/project/build'
import { runCrossModelChecks, type CrossFinding } from '../../lib/project/checks'
import { queryForFinding, requestElements } from '../../lib/project/probe'
import type { DisciplinesPack, ProjectExpectationsPack, ProjectModelInput, ProjectPacks } from '../../lib/project/types'
import { handleElementsProbe, probeElements, type ElementsProbeOutMessage } from './elements'

const packs: ProjectPacks = {
  disciplines: disciplines as unknown as DisciplinesPack,
  expectations: expectations as unknown as ProjectExpectationsPack,
  signatures: signatures as unknown as SignaturesPack,
}
const srcs = (sourcesPack as unknown as { sources: Record<string, { verified: boolean }> }).sources
const verifiedSources = new Set(Object.entries(srcs).filter(([, v]) => v.verified).map(([k]) => k))

const WALL = "IFCWALL('1UQMmFAg9PKeYixBYzN4m4'"
const S_COLUMN_GUID = '358Rqv0_zHsu2itgDbvv7X'

let api: IfcAPI
const buffers: Record<string, ArrayBuffer> = {}
let inputs: ProjectModelInput[] = []
let findings: CrossFinding[] = []
let mutatedColumnId = -1

const toBuf = (b: Buffer) => b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength) as ArrayBuffer
const run = (set: ProjectModelInput[]) =>
  runCrossModelChecks(buildProjectContext(set, packs), new Map(set.map((x) => [x.modelId, x.summary])), { verifiedSources, disciplines: packs.disciplines })
function withModel<T>(buffer: ArrayBuffer, fn: (id: number) => T): T {
  const id = api.OpenModel(new Uint8Array(buffer))
  try { return fn(id) } finally { api.CloseModel(id) }
}

beforeAll(async () => {
  api = new IfcAPI()
  await api.Init()
  for (const d of ['A', 'S', 'M']) {
    let text = readFileSync(resolve(__dirname, '../../../public/models/hotel-vela', `BCN-IVO-ZZ-XX-M3-${d}-0002.ifc`), 'latin1')
    if (d === 'A') {
      expect(text.includes(WALL)).toBe(true)
      text = text.replace(WALL, `IFCCOLUMN('${S_COLUMN_GUID}'`)
    }
    const buffer = toBuf(Buffer.from(text, 'latin1'))
    buffers[d] = buffer
    const s = withModel(buffer, (id) => {
      if (d === 'A') mutatedColumnId = api.GetLineIDsWithType(id, IFCCOLUMN).get(0)
      return collectContextSummary({ api, modelId: id, buffer, schema: api.GetModelSchema(id) }) as ContextSummaryV2
    })
    inputs.push({ modelId: `m-${d}`, summary: s })
  }
  findings = run(inputs)
}, 120_000)

const probe = (d: string, f: CrossFinding) => {
  const q = queryForFinding(f)
  expect(q).not.toBeNull()
  return withModel(buffers[d], (id) => probeElements(api, id, q!))
}

describe('element probe (P7) on mutated hotel-vela', () => {
  it('X-05: resolves the real IfcColumn authored in A', () => {
    const f = findings.find((x) => x.id === 'X-05' && x.modelId === 'm-A')
    expect(f).toBeDefined()
    const r = probe('A', f!)
    expect(r.ids).toEqual([mutatedColumnId])
    expect(r.truncated).toBe(false)
  })

  it('X-04: resolves the element by GlobalId hash in its model', () => {
    const f = findings.find((x) => x.id === 'X-04')
    expect(f).toBeDefined()
    const d = f!.modelId.slice(2)
    const r = probe(d, f!)
    expect(r.total).toBeGreaterThanOrEqual(1)
    const guids = withModel(buffers[d], (id) => r.ids.map((e) => (api.GetLine(id, e) as { GlobalId: { value: string } }).GlobalId.value))
    expect(guids).toContain(S_COLUMN_GUID)
    // The other copy: the finding names the second model and the same query finds it there.
    const other = f!.relatedModelId!
    expect(['m-A', 'm-S']).toContain(other)
    expect(other).not.toBe(f!.modelId)
    const r2 = probe(other.slice(2), f!)
    const g2 = withModel(buffers[other.slice(2)], (id) => r2.ids.map((e) => (api.GetLine(id, e) as { GlobalId: { value: string } }).GlobalId.value))
    expect(g2).toContain(S_COLUMN_GUID)
  })

  it('X-01: resolves the elements of the shifted storey, capped at 200', () => {
    const f = run(shiftStorey(inputs, 0.5)).find((x) => x.id === 'X-01' && x.modelId === 'm-A')
    expect(f).toBeDefined()
    const r = probe('A', f!)
    expect(r.total).toBeGreaterThan(0)
    expect(r.ids.length).toBeLessThanOrEqual(200)
    expect(r.truncated).toBe(r.total > 200)
  })

  it('findings without element evidence give no query', () => {
    expect(queryForFinding({ id: 'X-06', severity: 'I', modelId: '', discipline: 'fire', messageKey: '', params: {}, evidence: [], sources: [] })).toBeNull()
  })
})

describe('probe lifecycle and device gate', () => {
  it('handler opens and closes the model; blocked never opens', async () => {
    const close = vi.spyOn(api, 'CloseModel')
    const out: ElementsProbeOutMessage[] = []
    await handleElementsProbe({ type: 'project-probe', id: 'p1', buffer: buffers.A.slice(0), query: { by: 'class', classes: ['IfcColumn'] }, mode: 'lean' }, (m) => out.push(m), async () => api)
    expect(out[0]).toMatchObject({ type: 'project-probe-done', id: 'p1', result: { ids: [mutatedColumnId] } })
    expect(close).toHaveBeenCalledTimes(1)
    const open = vi.spyOn(api, 'OpenModel')
    await handleElementsProbe({ type: 'project-probe', id: 'p2', buffer: new ArrayBuffer(8), query: { by: 'class', classes: ['IfcColumn'] }, mode: 'blocked' }, (m) => out.push(m), async () => api)
    expect(out[1]).toMatchObject({ type: 'error', id: 'p2' })
    expect(open).not.toHaveBeenCalled()
    close.mockRestore(); open.mockRestore()
  })

  it('client terminates the worker after the answer; blocked devices never spawn one', async () => {
    const terminate = vi.fn()
    let sent: { id: string; mode: string } | null = null
    const fake = {
      onmessage: null as null | ((e: MessageEvent) => void), onerror: null, terminate,
      postMessage(m: { id: string; mode: string }) { sent = m; queueMicrotask(() => this.onmessage?.({ data: { type: 'project-probe-done', id: m.id, result: { ids: [1], total: 1, truncated: false } } } as MessageEvent)) },
    }
    const r = await requestElements({ buffer: new ArrayBuffer(16), query: { by: 'class', classes: ['IfcColumn'] }, constrained: true }, () => fake as unknown as Worker)
    expect(r.ids).toEqual([1])
    expect(sent!.mode).toBe('lean')
    expect(terminate).toHaveBeenCalledTimes(1)
    const spawn = vi.fn()
    const big = new ArrayBuffer(1) as ArrayBuffer & { byteLength: number }
    Object.defineProperty(big, 'byteLength', { value: 2 * 1024 * 1024 * 1024 })
    await expect(requestElements({ buffer: big, query: { by: 'class', classes: ['IfcColumn'] }, constrained: true }, spawn)).rejects.toThrow('blocked')
    expect(spawn).not.toHaveBeenCalled()
  })
})
