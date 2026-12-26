// ─── On-demand probes for the confirm fixers (F4, D-444) ──────────────────────
// A probe reads the few facts a fix preview needs (site placement, proxy
// names, element volumes…) and returns a small JSON, never meshes. It runs in
// the validation worker only, when the user opens a preview.
//
// The validation worker does NOT keep the model open after a run (every
// handler closes it in `finally`), so a probe always opens its own copy of the
// buffer and closes it when done. The caller sends a copy and terminates the
// worker afterwards (lib/autofix/probe-client.ts), which hands the WASM memory
// back on a phone.
//
// Device gate: the caller computes verifyLoopGate(size). 'blocked' never gets
// here (refused again below in case it does); 'lean' caps the ids at
// PROBE_LEAN_LIMIT and tells the probe to keep its batches small.

import { IfcAPI } from 'web-ifc'
import type { ConfirmKind } from '../../lib/autofix/types'
import type { VerifyLoopMode } from '../../lib/autofix/verify-loop'
import { defaultUnresolvedAxes } from '../../lib/ifc-placement-axes'
import { PROBE_LEAN_LIMIT, type ProbeOptions } from './options'
import { probeGeo, type GeoProbeResult } from './geo'
import { probeProxy, type ProxyProbeResult } from './proxy'
import { probeQto, type QtoProbeResult } from './qto'

export { PROBE_LEAN_LIMIT, type ProbeOptions } from './options'

export interface ProbeResults {
  geo: GeoProbeResult
  proxy: ProxyProbeResult
  qto: QtoProbeResult
}
export type ProbeResult = ProbeResults[ConfirmKind]

export interface ProbeMessage {
  type: 'probe'
  id: string
  kind: ConfirmKind
  buffer: ArrayBuffer
  /** Elements involved (from the issues); omitted for a model-level probe. */
  ids?: number[]
  mode: VerifyLoopMode
}

export type ProbeOutMessage =
  | { type: 'probe-done'; id: string; kind: ConfirmKind; result: ProbeResult }
  | { type: 'error'; id: string; message: string }

/** The ids a probe may read on this device: deduplicated, capped when lean. */
export function limitProbeIds(ids: readonly number[] | undefined, lean: boolean): number[] | undefined {
  if (!ids) return undefined
  const unique = [...new Set(ids)]
  return lean ? unique.slice(0, PROBE_LEAN_LIMIT) : unique
}

/** Run one probe on an open model. Pure apart from `api`. */
export function runProbe(api: IfcAPI, modelId: number, kind: ConfirmKind, opts: ProbeOptions): ProbeResult {
  switch (kind) {
    case 'geo':   return probeGeo(api, modelId, opts)
    case 'proxy': return probeProxy(api, modelId, opts)
    case 'qto':   return probeQto(api, modelId, opts)
  }
}

async function defaultApi(): Promise<IfcAPI> {
  const api = new IfcAPI()
  api.SetWasmPath(
    import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL,
  )
  await api.Init()
  return api
}

/** Worker entry: open the buffer, probe, close, post one message. */
export async function handleProbe(
  msg: ProbeMessage,
  post: (out: ProbeOutMessage) => void,
  makeApi: () => Promise<IfcAPI> = defaultApi,
): Promise<void> {
  if (msg.mode === 'blocked') {
    post({ type: 'error', id: msg.id, message: 'This model is too large to preview fixes on this device.' })
    return
  }
  let api: IfcAPI | null = null
  let modelId = -1
  try {
    api = await makeApi()
    const bytes = new Uint8Array(msg.buffer)
    defaultUnresolvedAxes(bytes)
    modelId = api.OpenModel(bytes)
    if (modelId < 0) throw new Error('could not open the model')
    const lean = msg.mode === 'lean'
    const result = runProbe(api, modelId, msg.kind, { ids: limitProbeIds(msg.ids, lean), lean })
    post({ type: 'probe-done', id: msg.id, kind: msg.kind, result })
  } catch (err: unknown) {
    post({ type: 'error', id: msg.id, message: `Probe failed: ${err instanceof Error ? err.message : String(err)}` })
  } finally {
    if (api && modelId >= 0) {
      try { api.CloseModel(modelId) } catch { /* already gone */ }
    }
  }
}
