/**
 * The camera a link or a scene chose, on a map that takes a while.
 *
 * Opening the map flies to a view of its own, so the chosen camera goes in after
 * it. Waiting for the whole city as well left a slow computer on the wrong view
 * for a minute or more, and then moved the camera under somebody already looking
 * around. So: once when the map is open, again when everything is built (the
 * ground may have settled in between), and never after the person has acted.
 */
export interface LinkedCameraDeps {
  apply: () => void
  mapIsOn: () => boolean
  /** Calls back on every change; returns the way to stop. */
  onMapChange: (cb: () => void) => () => void
  /** Where the person acts: the window. */
  input: Pick<EventTarget, 'addEventListener' | 'removeEventListener'>
}

export interface LinkedCamera {
  /** Everything is built. */
  settled: () => void
  stop: () => void
}

const ACTS = ['pointerdown', 'wheel', 'keydown'] as const

export function holdLinkedCamera(d: LinkedCameraDeps): LinkedCamera {
  let placed = false, acted = false
  // Before the camera is in place an act is something else: the map's consent.
  const act = (): void => { if (placed) acted = true }
  const place = (): void => {
    if (placed || !d.mapIsOn()) return
    placed = true
    off()
    d.apply()
  }
  const off = d.onMapChange(place)
  for (const a of ACTS) d.input.addEventListener(a, act, { capture: true, passive: true })
  place()
  const stop = (): void => {
    off()
    for (const a of ACTS) d.input.removeEventListener(a, act, { capture: true })
  }
  return { settled: () => { if (!acted) d.apply(); stop() }, stop }
}
