// ─── clash-scan.worker.ts ─────────────────────────────────────────────────────
// QG-5: reads one IFC with web-ifc, builds world triangles per element and runs
// the clash engine on them (duplicates + structure × services). One scan per
// worker lifetime; the runner terminates it to release the WASM heap.

import { IfcAPI } from 'web-ifc'
import { runClashTests } from '../lib/clash/engine'
import { scanInput, summarizeScan, testable, type ClashEvidence, type ScanElement } from '../lib/quality-gate/clash-scan'
import { defaultUnresolvedAxes } from '../lib/ifc-placement-axes'
import { cutElements } from '../lib/ifc-cut-shapes'

// Single-threaded WASM (nested pthreads fail inside a worker) — same as snapshot.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

/** Above this many triangle floats (~240 MB) the scan gives up instead of killing the tab. */
const MAX_FLOATS = 60_000_000

export type ClashScanIn = { type: 'scan'; id: string; sha256: string; buffer: ArrayBuffer }
export type ClashScanOut =
  | { type: 'progress'; id: string; pct: number }
  | { type: 'result'; id: string; evidence: ClashEvidence }
  | { type: 'error'; id: string; message: string }

const post = (m: ClashScanOut): void => { (self as unknown as Worker).postMessage(m) }

let started = false

async function run(msg: ClashScanIn): Promise<void> {
  const { id } = msg
  const api = new IfcAPI()
  let modelId = -1
  try {
    api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
    await api.Init()
    post({ type: 'progress', id, pct: 5 })
    const bytes = new Uint8Array(msg.buffer)
    defaultUnresolvedAxes(bytes)
    modelId = api.OpenModel(bytes)
    post({ type: 'progress', id, pct: 15 })

    const elements: ScanElement[] = []
    const cut = cutElements(api, modelId)
    const local = new Map<number, { verts: Float32Array; idx: Uint32Array }>()
    let floats = 0
    let tooBig = false
    api.StreamAllMeshes(modelId, (mesh, index, total) => {
      if (tooBig) return
      let cls = ''
      try { cls = String(api.GetNameFromTypeCode(api.GetLineType(modelId, mesh.expressID))) } catch { /* unknown */ }
      if (!cls || !testable(cls)) return
      const chunks: number[][] = []
      let n = 0
      for (let g = 0; g < mesh.geometries.size(); g++) {
        const pg = mesh.geometries.get(g)
        let geo = cut.has(mesh.expressID) ? undefined : local.get(pg.geometryExpressID)
        if (!geo) {
          try {
            const gg = api.GetGeometry(modelId, pg.geometryExpressID)
            geo = {
              verts: Float32Array.from(api.GetVertexArray(gg.GetVertexData(), gg.GetVertexDataSize())),
              idx: Uint32Array.from(api.GetIndexArray(gg.GetIndexData(), gg.GetIndexDataSize())),
            }
            gg.delete()
          } catch { continue }
          if (!cut.has(mesh.expressID)) local.set(pg.geometryExpressID, geo)
        }
        const m = pg.flatTransformation
        const out: number[] = []
        for (let t = 0; t < geo.idx.length; t++) {
          const v = geo.idx[t] * 6
          const x = geo.verts[v], y = geo.verts[v + 1], z = geo.verts[v + 2]
          out.push(m[0] * x + m[4] * y + m[8] * z + m[12], m[1] * x + m[5] * y + m[9] * z + m[13], m[2] * x + m[6] * y + m[10] * z + m[14])
        }
        chunks.push(out)
        n += out.length
      }
      if (!n) return
      floats += n
      if (floats > MAX_FLOATS) { tooBig = true; return }
      const tris = new Float32Array(n)
      let at = 0
      for (const c of chunks) { tris.set(c, at); at += c.length }
      let globalId: string | null = null, name: string | null = null
      try {
        const line = api.GetLine(modelId, mesh.expressID) as { GlobalId?: { value?: string }; Name?: { value?: string } }
        globalId = line.GlobalId?.value ?? null
        name = line.Name?.value ?? null
      } catch { /* attributes unreadable */ }
      elements.push({ expressId: mesh.expressID, globalId, ifcClass: cls, name, tris })
      if (index % 200 === 0) post({ type: 'progress', id, pct: 15 + Math.round((total ? index / total : 0) * 45) })
    })
    local.clear()
    if (tooBig) throw new Error('too-large: the model has too many triangles for an in-browser clash scan')
    post({ type: 'progress', id, pct: 60 })
    const input = scanInput(elements)
    const clashes = runClashTests(input, (p) => post({ type: 'progress', id, pct: 60 + Math.round((p.total ? p.done / p.total : 1) * 38) }))
    post({ type: 'result', id, evidence: summarizeScan(msg.sha256, elements, clashes) })
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err)
    post({ type: 'error', id, message: /memory|alloc|abort\(/i.test(message) ? `out-of-memory: ${message}` : message })
  } finally {
    try { if (modelId >= 0) api.CloseModel(modelId) } catch { /* ignore */ }
  }
}

self.onmessage = (e: MessageEvent<ClashScanIn>): void => {
  const msg = e.data
  if (!msg || msg.type !== 'scan' || typeof msg.id !== 'string' || !(msg.buffer instanceof ArrayBuffer)) return
  if (started) { post({ type: 'error', id: msg.id, message: 'clash scan worker already used' }); return }
  started = true
  void run(msg).catch((err: unknown) => post({ type: 'error', id: msg.id, message: String(err) }))
}

export {}
