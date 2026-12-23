// ─── hillshade-worker ─────────────────────────────────────────────────────────
// The page's side of hillshade.worker: one worker for the session, started by
// the first relief tile. Apart from raster-sources because other workers import
// that file, and a worker started from there would be bundled into each of them.

import { shadedImage, type ShadeJob } from './raster-sources'
import type { ShadeRequest, ShadeResponse } from '../../../workers/hillshade.worker'
import { isNetOffline } from '../net-gate'

let worker: Worker | null = null
let broken = false
let nextId = 1
const waiting = new Map<number, { job: ShadeJob; done: (image: Promise<ImageBitmap | null> | ImageBitmap | null) => void }>()

function start(): Worker {
  const w = new Worker(new URL('../../../workers/hillshade.worker.ts', import.meta.url), { type: 'module' })
  w.onmessage = (e: MessageEvent<ShadeResponse>) => {
    waiting.get(e.data.id)?.done(e.data.image)
    waiting.delete(e.data.id)
  }
  // It did not load (an old cached page after a deploy): shade here instead.
  w.onerror = () => {
    broken = true
    w.terminate()
    worker = null
    for (const { job, done } of waiting.values()) done(shadedImage(job))
    waiting.clear()
  }
  return w
}

/** `shadedImage`, off the main thread where the browser can. */
export function shadeOffThread(job: ShadeJob): Promise<ImageBitmap | null> {
  // Offline there is nothing to fetch, and the page counts what it had to refuse.
  if (broken || isNetOffline() || typeof Worker === 'undefined' || typeof OffscreenCanvas === 'undefined') return shadedImage(job)
  worker ??= start()
  const id = nextId++
  return new Promise((done) => {
    waiting.set(id, { job, done })
    worker!.postMessage({ id, job } satisfies ShadeRequest)
  })
}
