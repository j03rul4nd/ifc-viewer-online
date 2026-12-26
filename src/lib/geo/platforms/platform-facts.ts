// ─── platform-facts ───────────────────────────────────────────────────────────
// What the map says of a platform besides its outline: its numbers, its floor,
// what stands on it, and which station it belongs to.
//
// PURE. Nothing here is guessed: what nobody mapped is left out, and whoever
// draws a usual thing in its place marks it as usual.

import type { LatLonPoint, OsmFeature } from '../osm-features'
import { inJapan } from '../japanese-precincts'

export interface PlatformFacts {
  /** The numbers of its sides, as they are signed: ['9', '10']. */
  numbers: string[]
  /** Its station as written on the wall, and in Latin letters where those differ and are mapped. */
  name?: string
  latin?: string
  surface?: 'tiles' | 'asphalt' | 'concrete'
  /** `no` is an answer too; undefined is nobody said. */
  bench?: boolean
  bin?: boolean
  board?: boolean
  /** Drinks machines are on every platform there, and on few elsewhere. */
  machines?: boolean
}

const yes = (v: string | undefined): boolean | undefined => (v === undefined ? undefined : v !== 'no')
const PAVED = /^(paving_stones|sett|tiles?|ceramic|marble|granite|bricks?)/

export function platformFacts(t: Record<string, string>): PlatformFacts {
  const s = t['surface'], out: PlatformFacts = {
    numbers: (t['ref'] ?? t['local_ref'] ?? '').split(/[;,/]/).map((n) => n.trim()).filter((n) => n.length > 0 && n.length <= 4).slice(0, 4),
  }
  if (s && PAVED.test(s)) out.surface = 'tiles'
  else if (s === 'asphalt') out.surface = 'asphalt'
  else if (s && /^concrete/.test(s)) out.surface = 'concrete'
  const bench = yes(t['bench']), bin = yes(t['bin']), board = yes(t['departures_board'] ?? t['passenger_information_display'])
  if (bench !== undefined) out.bench = bench
  if (bin !== undefined) out.bin = bin
  if (board !== undefined) out.board = board
  return out
}

const NOT_LATIN = /[\u0370-\u1fff\u2e80-\uffef]/
/** A station further from its platform than this is another one. */
const STATION_M = 260

interface Raw { type?: string; lat?: number; lon?: number; tags?: Record<string, string>; bounds?: { minlat: number; minlon: number; maxlat: number; maxlon: number }; geometry?: LatLonPoint[] }

/** Say on every platform the name of its station: its own tag, else the nearest station of its kind. */
export function namePlatforms(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const mine = features.filter((f) => f.style.platformFacts && f.ring && f.ring.length >= 3)
  if (mine.length === 0) return
  const names = new Map<string, string>(), stations: Array<{ name: string; metro: boolean; tram: boolean; at: LatLonPoint }> = []
  for (const raw of elements) {
    const e = raw as Raw, t = e?.tags, name = t?.['name']
    if (!t || !name || !(t['railway'] || t['public_transport'])) continue
    const latin = t['name:en'] ?? t['name:ja_rm'] ?? t['name:ja-Latn']
    if (NOT_LATIN.test(name) && latin && !names.has(name)) names.set(name, latin)
    if (!/^(station|halt|tram_stop)$/.test(t['railway'] ?? '')) continue
    const at = e.lat !== undefined && e.lon !== undefined ? { lat: e.lat, lon: e.lon } : e.geometry?.length ? middle(e.geometry) : null
    if (at) stations.push({ name, metro: t['station'] === 'subway' || t['subway'] === 'yes', tram: t['railway'] === 'tram_stop', at })
  }
  for (const f of mine) {
    const facts = f.style.platformFacts!, c = middle(f.ring!), kx = 111_320 * Math.cos((c.lat * Math.PI) / 180)
    if (inJapan(c.lat, c.lon)) facts.machines = true
    // `9・10番線ホーム` names the platform and not the station.
    let name = f.name && !/\d|ホーム|番線|andén|andana|quai|gleis|platform/i.test(f.name) ? f.name : undefined
    if (!name) {
      const under = f.vertical?.structure === 'tunnel' || (f.vertical?.layer ?? 0) < 0, of = f.style.platformTracks?.map((id) => features.find((x) => x.id === id)?.style.railSystem)[0]
      let best = STATION_M
      for (const s of stations) {
        // An underground's station over a platform in the open is seldom its own.
        const d = Math.min(...f.ring!.map((p) => Math.hypot((p.lon - s.at.lon) * kx, (p.lat - s.at.lat) * 111_132)))
          + (s.metro !== (under || of === 'subway') ? 90 : 0) + (s.tram !== (of === 'tram') ? 120 : 0)
        if (d < best) { best = d; name = s.name }
      }
    }
    if (!name) continue
    facts.name = name
    const latin = names.get(name)
    if (latin) facts.latin = latin.replace(/\s+station$/i, '')
  }
}

function middle(ring: ReadonlyArray<LatLonPoint>): LatLonPoint {
  return { lat: ring.reduce((s, p) => s + p.lat, 0) / ring.length, lon: ring.reduce((s, p) => s + p.lon, 0) / ring.length }
}
