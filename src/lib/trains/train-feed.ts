// ─── train-feed ───────────────────────────────────────────────────────────────
// Trains as a source of the operational twin. A real feed and the simulator are
// the same thing to it: a URL that answers a list of `odpt:Train`, polled,
// recorded and shown like any other source. The map only reads its readings.

import { metricOf, type DeviceSource, type Reading } from '../twin/devices'
import type { FeedStation, TrainRecord } from './train-service'

export const TRAIN_SOURCE_ID = 'map-trains'
export const SIM_TRAINS = 'sim:trains'
export type TrainMode = 'off' | 'live' | 'simulated'

const ODPT = 'https://api-public.odpt.org/api/v4'
export const TOEI_TRAINS_URL = `${ODPT}/odpt:Train?odpt:operator=odpt.Operator:Toei`
export const TOEI_STATIONS_URL = `${ODPT}/odpt:Station?odpt:operator=odpt.Operator:Toei`
export const TOEI_CREDIT = 'Bureau of Transportation, Tokyo Metropolitan Government, via ODPT (CC BY 4.0)'

/** Where the only train feed without a key has lines. */
export const inTokyo = (lat: number, lon: number): boolean => lat > 35.5 && lat < 35.83 && lon > 139.55 && lon < 139.95

export function trainSource(mode: Exclude<TrainMode, 'off'>, name: string): DeviceSource {
  return {
    id: TRAIN_SOURCE_ID, name, url: mode === 'live' ? TOEI_TRAINS_URL : SIM_TRAINS, intervalS: 30, enabled: true,
    mapping: { listPath: '', idField: 'owl:sameAs', timeField: 'dc:date' },
  }
}

export const trainModeOf = (sources: ReadonlyArray<DeviceSource>): TrainMode => {
  const s = sources.find((x) => x.id === TRAIN_SOURCE_ID)
  return !s?.enabled ? 'off' : s.url === SIM_TRAINS ? 'simulated' : 'live'
}

/** The trains of the last answer: what a source once said about a train that has gone home stays behind. */
export function trainRecords(readings: Iterable<Reading>): TrainRecord[] {
  const all: TrainRecord[] = []
  for (const r of readings) {
    if (r.sourceId !== TRAIN_SOURCE_ID) continue
    const say = (f: string): string => { const v = metricOf(r, f); return v === null || v === undefined ? '' : String(v) }
    const from = say('odpt:fromStation'), railway = say('odpt:railway')
    if (!from || !railway) continue
    all.push({ id: r.deviceId, railway, from, to: say('odpt:toStation') || null, direction: say('odpt:railDirection'), number: say('odpt:trainNumber'), at: r.at })
  }
  const newest = all.reduce((m, r) => Math.max(m, r.at), 0)
  return all.filter((r) => newest - r.at < 45_000)
}

export function feedStations(body: unknown): Array<Omit<FeedStation, 'x' | 'y'> & { lat: number; lon: number }> {
  if (!Array.isArray(body)) return []
  return body.flatMap((s: Record<string, unknown>) => {
    const lat = Number(s?.['geo:lat']), lon = Number(s?.['geo:long']), id = s?.['owl:sameAs'], railway = s?.['odpt:railway']
    return Number.isFinite(lat) && Number.isFinite(lon) && typeof id === 'string' && typeof railway === 'string'
      ? [{ id, railway, name: String(s['dc:title'] ?? ''), lat, lon }] : []
  })
}
