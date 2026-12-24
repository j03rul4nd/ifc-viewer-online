// ─── round-clash.worker.ts ───────────────────────────────────────────────────
// Two jobs, one per worker lifetime (lib/workspace/round-clash/run.ts):
//   read   one IFC → its triangles. The worker is closed after it: a WASM heap
//          only grows, and closing it is the one way to give the memory back
//          before the next file.
//   cross  the triangles of all of them → crossings and causes. No WASM.

import { IfcAPI } from 'web-ifc'
import { metresPerUnit } from '../lib/ifc-length-unit'
import { causesOf } from '../lib/workspace/round-clash/causes'
import { cross, type Crossed } from '../lib/workspace/round-clash/cross'
import type { Placing } from '../lib/evidence/fit'
import { placedFile } from '../lib/workspace/round-clash/place'
import { readFile, TooBig, type ReadFile } from '../lib/workspace/round-clash/read'
import { MAX_CLASHES, type ClashCause, type ClashSide } from '../lib/workspace/round-clash/types'

// Single-threaded WASM (nested pthreads fail inside a worker), as clash-scan.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

export type RoundClashIn =
  | { type: 'read'; blob: Blob; maxFloats: number }
  | { type: 'cross'; files: ReadFile[]; sides: ClashSide[]; /** What is done to each before crossing it. */ places?: Array<Placing | undefined> }
export type RoundClashOut =
  | { type: 'progress'; f: number }
  | { type: 'grouping' }
  | { type: 'read'; file: ReadFile }
  | { type: 'crossed'; crossed: Omit<Crossed, 'moved'>; causes: ClashCause[]; total: number }
  | { type: 'error'; why: 'too-big' | 'unreadable'; message: string }

const post = (m: RoundClashOut, move: Transferable[] = []): void => { (self as unknown as Worker).postMessage(m, move) }

async function read(blob: Blob, maxFloats: number): Promise<void> {
  const api = new IfcAPI()
  api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
  await api.Init()
  let bytes: Uint8Array | null = new Uint8Array(await blob.arrayBuffer())
  const unit = metresPerUnit(bytes), model = api.OpenModel(bytes)
  bytes = null
  if (model < 0) throw new Error('not an IFC')
  const file = readFile(api, model, unit, { maxFloats, onProgress: (f) => post({ type: 'progress', f }) })
  post({ type: 'read', file }, [file.positions.buffer, file.offsets.buffer, file.origins.buffer])
}

function crossAll(files: ReadFile[], sides: ClashSide[], places: Array<Placing | undefined>): void {
  const { moved, ...crossed } = cross(files.map((file, d) => ({ d, stream: sides[d].stream, file: placedFile(file, places[d]) })), { onProgress: (f) => post({ type: 'progress', f }) })
  post({ type: 'grouping' })
  const total = crossed.clashes.length
  // Deepest first: what does not fit is the least deep.
  crossed.clashes = crossed.clashes.slice(0, MAX_CLASHES)
  const kept = moved.map((m) => ({ ...m, clashes: m.clashes.filter((i) => i < MAX_CLASHES) }))
  post({ type: 'crossed', crossed, causes: causesOf(crossed.clashes, sides, kept), total })
}

self.onmessage = (e: MessageEvent<RoundClashIn>): void => {
  const fail = (err: unknown): void => {
    const message = String((err as Error)?.message ?? err)
    post({ type: 'error', why: err instanceof TooBig || err instanceof RangeError || /memory|alloc|too large|array length/i.test(message) ? 'too-big' : 'unreadable', message })
  }
  try {
    if (e.data.type === 'read') void read(e.data.blob, e.data.maxFloats).catch(fail)
    else crossAll(e.data.files, e.data.sides, e.data.places ?? [])
  } catch (err) { fail(err) }
}
