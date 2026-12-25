// ─── ski-source ───────────────────────────────────────────────────────────────
// The states of lifts and pistes as sources of the operational twin: one address, read
// twice (its `lifts` and its `runs`), polled, recorded and bound to elements of an IFC
// like any other. The simulator is `sim:ski-day`; a resort's own feed of the same shape
// takes its place by its address alone. The map only reads their readings.

import { metricOf, type DeviceSource, type Reading } from '../twin/devices'
import type { SkiAnswer } from './ski-states'

export const SKI_LIFTS_SOURCE = 'map-ski-lifts', SKI_RUNS_SOURCE = 'map-ski-runs'
export const SIM_SKI_DAY = 'sim:ski-day'
export type SkiMode = 'off' | 'feed' | 'simulated'

export function skiSources(url: string, name: string): DeviceSource[] {
  return [[SKI_LIFTS_SOURCE, 'lifts'], [SKI_RUNS_SOURCE, 'runs']].map(([id, listPath]) => ({
    id, name, url, intervalS: url === SIM_SKI_DAY ? 5 : 60, enabled: true, mapping: { listPath, idField: 'id', timeField: 'updatedAt' },
  }))
}

export const skiModeOf = (sources: ReadonlyArray<DeviceSource>): SkiMode => {
  const s = sources.find((x) => x.id === SKI_LIFTS_SOURCE)
  return !s?.enabled ? 'off' : s.url === SIM_SKI_DAY ? 'simulated' : 'feed'
}

/** The readings back as one answer, each entry with the time it was last said. */
export function answerOf(readings: Iterable<Reading>): (SkiAnswer & { at: number }) | null {
  const out = { lifts: [] as SkiAnswer['lifts'], runs: [] as SkiAnswer['runs'] }
  let at = 0
  for (const r of readings) {
    const list = r.sourceId === SKI_LIFTS_SOURCE ? out.lifts : r.sourceId === SKI_RUNS_SOURCE ? out.runs : null
    if (!list) continue
    const say = (f: string): string => { const v = metricOf(r, f); return v === null || v === undefined ? '' : String(v) }
    at = Math.max(at, r.at)
    list.push({ id: r.deviceId, osmRef: say('osmRef') || undefined, name: say('name') || r.deviceId, status: say('status') || say('state'), updatedAt: new Date(r.at).toISOString() })
  }
  return at > 0 ? { resortId: '', updatedAt: new Date(at).toISOString(), at, ...out } : null
}
