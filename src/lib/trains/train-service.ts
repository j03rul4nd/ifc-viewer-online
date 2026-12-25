// ─── train-service ────────────────────────────────────────────────────────────
// Which track a train of the feed is on, and where its stations are along it.
//
// ODPT answers name a railway, a station a train has left and the one it goes
// to. Here those names meet the mapped tracks: a service is one track in its
// running direction with the stations it passes, off the map included, so a
// train comes in from the edge at the time it should.
//
// PURE.

import { nearestOnTrack, platformStops, trackAt, type P3, type Track } from './rail-tracks'

export interface ServiceStop { station: string; name: string; /** Metres along the direction of travel. */ u: number }

export interface Service {
  /** `odpt:railway`. */
  railway: string
  /** `odpt:railDirection`; made up for simulated trains. */
  direction: string
  line: string
  colour?: string
  track: Track
  /** The way of travel along the track's points; u = dir × s. */
  dir: 1 | -1
  /** That is the way trains run on this track, as far as the map says. */
  proper: boolean
  /** In the order of travel. */
  stops: ServiceStop[]
  cars: number
}

export interface NamedPlace { name: string; x: number; y: number }

/** A stop that is not on the map lies this far past the end of the track. */
const BEYOND_M = 900
const MAX_CARS = 12

function carsFor(track: Track, spans: ReadonlyArray<{ from: number; to: number }>): number {
  if (track.system === 'tram') return 1
  const room = spans.length > 0 ? Math.max(...spans.map((p) => p.to - p.from)) : 200
  return Math.max(track.system === 'light_rail' ? 2 : 4, Math.min(MAX_CARS, Math.floor(room / 20.5)))
}

const nearestName = (places: ReadonlyArray<NamedPlace>, p: { x: number; y: number }): string | null => {
  let best: NamedPlace | null = null, bd = 450
  for (const q of places) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q } }
  return best?.name ?? null
}

/**
 * Services for the lines as mapped, for places whose trains nobody publishes:
 * one track each way per line, its platforms and a stop past either edge.
 */
export function mappedServices(
  tracks: ReadonlyArray<Track>, platforms: ReadonlyArray<ReadonlyArray<P3>>, places: ReadonlyArray<NamedPlace>,
  opts: { underground?: boolean; leastM?: number } = {},
): Service[] {
  // One each way: which way is seen from the first track of the line, not from
  // how each was drawn.
  const best = new Map<string, Track>(), axis = new Map<string, { x: number; y: number }>()
  for (const t of tracks) {
    if (!t.line || t.length < (opts.leastM ?? 350)) continue
    if (!opts.underground && t.tunnelM > t.length * 0.5) continue
    const a = t.pts[0], b = t.pts[t.pts.length - 1], go = { x: (b.x - a.x) * t.runs, y: (b.y - a.y) * t.runs }
    const ref = axis.get(t.line) ?? go
    axis.set(t.line, ref)
    const k = `${t.line}|${ref.x * go.x + ref.y * go.y >= 0 ? 'Outbound' : 'Inbound'}`, had = best.get(k)
    if (!had || t.length > had.length) best.set(k, t)
  }
  const out: Service[] = []
  for (const [k, t] of best) {
    const spans = platformStops(t, platforms), dir = t.runs
    const id = (n: string): string => `sim.Station:${t.line}.${n}`
    const stops = spans.map((p, i) => {
      const name = nearestName(places, trackAt(t, p.s)) ?? `${i + 1}`
      return { station: id(name), name, u: dir * p.s }
    }).sort((a, b) => a.u - b.u)
    const start = dir === 1 ? 0 : -t.length, end = start + t.length
    const ends = k.endsWith('Outbound') ? ['a', 'b'] : ['b', 'a']
    out.push({
      railway: `sim.Railway:${t.line}`, direction: `sim.RailDirection:${k.slice(k.lastIndexOf('|') + 1)}`,
      line: t.line!, colour: t.colour, track: t, dir, proper: true, cars: carsFor(t, spans),
      stops: [
        { station: id(`off-map-${ends[0]}`), name: '', u: start - BEYOND_M / 2 },
        ...stops.filter((s, i) => i === 0 || s.station !== stops[i - 1].station),
        { station: id(`off-map-${ends[1]}`), name: '', u: end + BEYOND_M / 2 },
      ],
    })
  }
  return out
}

export interface FeedStation { id: string; railway: string; name: string; x: number; y: number }

/** How the map names the lines whose trains Tokyo publishes without a key. */
export const TOEI_LINES: Record<string, RegExp> = {
  'odpt.Railway:Toei.Oedo': /大江戸線/,
  'odpt.Railway:Toei.Asakusa': /浅草線/,
  'odpt.Railway:Toei.Mita': /三田線/,
  'odpt.Railway:Toei.Shinjuku': /都営.*新宿線/,
  'odpt.Railway:Toei.Arakawa': /荒川線|さくらトラム/,
  'odpt.Railway:Toei.NipporiToneri': /日暮里・舎人/,
}

/** Services for railways a feed speaks of: its stations put on the mapped tracks. */
export function feedServices(
  tracks: ReadonlyArray<Track>, platforms: ReadonlyArray<ReadonlyArray<P3>>, stations: ReadonlyArray<FeedStation>,
  lines: Record<string, RegExp> = TOEI_LINES,
): Service[] {
  const out: Service[] = []
  for (const [railway, named] of Object.entries(lines)) {
    const own = stations.filter((s) => s.railway === railway)
    if (own.length === 0) continue
    for (const t of tracks) {
      if (!t.line || !named.test(t.line) || t.length < 250) continue
      const spans = platformStops(t, platforms), at: Array<{ id: string; name: string; s: number }> = []
      for (const st of own) {
        const n = nearestOnTrack(t, st.x, st.y)
        const past = n.s < 1 || n.s > t.length - 1
        if (n.d < 160 && !past) {
          const p = spans.find((q) => n.s > q.from - 60 && n.s < q.to + 60)
          at.push({ id: st.id, name: st.name, s: p ? p.s : n.s })
        } else if (past) at.push({ id: st.id, name: st.name, s: n.s < 1 ? -n.d : t.length + n.d })
      }
      if (!at.some((a) => a.s > 0 && a.s < t.length) && at.length < 2) continue
      for (const dir of [t.runs, -t.runs as 1 | -1]) out.push({
        railway, direction: '', line: t.line, colour: t.colour, track: t, dir, proper: dir === t.runs, cars: carsFor(t, spans),
        stops: at.map((a) => ({ station: a.id, name: a.name, u: dir * a.s })).sort((a, b) => a.u - b.u),
      })
    }
  }
  return out
}

/** One `odpt:Train`, the fields that place it. */
export interface TrainRecord {
  id: string
  railway: string
  direction: string
  from: string
  to: string | null
  number: string
  /** When the feed made it, ms. */
  at: number
}

/** Puts every train of an answer on its service, and remembers which way each direction runs. */
export class ServiceFinder {
  private readonly of = new Map<string, Service>()
  private readonly byWay = new Map<string, Service>()
  constructor(private readonly services: ReadonlyArray<Service>) {}

  find(r: TrainRecord): { service: Service; at: number } | { service: Service; from: number; to: number } | null {
    const way = `${r.railway}|${r.direction}`
    const stop = (s: Service, id: string): number | undefined => s.stops.find((x) => x.station === id)?.u
    if (r.to) {
      const fits = this.services.flatMap((s) => {
        const a = s.railway === r.railway ? stop(s, r.from) : undefined, b = s.railway === r.railway ? stop(s, r.to!) : undefined
        return a !== undefined && b !== undefined && a < b ? [{ service: s, from: a, to: b }] : []
      })
      const last = this.of.get(r.id)
      const best = fits.sort((x, y) => Number(y.service.proper) - Number(x.service.proper) || Number(y.service === last) - Number(x.service === last) || (x.to - x.from) - (y.to - y.from))[0]
      if (!best) return null
      this.of.set(r.id, best.service); this.byWay.set(way, best.service)
      return best
    }
    // Standing: which platform is not said. The one its own way uses.
    const service = [this.of.get(r.id), this.byWay.get(way), this.services.find((s) => s.railway === r.railway && s.direction !== '' && s.direction === r.direction)]
      .find((s) => s && stop(s, r.from) !== undefined)
    if (!service) return null
    this.of.set(r.id, service)
    return { service, at: stop(service, r.from)! }
  }
}
