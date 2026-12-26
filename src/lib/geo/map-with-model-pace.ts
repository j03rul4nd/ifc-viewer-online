// ─── map-with-model-pace ──────────────────────────────────────────────────────
// Who works when a heavy model and the city both want the main thread.
//
// The city is built in slices of the main thread; the engine's tiles go up to the
// card on it too, four milliseconds a frame. Together, opening a file with the
// map on was a page that answered in bursts. The model comes first: while its
// tiles arrive, or a file is being converted, the city takes shorter turns with
// rests between them. It never stops, so neither can starve the other.
//
// render-scheduler asks here each time a builder gives the thread back.

export interface PaceSigns {
  /** A file is being read or converted. */
  converting: boolean
  /** Tiles of a model arrived within TILE_QUIET_MS. */
  tiles: boolean
  /** The camera is moving, and the model is one worth giving way to. */
  moving: boolean
}

/** Rest after a slice of city work, ms. A slice is 12: this is its share of the thread. */
export const REST_TILES_MS = 60
export const REST_CONVERT_MS = 24
export const REST_MOVING_MS = 30
/** Tiles come in bursts; a gap this long and the model has what it asked for. */
export const TILE_QUIET_MS = 350
/** A city does not start under a model that is still arriving, but for no longer than this. */
export const MODEL_FIRST_MS = 6_000

export function restMs(s: PaceSigns): number {
  return Math.max(s.tiles ? REST_TILES_MS : 0, s.converting ? REST_CONVERT_MS : 0, s.moving ? REST_MOVING_MS : 0)
}

let signs: (() => PaceSigns) | null = null

/** geo-system says how to read the signs while the map is on; null when it goes. */
export function setPace(read: (() => PaceSigns) | null): void { signs = read }

/** A rest for the builder that is giving way, or null when nobody else needs the thread. */
export function paceRest(): Promise<void> | null {
  if (!signs) return null
  const ms = restMs(signs())
  return ms > 0 ? new Promise((done) => { setTimeout(done, ms) }) : null
}

/** Resolves when the model's tiles have stopped arriving, or after `cap`. */
export async function modelFirst(alive: () => boolean, cap = MODEL_FIRST_MS, now: () => number = () => performance.now()): Promise<void> {
  const until = now() + cap
  while (signs?.().tiles && alive() && now() < until) await new Promise((done) => { setTimeout(done, 80) })
}
