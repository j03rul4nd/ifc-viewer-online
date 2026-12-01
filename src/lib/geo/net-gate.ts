// ─── net-gate (T-359a, Offline fidelity profile) ─────────────────────────────
// One switch every map tile request goes through: basemap rasters and vector
// tiles, DEM tiles, the close-up ortho, TileJSON. While Offline is on, a
// request that the existing in-memory caches (tile LRU, imagery blobs, vector
// tile map, tilejson map) did not already answer is REFUSED here instead of
// going to the network: the tile stays a hole and the miss is counted, so the
// panel can say "no cached data".
//
// Workers import their own copy of this module; the host sends the flag with
// each message (`offline` on the paint and terrain requests).

/** Thrown (as a rejected fetch) for a request refused while offline. */
export class OfflineCacheMiss extends Error {
  constructor(url: string) {
    super(`offline: not cached (${url})`)
    this.name = 'OfflineCacheMiss'
  }
}

let offline = false
let misses = 0
const listeners = new Set<(misses: number) => void>()

export function setNetOffline(on: boolean): void {
  if (on === offline) return
  offline = on
  misses = 0
  for (const l of listeners) l(misses)
}

export function isNetOffline(): boolean {
  return offline
}

/** Tile requests refused since Offline was switched on. */
export function offlineMisses(): number {
  return misses
}

/** Count a miss reported by a worker (its own gate refused a tile). */
export function noteOfflineMiss(n = 1): void {
  misses += n
  for (const l of listeners) l(misses)
}

export function onOfflineMiss(fn: (misses: number) => void): () => void {
  listeners.add(fn)
  return () => { listeners.delete(fn) }
}

/** `fetch`, unless Offline is on: then a rejected OfflineCacheMiss, no request. */
export function gatedFetch(input: string, init?: RequestInit, impl: typeof fetch = fetch): Promise<Response> {
  if (offline) {
    noteOfflineMiss()
    return Promise.reject(new OfflineCacheMiss(input))
  }
  return impl(input, init)
}
