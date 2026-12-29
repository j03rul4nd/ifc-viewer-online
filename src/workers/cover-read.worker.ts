// ─── cover-read.worker.ts ─────────────────────────────────────────────────────
// One IFC → its triangles with colours. It is closed after each file: the memory
// of WASM only grows, and closing is the one way to give it back.

import { IfcAPI } from 'web-ifc'
import type { V3 } from '../lib/covers/camera'
import { buffersOf, bytesOf, readModel } from '../lib/covers/read'
import { metresPerUnit } from '../lib/ifc-length-unit'

// Single-threaded WASM (nested pthreads fail inside a worker), as round-clash.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

export interface CoverReadIn { blob: Blob; /** To the set. The page never has the buffers: only holding them would make it stop to clean. */ port: MessagePort; /** Bytes at the most. */ most: number; only?: string[]; origin?: V3; maxVertices?: number }
export type CoverReadOut = { type: 'sent'; bytes: number } | { type: 'progress'; f: number } | { type: 'error'; message: string }
const post = (m: CoverReadOut): void => { (self as unknown as Worker).postMessage(m) }

self.onmessage = (e: MessageEvent<CoverReadIn>): void => {
  void (async () => {
    const { blob, only, origin, maxVertices, port, most } = e.data, api = new IfcAPI()
    // What is not an IFC would fill the memory before saying so, and all the others would wait.
    if (!/FILE_SCHEMA/i.test(await blob.slice(0, 256 * 1024).text())) { post({ type: 'error', message: 'not an ifc' }); return }
    api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
    await api.Init()
    let bytes: Uint8Array | null = new Uint8Array(await blob.arrayBuffer())
    const unit = metresPerUnit(bytes), m = api.OpenModel(bytes)
    bytes = null
    if (m < 0) throw new Error('not an IFC')
    const model = readModel(api, m, { unit, ...(only ? { only: new Set(only) } : {}), origin, maxVertices, onProgress: (f) => post({ type: 'progress', f }) })
    const n = bytesOf(model); if (n > most) throw new Error('too heavy')
    port.postMessage(model, buffersOf(model)); post({ type: 'sent', bytes: n })
  })().catch((err: unknown) => post({ type: 'error', message: String((err as Error)?.message ?? err) }))
}
