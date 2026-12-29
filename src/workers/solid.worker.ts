// ─── solid.worker.ts ─────────────────────────────────────────────────────────
// The models of a project, once each, as something that a ray can meet
// (lib/evidence/solid.ts). It stays open while it is asked, and is closed by who
// opened it. The triangles never leave here.

import { defaultUnresolvedAxes } from '../lib/ifc-placement-axes'
import { IfcAPI } from 'web-ifc'
import { metresPerUnit } from '../lib/ifc-length-unit'
import type { Placing } from '../lib/evidence/fit'
import type { CameraPair, PhotoCamera, Pose } from '../lib/evidence/camera'
import { cornerNear, cornersIn, moved, pressed, sightIn, solidOf, type Solid } from '../lib/evidence/solid'
import { MAX_FLOATS } from '../lib/workspace/round-clash/basics'
import { readFile, TooBig, type ReadFile } from '../lib/workspace/round-clash/read'

// Single-threaded WASM (nested pthreads fail inside a worker), as clash-scan.worker.
;((): void => {
  const _orig = IfcAPI.prototype.Init
  IfcAPI.prototype.Init = function (locateFile) { return _orig.call(this, locateFile, true) }
})()

export interface SolidFile { d: string; blob: Blob; move: Placing | null }
export type SolidAsk =
  | { what: 'press'; camera: PhotoCamera; u: number; v: number }
  | { what: 'corner'; view: Pose; u: number; v: number; reach: [number, number] }
  | { what: 'corners'; view: Pose; apart: [number, number] }
  | { what: 'sight'; camera: PhotoCamera }
  | { what: 'pieces' }
  | { what: 'moved'; pairs: CameraPair[] }
export type SolidIn = { type: 'open'; files: SolidFile[] } | { type: 'ask'; id: number; ask: SolidAsk }
export type SolidLeft = { d: string; why: 'too-big' | 'unreadable' }
export type SolidOut = { type: 'progress'; f: number } | { type: 'open'; left: SolidLeft[]; pieces: number } | { type: 'answer'; id: number; value: unknown }
const post = (m: SolidOut): void => { (self as unknown as Worker).postMessage(m) }

let solid: Solid | null = null
async function open(files: SolidFile[]): Promise<void> {
  const api = new IfcAPI(), read: Array<{ d: string; file: ReadFile; move: Placing | null }> = [], left: SolidLeft[] = []; let floats = 0
  api.SetWasmPath(import.meta.env.DEV ? `${import.meta.env.BASE_URL}node_modules/web-ifc/` : import.meta.env.BASE_URL)
  await api.Init()
  for (const [i, { d, blob, move }] of files.entries()) try {
    const bytes = new Uint8Array(await blob.arrayBuffer()); defaultUnresolvedAxes(bytes)
    const unit = metresPerUnit(bytes), model = api.OpenModel(bytes); if (model < 0) throw new Error('not an IFC')
    const file = readFile(api, model, unit, { maxFloats: MAX_FLOATS - floats, onProgress: (f) => post({ type: 'progress', f: (i + f) / files.length }) })
    api.CloseModel(model); floats += file.positions.length; read.push({ d, file, move })
  } catch (e) { const said = String((e as Error)?.message ?? e); left.push({ d, why: e instanceof TooBig || e instanceof RangeError || /memory|alloc|too large|array length/i.test(said) ? 'too-big' : 'unreadable' }) }
  try { solid = solidOf(read) } catch { solid = null; left.push(...read.map(({ d }) => ({ d, why: 'too-big' as const }))) }
  post({ type: 'open', left, pieces: solid?.pieces.length ?? 0 })
}
const answer = (s: Solid, a: SolidAsk): unknown => (a.what === 'press' ? pressed(s, a.camera, a.u, a.v) : a.what === 'corner' ? cornerNear(s, a.view, a.u, a.v, a.reach) : a.what === 'corners' ? cornersIn(s, a.view, a.apart) : a.what === 'sight' ? sightIn(s, a.camera) : a.what === 'pieces' ? s.pieces.flatMap((p) => p.g || []) : moved(s, a.pairs))

self.onmessage = (e: MessageEvent<SolidIn>): void => {
  const m = e.data
  if (m.type === 'open') { open(m.files).catch(() => post({ type: 'open', left: m.files.map(({ d }) => ({ d, why: 'unreadable' })), pieces: 0 })); return }
  let value: unknown = null; try { if (solid) value = answer(solid, m.ask) } catch { /* nothing is there */ }
  post({ type: 'answer', id: m.id, value })
}
