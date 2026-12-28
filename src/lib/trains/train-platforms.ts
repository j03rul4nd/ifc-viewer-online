// ─── train-platforms ──────────────────────────────────────────────────────────
// What the tracks of the map have on them now, as a source of the twin
// (`map:platforms`): one device per OpenStreetMap way, so that a display, a
// platform edge or a lamp of somebody's IFC can answer to the train beside it.
//
// It is worked out here from where the trains are drawn. It is as live, as
// recorded or as simulated as they are, and says which.
//
// PURE.

import type { TrainPlace } from './train-layer'
import type { TrainMode } from './train-feed'

export const PLATFORMS_URL = 'map:platforms'

export interface TrackRow {
  /** The mapped way, `w123`. */
  id: string
  state: 'standing' | 'coming' | 'clear'
  /** Number, line and next or present stop of the train that says so. */
  train: string
  line: string
  stop: string
  /** Minutes late, when its feed says. */
  delay_min: number | null
  /** `feed`: a source puts the train there. `worked-out`: its place between two answers. */
  basis: 'feed' | 'worked-out' | ''
  trains: Exclude<TrainMode, 'off'>
  updated: string
}

/** A train is coming when it is on the move to a stop on that track. The one that stands wins. */
export function trackRows(places: ReadonlyArray<TrainPlace>, ways: Iterable<string>, mode: Exclude<TrainMode, 'off'>, now: number): TrackRow[] {
  const best = new Map<string, TrainPlace>()
  for (const p of places) for (const w of p.ways) { const had = best.get(w); if (!had || (p.standing && !had.standing)) best.set(w, p) }
  const updated = new Date(now).toISOString()
  return [...new Set(ways)].map((id): TrackRow => {
    const p = best.get(id)
    if (!p) return { id, state: 'clear', train: '', line: '', stop: '', delay_min: null, basis: '', trains: mode, updated }
    return { id, state: p.standing ? 'standing' : 'coming', train: p.number, line: p.line, stop: p.stop, delay_min: p.delayS === null ? null : Math.round(p.delayS / 6) / 10, basis: p.reported ? 'feed' : 'worked-out', trains: mode, updated }
  })
}

let rows: ReadonlyArray<TrackRow> = []
export function setTracksHere(r: ReadonlyArray<TrackRow>): void { rows = r }
/** What the twin gets when it asks `map:platforms`. */
export const tracksHere = (): unknown => rows
