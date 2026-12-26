// ─── evidence-plan.worker.ts ─────────────────────────────────────────────────
// One IFC → its storeys and the plan of each one. Closed when it ends: a WASM
// heap only grows. What it gives back is small; the triangles never leave here.

import { defaultUnresolvedAxes } from '../lib/ifc-placement-axes'
import { IfcAPI } from 'web-ifc'
import { metresPerUnit } from '../lib/ifc-length-unit'
import { fitFactsOf, type FitFacts } from '../lib/evidence/fit-read'
import { scanIfc } from '../lib/federation-scan'
import { axesOf, type Axes } from '../lib/evidence/axis-read'
import { planOf, storeysOf, wholeOf, type CountedStorey, type Plan } from '../lib/evidence/plan'
import { roomsOf, type Room } from '../lib/evidence/rooms'
import { MAX_FLOATS } from '../lib/workspace/round-clash/basics'
import { readFile, TooBig } from '../lib/workspace/round-clash/read'

// Single-threaded WASM (nested pthreads fail inside a worker), as clash-scan.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

export type EvidencePlanOut =
  | { type: 'progress'; f: number }
  | { type: 'done'; storeys: CountedStorey[]; plans: Plan[]; rooms: Room[]; fit: FitFacts; axes?: Axes }
  | { type: 'error'; why: 'too-big' | 'unreadable'; message: string }
const post = (m: EvidencePlanOut, move: Transferable[] = []): void => { (self as unknown as Worker).postMessage(m, move) }

async function make(blob: Blob): Promise<void> {
  const api = new IfcAPI()
  api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
  await api.Init()
  let bytes: Uint8Array | null = new Uint8Array(await blob.arrayBuffer())
  // A direction that the file never defines would move every element after the first.
  defaultUnresolvedAxes(bytes)
  const unit = metresPerUnit(bytes), { unitName, toMetres, mapConversion, site, trueNorthDeg, grid } = scanIfc(bytes), model = api.OpenModel(bytes)
  bytes = null
  if (model < 0) throw new Error('not an IFC')
  const file = readFile(api, model, unit, { maxFloats: MAX_FLOATS, onProgress: (f) => post({ type: 'progress', f }) }), floors = storeysOf(file)
  // A bridge or a road has none, and it is a place all the same.
  const whole = floors.length ? null : wholeOf(file), storeys = whole ? [whole.storey] : floors, plans = whole ? [whole.plan] : floors.map((s, k) => planOf(file, s, floors[k + 1]?.z ?? null))
  let axes: Axes = { read: [], not: [] }; try { axes = axesOf(api, model, unit) } catch { /* none */ }
  // Without them the photos go on their plan all the same.
  let rooms: Room[] = []; try { rooms = roomsOf(api, model, unit, storeys) } catch { /* none */ }
  post({ type: 'done', storeys, plans, rooms, fit: fitFactsOf(file, { unitName, toMetres, mapConversion, site, trueNorthDeg, grid }), ...(!floors.length || axes.read.length || axes.not.length ? { axes } : {}) }, plans.flatMap((p) => [p.lines.buffer, p.of.buffer]))
}

self.onmessage = (e: MessageEvent<{ blob: Blob }>): void => {
  make(e.data.blob).catch((err: unknown) => {
    const message = String((err as Error)?.message ?? err)
    post({ type: 'error', why: err instanceof TooBig || err instanceof RangeError || /memory|alloc|too large|array length/i.test(message) ? 'too-big' : 'unreadable', message })
  })
}
