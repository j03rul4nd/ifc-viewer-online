// ─── street-surface-runner ────────────────────────────────────────────────────
// Joins a district's streets in a worker, or here when there is none.
//
// Joining the asphalt is half the work of the road layer, about a second on a
// dense district. Sliced on the main thread it never blocks, but every slice is
// taken from the frames of somebody already moving the camera. In a worker it
// takes none. The function is the same one either way (street-surface), so what
// comes out does not depend on which path ran.

import { streetSurfaceSteps, type StreetSurfaceInput, type StreetSurfaces } from './street-surface'
import { packInput, unpackSurfaces, type Packed } from './street-surface-wire'
import type { Steps } from './steps'

/** The worker leaves its memory back after this long with nothing to join. */
const IDLE_MS = 20_000

/** Fewer pieces than this are joined sooner than a worker opens. */
const WORTH_IT = 30

type Reply = { id: number; surfaces?: Packed }

let worker: Worker | null = null
/** Set when the worker itself cannot run here: later layers do not try again. */
let broken = false
let idle: ReturnType<typeof setTimeout> | null = null
let lastId = 0
const waiting = new Map<number, (surfaces: Packed | null) => void>()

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
    worker = new Worker(new URL('../../workers/street-surface.worker.ts', import.meta.url), { type: 'module' })
  } catch { broken = true; return null }
  worker.onmessage = (e: MessageEvent<Reply>) => {
    const settle = waiting.get(e.data.id)
    waiting.delete(e.data.id)
    settle?.(e.data.surfaces ?? null)
    if (waiting.size === 0) idle = setTimeout(stop, IDLE_MS)
  }
  worker.onerror = () => { broken = true; stop() }
  worker.onmessageerror = () => { broken = true; stop() }
  return worker
}

/** `streetSurfaceSteps`, off the main thread. For builds that can wait (`runSliced`). */
export function* streetSurfacesElsewhere(input: StreetSurfaceInput): Steps<StreetSurfaces> {
  const pieces = input.spans.length + input.walks.length + input.pavement.length
  const w = pieces < WORTH_IT ? null : open()
  if (!w) return yield* streetSurfaceSteps(input)
  const packed = yield* packInput(input)
  let answer: Packed | null = null
  yield new Promise<void>((resolve) => {
    // It may have gone while the input was packed.
    if (worker !== w) { resolve(); return }
    const id = ++lastId
    waiting.set(id, (surfaces) => { answer = surfaces; resolve() })
    w.postMessage({ id, input: packed }, [packed.data.buffer])
  })
  return answer ? yield* unpackSurfaces(answer) : yield* streetSurfaceSteps(input)
}
