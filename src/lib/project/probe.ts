// E-PROJECT P7 (D-446): from a cross-model finding to the elements behind it.
// `queryForFinding` reads the finding's evidence (storey names, GlobalId hashes,
// classes); `requestElements` asks a dedicated validation worker to resolve them
// in one model and terminates it as soon as it answers, so the WASM heap is
// handed back (iPhone). Gated by verifyLoopGate / isMemoryConstrained.

import { verifyLoopGate } from '../autofix/verify-loop'
import type { ElementsProbeMessage, ElementsProbeOutMessage, ElementsProbeResult, ElementsQuery } from '../../workers/probes/elements'
import type { CrossFinding } from './checks'

export type { ElementsQuery, ElementsProbeResult } from '../../workers/probes/elements'

/** The checks whose findings point at concrete elements of their model. */
export const ISOLATABLE = new Set<CrossFinding['id']>(['X-01', 'X-04', 'X-05'])

/** What to look for in the finding's model; null when the evidence names nothing. */
export function queryForFinding(f: CrossFinding): ElementsQuery | null {
  if (!f.modelId || !ISOLATABLE.has(f.id)) return null
  if (f.id === 'X-01') {
    // evidence detail: `${name}: Δ ${deltaM} m`
    const storeys = f.evidence.filter((e) => e.signal === 'storey').map((e) => e.detail.replace(/: Δ [^:]*$/, ''))
    return storeys.length ? { by: 'storey', storeys } : null
  }
  if (f.id === 'X-04') {
    // evidence detail: `${classFamily} ${hash8}`
    const keys = f.evidence.filter((e) => e.signal === 'dupKey').map((e) => {
      const [c, k] = e.detail.split(' ')
      return { c, k }
    }).filter((x) => x.c && /^[0-9a-f]{8}$/.test(x.k))
    return keys.length ? { by: 'guidHash', keys } : null
  }
  // X-05, evidence detail: `${class} × ${count}`
  const classes = f.evidence.filter((e) => e.signal === 'class').map((e) => e.detail.split(' ')[0]).filter((c) => /^Ifc\w+$/.test(c))
  return classes.length ? { by: 'class', classes } : null
}

export type WorkerFactory = () => Worker
const defaultWorker: WorkerFactory = () =>
  new Worker(new URL('../../workers/validator.worker.ts', import.meta.url), { type: 'module' })

/** Resolve the elements in a dedicated worker; rejects with 'blocked' when the device gate refuses. */
export function requestElements(
  req: { buffer: ArrayBuffer; query: ElementsQuery; constrained?: boolean; signal?: AbortSignal },
  makeWorker: WorkerFactory = defaultWorker,
): Promise<ElementsProbeResult> {
  const { mode } = req.constrained === undefined ? verifyLoopGate(req.buffer.byteLength) : verifyLoopGate(req.buffer.byteLength, req.constrained)
  if (mode === 'blocked') return Promise.reject(new Error('blocked'))
  return new Promise<ElementsProbeResult>((resolve, reject) => {
    const worker = makeWorker()
    const id = `project-probe-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
    const finish = (fn: () => void): void => {
      worker.terminate()
      req.signal?.removeEventListener('abort', onAbort)
      fn()
    }
    const onAbort = (): void => finish(() => reject(new DOMException('aborted', 'AbortError')))
    worker.onmessage = (e: MessageEvent<ElementsProbeOutMessage>): void => {
      const msg = e.data
      if (!msg || msg.id !== id) return
      if (msg.type === 'project-probe-done') finish(() => resolve(msg.result))
      else if (msg.type === 'error') finish(() => reject(new Error(msg.message)))
    }
    worker.onerror = (e: ErrorEvent): void => finish(() => reject(new Error(e.message || 'probe worker crashed')))
    if (req.signal?.aborted) { onAbort(); return }
    req.signal?.addEventListener('abort', onAbort)
    const copy = req.buffer.slice(0) // the viewer keeps its own buffer
    const message: ElementsProbeMessage = { type: 'project-probe', id, buffer: copy, query: req.query, mode }
    worker.postMessage(message, [copy])
  })
}

export interface FindingElements {
  /** Elements per model: the finding's model first, then (X-04) the other copy. */
  targets: { expressId: number; modelId: string }[]
  total: number
  truncated: boolean
}

/**
 * Resolve a finding's elements in its own model and, for X-04, in the model that holds
 * the other copy. Models are probed one after another (one worker alive at a time).
 * Null when the evidence names nothing.
 */
export async function resolveFindingElements(
  f: CrossFinding,
  getBuffer: (modelId: string) => ArrayBuffer | null | undefined,
  opts: { signal?: AbortSignal; makeWorker?: WorkerFactory } = {},
): Promise<FindingElements | null> {
  const query = queryForFinding(f)
  if (!query) return null
  const models = [f.modelId, ...(f.relatedModelId && f.relatedModelId !== f.modelId ? [f.relatedModelId] : [])]
  const out: FindingElements = { targets: [], total: 0, truncated: false }
  for (const [i, modelId] of models.entries()) {
    const buffer = getBuffer(modelId)
    if (!buffer) { if (i === 0) throw new Error('no-model'); continue }
    const r = await requestElements({ buffer, query, signal: opts.signal }, opts.makeWorker)
    for (const expressId of r.ids) out.targets.push({ expressId, modelId })
    if (i === 0) out.total = r.total
    out.truncated ||= r.truncated
  }
  return out
}
