// ─── round-clash.worker.ts ───────────────────────────────────────────────────
// Three jobs, one per worker lifetime (lib/workspace/round-clash/run.ts):
//   read   one IFC → its triangles. The worker is closed after it: a WASM heap
//          only grows, and closing it is the one way to give the memory back
//          before the next file.
//   cross  the triangles of all of them → crossings and causes. No WASM.
//   affected  a version, the one before and the others → who had something with
//          what changed. After crossing: if it dies, the clashes are already there.

import { defaultUnresolvedAxes } from '../lib/ifc-placement-axes'
import { IfcAPI } from 'web-ifc'
import { metresPerUnit } from '../lib/ifc-length-unit'
import { causesOf } from '../lib/workspace/round-clash/causes'
import { cross, type Crossed } from '../lib/workspace/round-clash/cross'
import type { Placing } from '../lib/evidence/fit'
import { placedFile } from '../lib/workspace/round-clash/place'
import { readFile, TooBig, type ReadFile } from '../lib/workspace/round-clash/read'
import { measure, type Arrived, type Measured, type OtherSide } from '../lib/workspace/round-affected/affected'
import type { Lost } from '../lib/workspace/round-affected/types'
import { MAX_CLASHES, type ClashCause, type ClashSide } from '../lib/workspace/round-clash/types'

// Single-threaded WASM (nested pthreads fail inside a worker), as clash-scan.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

export type RoundClashIn =
  | { type: 'read'; blob: Blob; maxFloats: number }
  | { type: 'cross'; files: ReadFile[]; sides: ClashSide[]; /** What is done to each before crossing it. */ places?: Array<Placing | undefined>; /** The files are given back, already in their places. */ back?: true }
  | { type: 'affected'; arrived: Arrived; others: OtherSide[]; /** What is done to the file of before. */ place?: Placing; /** What the open issues say that was lost. */ waiting?: Lost[] }
export type RoundClashOut =
  | { type: 'progress'; f: number }
  | { type: 'grouping' }
  | { type: 'read'; file: ReadFile }
  | { type: 'crossed'; crossed: Omit<Crossed, 'moved'>; causes: ClashCause[]; total: number; files?: ReadFile[] }
  | { type: 'affected'; measured: Measured }
  | { type: 'error'; why: 'too-big' | 'unreadable'; message: string }

const post = (m: RoundClashOut, move: Transferable[] = []): void => { (self as unknown as Worker).postMessage(m, move) }

async function read(blob: Blob, maxFloats: number): Promise<void> {
  const api = new IfcAPI()
  api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
  await api.Init()
  let bytes: Uint8Array | null = new Uint8Array(await blob.arrayBuffer())
  // A direction that the file never defines would move every element after the first.
  defaultUnresolvedAxes(bytes)
  const unit = metresPerUnit(bytes), model = api.OpenModel(bytes)
  bytes = null
  if (model < 0) throw new Error('not an IFC')
  const file = readFile(api, model, unit, { maxFloats, onProgress: (f) => post({ type: 'progress', f }) })
  post({ type: 'read', file }, [file.positions.buffer, file.offsets.buffer, file.origins.buffer])
}

const buffersOf = (l: readonly ReadFile[]): Transferable[] => l.flatMap((f) => [f.positions.buffer, f.offsets.buffer, f.origins.buffer] as Transferable[])

function crossAll(files: ReadFile[], sides: ClashSide[], places: Array<Placing | undefined>, back: boolean): void {
  const put = files.map((file, d) => placedFile(file, places[d]))
  const { moved, ...crossed } = cross(put.map((file, d) => ({ d, stream: sides[d].stream, file })), { onProgress: (f) => post({ type: 'progress', f }) })
  post({ type: 'grouping' })
  const total = crossed.clashes.length
  // Deepest first: what does not fit is the least deep.
  crossed.clashes = crossed.clashes.slice(0, MAX_CLASHES)
  const kept = moved.map((m) => ({ ...m, clashes: m.clashes.filter((i) => i < MAX_CLASHES) }))
  post({ type: 'crossed', crossed, causes: causesOf(crossed.clashes, sides, kept), total, ...(back ? { files: put } : {}) }, back ? buffersOf(put) : [])
}

self.onmessage = (e: MessageEvent<RoundClashIn>): void => {
  const fail = (err: unknown): void => {
    const message = String((err as Error)?.message ?? err)
    post({ type: 'error', why: err instanceof TooBig || err instanceof RangeError || /memory|alloc|too large|array length/i.test(message) ? 'too-big' : 'unreadable', message })
  }
  try {
    if (e.data.type === 'read') void read(e.data.blob, e.data.maxFloats).catch(fail)
    else if (e.data.type === 'cross') crossAll(e.data.files, e.data.sides, e.data.places ?? [], !!e.data.back)
    else {
      const { arrived, others, place, waiting } = e.data
      post({ type: 'affected', measured: measure({ ...arrived, old: placedFile(arrived.old, place) }, others, (f) => post({ type: 'progress', f }), waiting) })
    }
  } catch (err) { fail(err) }
}
