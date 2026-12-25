// ─── station-roofs ────────────────────────────────────────────────────────────
// HOW HIGH A ROOF IS WHEN TRAINS RUN UNDER IT. Pure.
//
// Canopies and train sheds are seldom mapped with a height, and the usual guess
// for a roof, three metres, left platforms with two metres of headroom and
// trains going through the canopy. What a roof stands over tells a better least
// height: a platform, a track with its wire, a hall of many tracks. Only guessed
// heights are raised, and they stay guesses. A mapped height is never touched.

import type { LatLonPoint, OsmFeature } from './osm-features'

type V = { x: number; y: number }

/** A platform's own height, people, and the canopy's beams. */
const OVER_PLATFORM_M = 4.4
/** Train, wire and the roof's structure. */
const OVER_TRACK_M = 6.8
const OVER_TRAM_M = 5.6
/** A hall spans its tracks: the more of them, the deeper its roof. */
const HALL_M = 7.5, HALL_PER_TRACK_M = 0.6, HALL_MAX_M = 14
/** Track under a roof that counts: less is an outline brushing past. */
const MIN_INSIDE_M = 6

const inRing = (p: V, ring: ReadonlyArray<V>): boolean => {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** Raise guessed roofs, in place, to clear the platforms and tracks under them. */
export function clearTracksUnderRoofs(features: ReadonlyArray<OsmFeature>): void {
  const onGround = (f: OsmFeature): boolean => !f.vertical || f.vertical.structure === 'ground' || f.vertical.structure === 'covered'
  const rails = features.filter((f) => f.kind === 'rail' && f.ring && f.ring.length >= 2 && onGround(f))
  if (rails.length === 0) return
  const o = rails[0].ring![0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180)
  const plan = (p: LatLonPoint): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * 111_132 })
  // A point every three metres of track and of platform edge, in cells.
  const CELL = 40, STEP = 3
  const cells = new Map<string, Array<V & { of: number }>>()
  rails.forEach((f, of) => {
    const line = f.ring!.map(plan)
    if (f.style.railKind === 'platform' && line.length > 2) line.push(line[0])
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / STEP))
      for (let k = 0; k < n; k++) {
        const p = { x: a.x + ((b.x - a.x) * (k + 0.5)) / n, y: a.y + ((b.y - a.y) * (k + 0.5)) / n, of }
        const key = `${Math.floor(p.x / CELL)}:${Math.floor(p.y / CELL)}`, had = cells.get(key)
        if (had) had.push(p); else cells.set(key, [p])
      }
    }
  })
  const quays = rails.filter((f) => f.style.railKind === 'platform' && f.ring!.length > 2).map((f) => f.ring!.map(plan))
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || !f.height.estimated || (f.height.minHeightM ?? 0) > 0) continue
    if (f.height.heightM >= HALL_MAX_M) continue
    const ring = f.ring.map(plan)
    let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity
    for (const p of ring) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); y0 = Math.min(y0, p.y); y1 = Math.max(y1, p.y) }
    const under = new Map<number, number>()
    for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i++) for (let j = Math.floor(y0 / CELL); j <= Math.floor(y1 / CELL); j++) {
      for (const p of cells.get(`${i}:${j}`) ?? []) {
        if (p.x >= x0 && p.x <= x1 && p.y >= y0 && p.y <= y1 && inRing(p, ring)) under.set(p.of, (under.get(p.of) ?? 0) + STEP)
      }
    }
    // A canopy is narrower than its platform: it holds none of the platform's edge.
    const middle = { x: (ring[0].x + ring[1].x + ring[2].x) / 3, y: (ring[0].y + ring[1].y + ring[2].y) / 3 }
    let tracks = 0, least = f.style.openCanopy && quays.some((q) => inRing(ring[0], q) || inRing(middle, q)) ? OVER_PLATFORM_M : 0
    for (const [of, m] of under) {
      if (m < MIN_INSIDE_M) continue
      const s = rails[of].style
      if (s.railKind === 'platform') { if (f.style.openCanopy) least = Math.max(least, OVER_PLATFORM_M); continue }
      if (s.railSystem === 'tram') least = Math.max(least, OVER_TRAM_M)
      else { tracks++; least = Math.max(least, OVER_TRACK_M) }
    }
    if (tracks > 1 && !f.style.openCanopy) least = Math.min(HALL_MAX_M, HALL_M + HALL_PER_TRACK_M * tracks)
    if (least > f.height.heightM) f.height = { ...f.height, heightM: least, basis: 'guess' }
  }
}
