// ─── plaza paving ─────────────────────────────────────────────────────────────
// HOW A SQUARE IS DRAWN AS ONE FLOOR, NOT AS A ROUTING DIAGRAM ON A PATCHWORK.
//
// Measured on Plaça de Catalunya, which is how this came up. The square is
// mapped the way OSM asks squares to be mapped:
//
//   - the floor is FOUR `highway=pedestrian` + `area=yes` polygons (and a
//     multipolygon) that meet edge to edge;
//   - across that floor run 60 `highway=footway` ways, 1.6–2 m wide, radiating
//     from the centre and ringing it. They are there for ROUTING — so a router
//     can cross the square — and say nothing about the paving. There is no
//     path there to see; it is one continuous floor.
//
// Two artefacts came out of that, and both read as "the map underneath is
// showing through":
//
//   1. Every footway was drawn as a 2 m ribbon with its own edge shading, so
//      the square wore a spider's web of grey lines — the same web the raster
//      basemap prints, which is why it was taken for the tile.
//   2. Each floor polygon is densified and split against the DEM on its OWN
//      budget, so two neighbours do not share the vertices along the edge they
//      share. On any slope their edges sit at slightly different heights, and
//      seen at an angle the step between them is a hairline crack straight
//      through to the terrain — a long dark line across the square.
//
// The answers, both pure and both here:
//
//   - `routingOverPaving` names the walkways that lie wholly on a paved
//     pedestrian area, so the builder can leave them out. Wholly: a path that
//     leaves the square, a crossing, a flight of steps or anything carried on a
//     structure is real and is kept.
//   - `outsetRing` grows a floor polygon by a few decimetres, so neighbours
//     overlap instead of abutting and no crack can open between them.
//   - `pavedAreaOrder` draws the big floors first and the small things set into
//     them — a mosaic, an island, a court — after, so they land on top.

import type { LatLonPoint, OsmFeature } from './osm-features'
import { pointInLatLonRing, SURFACE_ROUGHNESS } from './osm-features'

/** Is this feature a paved pedestrian FLOOR — a square, an esplanade? */
export function isPedestrianFloor(f: OsmFeature): boolean {
  return f.kind === 'road' && f.widthM === undefined && !!f.ring && f.ring.length >= 3
    && f.style.roadClass === 'pedestrian' && !f.style.parking && !f.style.court
    && !f.style.accessKind && f.vertical?.structure !== 'tunnel'
}

/** Could this walkway be a routing line drawn across a floor? */
function isRoutingCandidate(f: OsmFeature): boolean {
  if (f.kind !== 'road' || f.widthM === undefined || !f.ring || f.ring.length < 2) return false
  if (f.style.roadClass !== 'pedestrian') return false
  // Paint, stairs and lifts are things you SEE on a square.
  if (f.style.crossing || f.style.accessKind) return false
  const structure = f.vertical?.structure
  if (structure && structure !== 'ground') return false
  if ((f.vertical?.layer ?? 0) !== 0) return false
  return true
}

interface Floor {
  ring: ReadonlyArray<LatLonPoint>
  holes: ReadonlyArray<ReadonlyArray<LatLonPoint>>
  minLat: number; maxLat: number; minLon: number; maxLon: number
}

function floorOf(f: OsmFeature): Floor {
  let minLat = Infinity; let maxLat = -Infinity; let minLon = Infinity; let maxLon = -Infinity
  for (const p of f.ring!) {
    if (p.lat < minLat) minLat = p.lat
    if (p.lat > maxLat) maxLat = p.lat
    if (p.lon < minLon) minLon = p.lon
    if (p.lon > maxLon) maxLon = p.lon
  }
  return { ring: f.ring!, holes: f.holes ?? [], minLat, maxLat, minLon, maxLon }
}

function onFloor(p: LatLonPoint, floors: ReadonlyArray<Floor>): boolean {
  for (const fl of floors) {
    if (p.lat < fl.minLat || p.lat > fl.maxLat || p.lon < fl.minLon || p.lon > fl.maxLon) continue
    if (!pointInLatLonRing(p, fl.ring)) continue
    if (fl.holes.some((h) => h.length >= 3 && pointInLatLonRing(p, h))) continue
    return true
  }
  return false
}

/**
 * Ids of walkways that run entirely over paved pedestrian floors.
 *
 * Every vertex AND the midpoint of every segment must be on a floor (any
 * floor: a path crossing from one of the square's polygons into the next is
 * still on the square). Sampling midpoints is what keeps a path that cuts a
 * concave corner — both ends on the paving, the middle over a lawn — on screen.
 */
export function routingOverPaving(features: ReadonlyArray<OsmFeature>): Set<string> {
  const floors = features.filter(isPedestrianFloor).map(floorOf)
  const out = new Set<string>()
  if (floors.length === 0) return out
  for (const f of features) {
    if (!isRoutingCandidate(f)) continue
    const pts = f.ring!
    let all = true
    for (let i = 0; i < pts.length && all; i++) {
      if (!onFloor(pts[i], floors)) all = false
      else if (i > 0) {
        const mid = { lat: (pts[i - 1].lat + pts[i].lat) / 2, lon: (pts[i - 1].lon + pts[i].lon) / 2 }
        if (!onFloor(mid, floors)) all = false
      }
    }
    if (all) out.add(f.id)
  }
  return out
}

/**
 * Gardens and pools set INTO a paved area, as rings to cut out of its floor.
 *
 * The floor is in the road layer and paints over the greenery and the water,
 * which is right for a square laid across a park — the larger thing is the
 * ground, the smaller is set into it. It is wrong the other way round: a lawn
 * or a basin mapped inside a square that does not punch it out as a hole.
 * OSM leaves that to the mapper, and the vector-tile fallback drops every hole
 * anyway, so Plaça de Catalunya came out as one grey slab with its gardens and
 * fountains painted out. Anything green or wet lying wholly inside the floor,
 * and smaller than it, is cut out of it instead.
 */
export function islandsInFloor(
  floor: OsmFeature,
  candidates: ReadonlyArray<OsmFeature>,
): LatLonPoint[][] {
  if (!floor.ring || floor.ring.length < 3) return []
  const fl = floorOf(floor)
  const floorArea = ringArea(floor.ring)
  const out: LatLonPoint[][] = []
  for (const c of candidates) {
    if (c === floor || !c.ring || c.ring.length < 3) continue
    if (c.kind !== 'green' && c.kind !== 'water') continue
    if (c.isSea) continue
    let inside = true
    for (const p of c.ring) {
      if (p.lat < fl.minLat || p.lat > fl.maxLat || p.lon < fl.minLon || p.lon > fl.maxLon
        || !pointInLatLonRing(p, fl.ring)) { inside = false; break }
    }
    if (!inside) continue
    // Already a hole the mapper punched: cutting it twice breaks the triangulation.
    if (fl.holes.some((h) => h.length >= 3 && pointInLatLonRing(c.ring![0], h))) continue
    if (ringArea(c.ring) >= floorArea) continue
    out.push(c.ring)
  }
  // A lawn inside a lawn is one hole, not two overlapping ones.
  return out.filter((r, i) => !out.some((o, j) => j !== i && ringArea(o) > ringArea(r) && pointInLatLonRing(r[0], o)))
}

/** A kiosk nobody measured: one storey and its roof. */
export const SQUARE_KIOSK_HEIGHT_M = 4
/** Above this, a building in a square is a building, not a kiosk. */
const SQUARE_KIOSK_MAX_M2 = 150

/**
 * Bring a small, unmeasured building standing ON a square down to kiosk height.
 *
 * Measured on Plaça de Catalunya: way 909097448 is the 7 × 7 m car-park lift
 * house in the middle of the square, tagged `building=yes` and nothing else.
 * The district's height prior gave it 19 m — a thin tower that, seen in
 * perspective from the square, read as a building leaning over the street.
 * The prior is right for the narrow old-town buildings it was measured on, so
 * it is left alone; what makes this one different is where it stands. Nothing
 * small that a square's paving surrounds is a 19 m building: it is a lift
 * house, a metro canopy, a newsstand. A surveyed height or level count always
 * wins, as does a building part.
 */
export function capSquareKiosks<B extends {
  ring: ReadonlyArray<LatLonPoint>
  height: { heightM: number; basis?: string; source?: string }
  isBuildingPart?: boolean
}>(buildings: ReadonlyArray<B>, features: ReadonlyArray<OsmFeature>): B[] {
  const floors = features.filter(isPedestrianFloor).map(floorOf)
  if (floors.length === 0) return buildings.slice()
  return buildings.map((b) => {
    if (b.isBuildingPart || b.height.basis !== 'guess' || b.height.heightM <= SQUARE_KIOSK_HEIGHT_M) return b
    if (b.ring.length < 3) return b
    // ringArea is already scaled by cos(lat), so one factor makes it m².
    if (ringArea(b.ring) * 111_320 ** 2 > SQUARE_KIOSK_MAX_M2) return b
    let lat = 0; let lon = 0
    for (const p of b.ring) { lat += p.lat; lon += p.lon }
    const centre = { lat: lat / b.ring.length, lon: lon / b.ring.length }
    if (!onFloor(centre, floors)) return b
    return { ...b, height: { ...b.height, heightM: SQUARE_KIOSK_HEIGHT_M, source: 'rule' as const } }
  })
}

/** A park pavilion, a toilet block, a courtyard house: two storeys, m. */
export const PARK_PAVILION_HEIGHT_M = 7
/** Above this, a building in a park is a building (a museum, a hall), m². */
const PARK_PAVILION_MAX_M2 = 3000

/**
 * Bring a small, unmeasured building standing IN a park down to pavilion height.
 *
 * Measured in Lujiazui Green, Shanghai: five `building=yes` ways and nothing
 * else (the toilets, a tea house, the Chen Guichun courtyard house), which the
 * district's height prior, learned from the towers all round, raised to
 * 26.5 m, and the named courtyard house to 185 m: six-storey blocks and a
 * skyscraper in the middle of a lawn. What stands in a park and has no height
 * is a pavilion, a kiosk, a toilet block or a heritage house; nothing small
 * there is a 26 m building. A surveyed height or level count always wins, as
 * does a building part. Park holes are ignored: a building inside a park is
 * often cut out of the park's polygon, and it is still in the park.
 */
export function capParkPavilions<B extends {
  ring: ReadonlyArray<LatLonPoint>
  height: { heightM: number; basis?: string; source?: string }
  isBuildingPart?: boolean
}>(buildings: ReadonlyArray<B>, features: ReadonlyArray<OsmFeature>): B[] {
  const parks = features
    .filter((f) => f.kind === 'green' && f.style.cover === 'park' && !!f.ring && f.ring.length >= 3)
    .map((f) => ({ ...floorOf(f), holes: [] }))
  if (parks.length === 0) return buildings.slice()
  return buildings.map((b) => {
    if (b.isBuildingPart || b.height.basis !== 'guess' || b.height.heightM <= PARK_PAVILION_HEIGHT_M) return b
    if (b.ring.length < 3) return b
    if (ringArea(b.ring) * 111_320 ** 2 > PARK_PAVILION_MAX_M2) return b
    let lat = 0; let lon = 0
    for (const p of b.ring) { lat += p.lat; lon += p.lon }
    const centre = { lat: lat / b.ring.length, lon: lon / b.ring.length }
    if (!onFloor(centre, parks)) return b
    return { ...b, height: { ...b.height, heightM: PARK_PAVILION_HEIGHT_M, source: 'rule' as const } }
  })
}

/** Planar area of a lat/lon ring, in square degrees scaled by cos(lat). */
function ringArea(ring: ReadonlyArray<LatLonPoint>): number {
  if (ring.length < 3) return 0
  const k = Math.cos((ring[0].lat * Math.PI) / 180)
  let a = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    a += ring[j].lon * k * ring[i].lat - ring[i].lon * k * ring[j].lat
  }
  return Math.abs(a / 2)
}

/**
 * Order a road layer's features so paved AREAS come first, largest first, and
 * every ribbon after them in its original order.
 *
 * The ground layers do not write depth — the order they are emitted in IS the
 * order they paint — so the floor of a square must go down before the mosaic
 * set into it, or the floor paints the mosaic out.
 */
export function pavedAreaOrder<T extends OsmFeature>(features: ReadonlyArray<T>): T[] {
  const areas: Array<{ f: T; a: number }> = []
  const rest: T[] = []
  for (const f of features) {
    if (f.kind === 'road' && f.widthM === undefined && f.ring && f.ring.length >= 3) {
      areas.push({ f, a: ringArea(f.ring) })
    } else rest.push(f)
  }
  areas.sort((x, y) => y.a - x.a)
  return [...areas.map((x) => x.f), ...rest]
}

/** A point in any planar frame. */
export interface XY { x: number; y: number }

/**
 * Grow a simple polygon outward by `d` (same units as its coordinates).
 *
 * Each vertex moves along the bisector of its two edge normals by the miter
 * distance, so straight edges move by exactly `d`. The miter is capped at
 * `2d`, which keeps a needle-sharp corner from shooting a spike across the
 * street. Orientation-independent: the signed area decides which side is out.
 * A ring with fewer than three vertices, or no area, comes back unchanged.
 */
export function outsetRing<P extends XY>(ring: ReadonlyArray<P>, d: number, make: (x: number, y: number) => P): P[] {
  const n = ring.length
  if (n < 3 || d === 0) return ring.slice()
  let signed = 0
  for (let i = 0, j = n - 1; i < n; j = i++) signed += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  if (signed === 0) return ring.slice()
  // For a counter-clockwise ring the outward normal of edge (a→b) is (dy, -dx).
  const s = signed > 0 ? 1 : -1
  const out: P[] = []
  for (let i = 0; i < n; i++) {
    const prev = ring[(i - 1 + n) % n]
    const cur = ring[i]
    const next = ring[(i + 1) % n]
    const n1 = edgeNormal(prev, cur, s)
    const n2 = edgeNormal(cur, next, s)
    let bx = n1.x + n2.x
    let by = n1.y + n2.y
    const bl = Math.hypot(bx, by)
    if (bl < 1e-12) { out.push(make(cur.x + n1.x * d, cur.y + n1.y * d)); continue }
    bx /= bl; by /= bl
    // cos of half the turn angle; the miter length is d / cos.
    const cosHalf = Math.max(0.5, bx * n1.x + by * n1.y)
    const m = d / cosHalf
    out.push(make(cur.x + bx * m, cur.y + by * m))
  }
  return out
}

function edgeNormal(a: XY, b: XY, s: number): XY {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const l = Math.hypot(dx, dy)
  if (l < 1e-15) return { x: 0, y: 0 }
  return { x: (s * dy) / l, y: (-s * dx) / l }
}

/** One flat triangle of a floor inlay, in the caller's planar frame, with its tone. */
export interface InlayTriangle { a: XY; b: XY; c: XY; tone: [number, number, number] }

const ROSE_LIGHT: [number, number, number] = [0.90, 0.88, 0.84]
const ROSE_DARK: [number, number, number] = [0.20, 0.20, 0.23]
const ROSE_MID: [number, number, number] = [0.52, 0.48, 0.42]

/**
 * A wind rose laid in the floor: an outer ring, four long cardinal points and
 * four short intercardinal ones, every point split light and dark down its
 * spine the way a mosaic rose is set. North is +y. `r` is the radius of the
 * ring, in the same units as the centre.
 *
 * A figure, not a survey: OSM says THAT the floor is a wind rose, never how it
 * is drawn, so this draws the one everybody recognises.
 */
export function compassRose(cx: number, cy: number, r: number): InlayTriangle[] {
  const out: InlayTriangle[] = []
  const at = (angle: number, radius: number): XY => ({
    x: cx + Math.sin(angle) * radius, y: cy + Math.cos(angle) * radius,
  })
  // The ring: a thin dark band just inside the rim.
  const seg = 64
  for (let i = 0; i < seg; i++) {
    const a0 = (i / seg) * Math.PI * 2
    const a1 = ((i + 1) / seg) * Math.PI * 2
    const o0 = at(a0, r); const o1 = at(a1, r)
    const i0 = at(a0, r * 0.93); const i1 = at(a1, r * 0.93)
    out.push({ a: o0, b: o1, c: i1, tone: ROSE_DARK }, { a: o0, b: i1, c: i0, tone: ROSE_DARK })
  }
  // Points: intercardinal first so the cardinal ones lie over them.
  const point = (angle: number, length: number, waist: number, light: typeof ROSE_LIGHT, dark: typeof ROSE_DARK) => {
    const tip = at(angle, length)
    const left = at(angle - Math.PI / 4, waist)
    const right = at(angle + Math.PI / 4, waist)
    const centre = { x: cx, y: cy }
    out.push({ a: centre, b: left, c: tip, tone: light }, { a: centre, b: tip, c: right, tone: dark })
  }
  for (let k = 0; k < 4; k++) point(Math.PI / 4 + (k * Math.PI) / 2, r * 0.62, r * 0.13, ROSE_LIGHT, ROSE_MID)
  for (let k = 0; k < 4; k++) point((k * Math.PI) / 2, r * 0.90, r * 0.17, ROSE_LIGHT, ROSE_DARK)
  return out
}

/** Centre and inscribed radius of a ring, for laying a round inlay in it. */
export function inlayCircle(ring: ReadonlyArray<XY>): { cx: number; cy: number; r: number } | null {
  if (ring.length < 3) return null
  let cx = 0; let cy = 0
  for (const p of ring) { cx += p.x; cy += p.y }
  cx /= ring.length; cy /= ring.length
  let r = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[j]; const b = ring[i]
    const dx = b.x - a.x; const dy = b.y - a.y
    const l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((cx - a.x) * dx + (cy - a.y) * dy) / l2)) : 0
    r = Math.min(r, Math.hypot(a.x + t * dx - cx, a.y + t * dy - cy))
  }
  return Number.isFinite(r) && r > 0 ? { cx, cy, r: r * 0.96 } : null
}

/** Split a triangle into four until no edge is longer than `maxEdge`. */
export function splitTriangle(a: XY, b: XY, c: XY, maxEdge: number): Array<[XY, XY, XY]> {
  const len = (p: XY, q: XY) => Math.hypot(p.x - q.x, p.y - q.y)
  if (Math.max(len(a, b), len(b, c), len(c, a)) <= maxEdge || maxEdge <= 0) return [[a, b, c]]
  const mid = (p: XY, q: XY): XY => ({ x: (p.x + q.x) / 2, y: (p.y + q.y) / 2 })
  const ab = mid(a, b); const bc = mid(b, c); const ca = mid(c, a)
  return [
    ...splitTriangle(a, ab, ca, maxEdge), ...splitTriangle(ab, b, bc, maxEdge),
    ...splitTriangle(ca, bc, c, maxEdge), ...splitTriangle(ab, bc, ca, maxEdge),
  ]
}

// ── What a floor is made of ───────────────────────────────────────────────────

type Tone = [number, number, number]

/** Sauló, Barcelona's park-path sand. */
export const SAULO_TONE: Tone = [0.47, 0.36, 0.215]

/** How one kind of floor is drawn. Floors of one `key` are joined into one. */
export interface FloorLook {
  key: string
  tone: Tone
  rough: number
  /** The course of stone along its edge. */
  border: Tone
  framed: boolean
  /** At the level of the asphalt: a car park, a yard. */
  flat: boolean
}

/** A square that says nothing, or only that it is paved. Next to the pavement, a shade warmer. */
const SQUARE_TONE: Tone = [0.345, 0.312, 0.262]
/** People walk on pale asphalt: the dark one is the carriageway's. */
const WALKED_ASPHALT: Tone = [0.185, 0.182, 0.178]
const YARD_TONE: Tone = [0.092, 0.092, 0.094]
const POURED_TONE: Tone = [0.30, 0.295, 0.28]
const SETT_TONE: Tone = [0.205, 0.190, 0.172]

/**
 * One look per material, not one per tag value: `paving_stones` beside `paved`
 * and beside nothing at all is one square to anybody standing in it, and three
 * tones of it were three patches.
 */
export function floorLook(style: OsmFeature['style'], barcelona = false): FloorLook {
  const surface = style.surface
  const look = (name: string, tone: Tone, rough: number, framed: boolean, flat = false): FloorLook =>
    ({ key: `${name}:${tone.map((v) => v.toFixed(3)).join()}`, tone, rough, framed, flat, border: [tone[0] * 0.72, tone[1] * 0.72, tone[2] * 0.73] })
  if (style.court || style.inlay) return look('court', style.tone ?? POURED_TONE, 0.3, false)
  if (style.parking || style.roadClass === 'vehicular' || style.roadClass === 'track') {
    return surface === undefined || surface === 'asphalt'
      ? look('yard', YARD_TONE, SURFACE_ROUGHNESS.asphalt, false, true)
      : look(`yard-${surface}`, style.tone ?? YARD_TONE, SURFACE_ROUGHNESS[surface], false, true)
  }
  switch (surface) {
    case 'asphalt': return look('asphalt', WALKED_ASPHALT, SURFACE_ROUGHNESS.asphalt, true)
    case 'concrete': return look('concrete', POURED_TONE, SURFACE_ROUGHNESS.concrete, true)
    case 'sett': case 'cobblestone': return look('sett', SETT_TONE, SURFACE_ROUGHNESS.sett, true)
    case undefined: case 'paving_stones': return look('slabs', SQUARE_TONE, SURFACE_ROUGHNESS.paving_stones, true)
    default: {
      const loose = barcelona && (surface === 'compacted' || surface === 'gravel') ? SAULO_TONE : style.tone ?? SQUARE_TONE
      return look(surface, loose, SURFACE_ROUGHNESS[surface], false)
    }
  }
}

/**
 * The direction most of the metres of these lines run in, modulo a right angle:
 * radians in [0, π/2). A grid city has one, and slabs laid along it meet the
 * kerbs square; where there is none, any direction is as good.
 */
export function mainDirection(lines: ReadonlyArray<ReadonlyArray<XY>>): number {
  let c = 0, s = 0
  for (const line of lines) {
    for (let i = 1; i < line.length; i++) {
      const dx = line[i].x - line[i - 1].x, dy = line[i].y - line[i - 1].y, len = Math.hypot(dx, dy)
      if (len < 1e-9) continue
      // Four times the angle: the four directions of a grid are one.
      const a = 4 * Math.atan2(dy, dx)
      c += Math.cos(a) * len
      s += Math.sin(a) * len
    }
  }
  if (Math.hypot(c, s) < 1e-9) return 0
  const a = Math.atan2(s, c) / 4
  return a < -1e-9 ? a + Math.PI / 2 : Math.max(0, a)
}
