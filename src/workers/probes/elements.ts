// ─── Project element probe (E-PROJECT P7, D-446) ─────────────────────────────
// Resolves the elements behind one cross-model finding in ONE model: the
// elements of a storey (X-01), the elements whose GlobalId hash matches (X-04),
// or the elements of a class list (X-05). Returns express ids only (capped),
// never meshes. Same lifecycle as the F4 probes: a dedicated worker opens its
// own copy of the buffer, closes it, and the client terminates the worker.

import { IfcAPI, IFCBUILDINGSTOREY, IFCRELCONTAINEDINSPATIALSTRUCTURE } from 'web-ifc'
import type { VerifyLoopMode } from '../../lib/autofix/verify-loop'
import { hash8 } from '../../lib/context/summary'
import { PROBE_LEAN_LIMIT } from './options'

/** Most ids one element probe returns on any device (design T-470 §7, P7). */
export const ELEMENTS_PROBE_LIMIT = 200

export type ElementsQuery =
  | { by: 'storey'; storeys: string[] }
  | { by: 'guidHash'; keys: { k: string; c: string }[] }
  | { by: 'class'; classes: string[] }

export interface ElementsProbeResult { ids: number[]; total: number; truncated: boolean }

export interface ElementsProbeMessage {
  type: 'project-probe'
  id: string
  buffer: ArrayBuffer
  query: ElementsQuery
  mode: VerifyLoopMode
}

export type ElementsProbeOutMessage =
  | { type: 'project-probe-done'; id: string; result: ElementsProbeResult }
  | { type: 'error'; id: string; message: string }

const str = (v: unknown): string => {
  const x = (v as { value?: unknown } | null)?.value ?? v
  return typeof x === 'string' ? x : ''
}
const ref = (v: unknown): number | null => {
  const x = (v as { value?: unknown } | null)?.value ?? v
  return typeof x === 'number' ? x : null
}
const typeCode = (api: IfcAPI, cls: string): number => {
  try { return api.GetTypeCodeFromName(cls.toUpperCase()) || 0 } catch { return 0 }
}
function idsOfClass(api: IfcAPI, modelId: number, cls: string): number[] {
  const code = typeCode(api, cls)
  if (!code) return []
  const v = api.GetLineIDsWithType(modelId, code, true)
  const out: number[] = []
  for (let i = 0; i < v.size(); i++) out.push(v.get(i))
  return out
}

/** Pure apart from `api`. Ids sorted, deduplicated, capped at `limit`. */
export function probeElements(api: IfcAPI, modelId: number, q: ElementsQuery, limit = ELEMENTS_PROBE_LIMIT): ElementsProbeResult {
  const found = new Set<number>()
  if (q.by === 'class') {
    for (const c of q.classes) for (const id of idsOfClass(api, modelId, c)) found.add(id)
  } else if (q.by === 'guidHash') {
    const want = new Map<string, Set<string>>()
    for (const k of q.keys) { const s = want.get(k.c) ?? new Set<string>(); s.add(k.k); want.set(k.c, s) }
    for (const [cls, keys] of want) {
      for (const id of idsOfClass(api, modelId, cls)) {
        const line = api.GetLine(modelId, id, false) as { GlobalId?: unknown } | null
        if (keys.has(hash8(str(line?.GlobalId)))) found.add(id)
      }
    }
  } else {
    const names = new Set(q.storeys)
    const storeys = new Set<number>()
    const sv = api.GetLineIDsWithType(modelId, IFCBUILDINGSTOREY)
    for (let i = 0; i < sv.size(); i++) {
      const id = sv.get(i)
      const line = api.GetLine(modelId, id, false) as { Name?: unknown } | null
      if (names.has(str(line?.Name))) storeys.add(id)
    }
    if (storeys.size) {
      const rv = api.GetLineIDsWithType(modelId, IFCRELCONTAINEDINSPATIALSTRUCTURE)
      for (let i = 0; i < rv.size(); i++) {
        const rel = api.GetLine(modelId, rv.get(i), false) as { RelatingStructure?: unknown; RelatedElements?: unknown[] } | null
        const s = ref(rel?.RelatingStructure)
        if (s == null || !storeys.has(s)) continue
        for (const e of rel?.RelatedElements ?? []) { const x = ref(e); if (x != null) found.add(x) }
      }
    }
  }
  const all = [...found].sort((a, b) => a - b)
  return { ids: all.slice(0, limit), total: all.length, truncated: all.length > limit }
}

async function defaultApi(): Promise<IfcAPI> {
  const api = new IfcAPI()
  api.SetWasmPath(
    import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL,
  )
  await api.Init()
  return api
}

/** Worker entry: open, probe, close, post one message. 'blocked' is refused. */
export async function handleElementsProbe(
  msg: ElementsProbeMessage,
  post: (out: ElementsProbeOutMessage) => void,
  makeApi: () => Promise<IfcAPI> = defaultApi,
): Promise<void> {
  if (msg.mode === 'blocked') {
    post({ type: 'error', id: msg.id, message: 'This model is too large to list elements on this device.' })
    return
  }
  let api: IfcAPI | null = null
  let modelId = -1
  try {
    api = await makeApi()
    modelId = api.OpenModel(new Uint8Array(msg.buffer))
    if (modelId < 0) throw new Error('could not open the model')
    const limit = msg.mode === 'lean' ? Math.min(PROBE_LEAN_LIMIT, ELEMENTS_PROBE_LIMIT) : ELEMENTS_PROBE_LIMIT
    post({ type: 'project-probe-done', id: msg.id, result: probeElements(api, modelId, msg.query, limit) })
  } catch (err: unknown) {
    post({ type: 'error', id: msg.id, message: `Probe failed: ${err instanceof Error ? err.message : String(err)}` })
  } finally {
    if (api && modelId >= 0) {
      try { api.CloseModel(modelId) } catch { /* already gone */ }
    }
  }
}
