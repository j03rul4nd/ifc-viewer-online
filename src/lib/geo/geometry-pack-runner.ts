// ─── geometry-pack-runner ─────────────────────────────────────────────────────
// Packs a mesh in a worker, or here in slices when there is none. The function is
// the same one either way (geometry-pack).
//
// The worker gets a copy: the mesh as built is what stays on screen if the worker
// dies, so its arrays are never given away.

import { packSteps, type PackArray, type PackAttribute, type PackedCell, type PackSource } from './geometry-pack'
import type { Steps } from './steps'

const IDLE_MS = 20_000
/** Fewer corners than this are packed sooner than they are copied. */
const WORTH_IT = 6_000
/** Nothing takes this long; a worker that says nothing is a dead one. */
const LOST_AFTER_MS = 60_000

type Reply = { id: number; cells: PackedCell[] | null }

let worker: Worker | null = null
let broken = false
let idle: ReturnType<typeof setTimeout> | null = null
let lastId = 0
const waiting = new Map<number, (cells: PackedCell[] | null) => void>()

function stop(): void {
  worker?.terminate()
  worker = null
  for (const settle of waiting.values()) settle(null)
  waiting.clear()
}

function open(): Worker | null {
  if (idle !== null) { clearTimeout(idle); idle = null }
  if (worker || broken || typeof Worker === 'undefined') return worker
  try {
    worker = new Worker(new URL('../../workers/geometry-pack.worker.ts', import.meta.url), { type: 'module' })
  } catch { broken = true; return null }
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const settle = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    settle?.(e.data.cells)
    if (waiting.size === 0) idle = setTimeout(stop, IDLE_MS)
  }
  worker.onerror = () => { broken = true; stop() }
  worker.onmessageerror = () => { broken = true; stop() }
  return worker
}

/** `packSteps`, off the main thread. For builds that can wait (`runSliced`). */
export function* packElsewhere(src: PackSource, metre: number, ordered: boolean[], cells = false): Steps<PackedCell[] | null> {
  const corners = src.index?.length ?? src.attributes.position.array.length / 3
  const w = corners < WORTH_IT ? null : open()
  if (!w) return yield* packSteps(src, { metre, cells, ordered: (i) => ordered[i] ?? false })
  const attributes: Record<string, PackAttribute> = {}
  const copies = new Map<PackArray, PackArray>()
  for (const [name, a] of Object.entries(src.attributes)) {
    let copy = copies.get(a.array)
    if (!copy) { copy = a.array.slice() as PackArray; copies.set(a.array, copy); yield }
    attributes[name] = { ...a, array: copy }
  }
  const index = src.index?.slice() ?? null
  yield
  let answer: PackedCell[] | null = null
  yield new Promise<void>((resolve) => {
    // It may have gone while the arrays were copied.
    if (worker !== w) { resolve(); return }
    const id = ++lastId
    const lost = setTimeout(() => { broken = true; stop() }, LOST_AFTER_MS)
    waiting.set(id, (cells) => { clearTimeout(lost); answer = cells; resolve() })
    const buffers = [...copies.values(), ...(index ? [index] : [])].map((x) => x.buffer as ArrayBuffer)
    w.postMessage({ id, src: { attributes, index, groups: src.groups, ranges: src.ranges }, metre, ordered, cells }, buffers)
  })
  return answer
}
