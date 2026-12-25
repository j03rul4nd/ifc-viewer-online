// ─── ski-context ──────────────────────────────────────────────────────────────
// The ski area around a site, read from the same OpenStreetMap reply as the rest
// of the district (osm-features `buildFeaturesQuery`): pistes, lifts with their
// pylons, stations, peaks and the woods the pistes cut through.
//
// Everything stays in lat/lon here; ski-context-layer puts it in metres. Pure: no three.js,
// so it runs in the buildings worker and in tests.

import {
  normalizeDifficulty, type LonLat, type SkiDifficulty, type SkiLift, type SkiPeak, type SkiStation,
} from '../ski/ski-data'

import type { LaidPistes } from './ski-context-field'
import { placeKind, skiPlaces, type SkiPlace } from './ski-places'
import { extractTrails, isTrailMountain, trailQueryParts, type TrailSet } from './trail-data'

/** What a piste is for. Only `connection` and the first three are groomed ground. */
export type PisteType = 'downhill' | 'nordic' | 'sled' | 'connection' | 'snow_park' | 'skitour' | 'freeride'

export interface ContextPiste {
  id: string
  name: string | null
  ref: string | null
  type: PisteType
  difficulty: SkiDifficulty
  /** The way as mapped, downhill as OSM draws it. An area keeps its outline here. */
  line: LonLat[]
  area: boolean
  /** Holes of an area (a wood left standing inside the piste). */
  holes: LonLat[][]
  /** `width` as tagged, metres; null = the typical width of its kind is used, an estimate. */
  widthM: number | null
  /** `piste:grooming`: false only when it says the snow is left as it falls. */
  groomed: boolean
  /** `piste:grooming=mogul`: bumps, left on purpose. */
  moguls?: boolean
  /** `gladed=yes`: skied between the trees, which stay. */
  gladed?: boolean
  /** `piste:lit` or `lit`: masts along it, lit in the evening. */
  lit?: boolean
}

export interface SkiContext {
  pistes: ContextPiste[]
  lifts: SkiLift[]
  stations: SkiStation[]
  peaks: SkiPeak[]
  /** Woods near the pistes: outer rings. */
  woods: LonLat[][]
  /** What each of them is, when `leaf_type` says so. */
  woodLeaf?: WoodLeaf[]
  /** Paths, tracks and named routes of the mountain (trail-data). */
  paths?: TrailSet
  /** Huts, restaurants, school and shop on the mountain itself (ski-places). */
  places: SkiPlace[]
  /** The pistes merged into one field, when the worker has done it (ski-context-field). */
  laid?: LaidPistes
}

export type WoodLeaf = 'broad' | 'needle' | null

/** How far pistes and lifts are asked for, metres from the site: a whole valley side. */
export const SKI_REACH_M = 3000

interface El {
  type?: string; id?: number | string; tags?: Record<string, string>
  lat?: number; lon?: number; nodes?: number[]
  geometry?: Array<{ lat: number; lon: number } | null>
  members?: Array<{ type?: string; role?: string; geometry?: Array<{ lat: number; lon: number } | null> }>
}

/**
 * The part of the one Overpass query that brings the ski area. The lifts and
 * pistes are looked for first, by tags almost nothing outside a resort carries,
 * and everything dearer (the woods, the pylons) hangs off what was found: over
 * a city the sets are empty and the rest costs nothing.
 */
export function skiQueryParts(far: string, cap: number): string {
  const n = (share: number): number => Math.max(1, Math.round(cap * share))
  return `(way["piste:type"](${far});relation["piste:type"]["type"="multipolygon"](${far});)->.piste;`
    + `way["aerialway"]["aerialway"!~"^(zip_line|pylon)$"](${far})->.lift;`
    + `(.piste;.lift;);out geom ${n(0.55)};`
    + `(node(w.lift)["aerialway"];way["building"](around.lift:12););out geom ${n(0.35)};`
    // A resort's woods reach past the district: without them its pistes cross open snow.
    + `(way["natural"="wood"](around.lift:250);way["landuse"="forest"](around.lift:250);`
    + `relation["natural"="wood"](around.lift:250);relation["landuse"="forest"](around.lift:250);`
    + `node["natural"="peak"](around.lift:1500););out geom ${n(0.1)};`
    // Where skiers stop, and the houses round it, which tell a hut on the slope from a
    // bar in the village: 42 places round the lifts of the fullest resort measured.
    + `(nwr["amenity"~"^(restaurant|cafe|bar|pub|fast_food|ski_school|ski_rental)$"](around.lift:300);`
    + `nwr["tourism"~"^(alpine_hut|wilderness_hut)$"](around.lift:1500);nwr["shop"="ski"](around.lift:300);)->.stop;`
    + `(.stop;way["building"](around.stop:40););out geom ${n(0.12)};`
    + trailQueryParts(far, cap)
}

const ll = (g: { lat: number; lon: number } | null): LonLat | null =>
  (g && Number.isFinite(g.lat) && Number.isFinite(g.lon) ? [g.lon, g.lat] : null)
const lineOf = (g: El['geometry']): LonLat[] => (g ?? []).map(ll).filter((p): p is LonLat => p !== null)
const same = (a: LonLat, b: LonLat): boolean => a[0] === b[0] && a[1] === b[1]
const closed = (l: readonly LonLat[]): boolean => l.length >= 4 && same(l[0], l[l.length - 1])

/** Relation members chained into closed rings, whatever order and direction they come in. */
export function chainRings(lines: ReadonlyArray<ReadonlyArray<LonLat>>): LonLat[][] {
  const open = lines.filter((l) => l.length >= 2).map((l) => l.slice())
  const rings: LonLat[][] = []
  while (open.length > 0) {
    let ring = open.pop()!
    while (!closed(ring)) {
      const end = ring[ring.length - 1]
      const i = open.findIndex((l) => same(l[0], end) || same(l[l.length - 1], end))
      if (i < 0) break
      const next = open.splice(i, 1)[0]
      ring = ring.concat((same(next[0], end) ? next : next.reverse()).slice(1))
    }
    if (closed(ring)) rings.push(ring)
  }
  return rings
}

function num(v: string | undefined): number | null {
  const n = v === undefined ? NaN : parseFloat(v.replace(',', '.'))
  return Number.isFinite(n) ? n : null
}

function pisteType(t: Record<string, string>, difficulty: SkiDifficulty): PisteType | null {
  // Several uses on one way ("nordic;hike"): the first that is snow ground wins.
  for (const raw of (t['piste:type'] ?? '').split(';')) {
    const v = raw.trim()
    if (v === 'downhill') return difficulty === 'freeride' || difficulty === 'extreme' ? 'freeride' : 'downhill'
    if (v === 'nordic' || v === 'sled' || v === 'connection' || v === 'skitour' || v === 'snow_park') return v
    if (v === 'playground') return 'downhill'
  }
  return null
}

/** Minutes: `7.5`, or `05:40` as minutes and seconds. */
function minutes(v: string | undefined): number | null {
  const m = v?.match(/^(\d+):(\d\d)$/)
  return m ? +m[1] + +m[2] / 60 : num(v)
}

/** Lifts that are not there to be drawn: planned, being built, given up, or inside the mountain. */
function unseen(t: Record<string, string>): boolean {
  return [t.planned, t.proposed, t.disused, t.abandoned, t.construction].some((v) => v !== undefined && v !== 'no')
    || (t.tunnel !== undefined && t.tunnel !== 'no' && t.aerialway !== 'magic_carpet')
}

const yes = (v: string | undefined): boolean | null => (v === undefined ? null : v !== 'no')

/** Read the ski area out of an Overpass reply, or null when there is none. */
export function extractSkiContext(json: unknown): SkiContext | null {
  const elements = (json as { elements?: El[] })?.elements
  if (!Array.isArray(elements)) return null
  const pistes = new Map<string, ContextPiste>()
  const lifts = new Map<string, SkiLift>()
  const pylons = new Set<number>()
  const stops = new Set<number>()
  const nodes: SkiStation[] = []
  const buildings = new Map<string, El>()
  const peaks = new Map<string, SkiPeak>()
  const woods = new Map<string, { rings: LonLat[][]; leaf: WoodLeaf }>()
  const stopsAt = new Map<string, { id: string; tags: Record<string, string>; at: LonLat; ring: LonLat[] | null }>()

  for (const e of elements) {
    if (e.type === 'node' && e.tags?.aerialway === 'pylon') pylons.add(Number(e.id))
    if (e.type === 'node' && e.tags?.aerialway === 'station') stops.add(Number(e.id))
  }
  for (const e of elements) {
    const t = e.tags
    if (!t) continue
    const id = `${e.type?.[0] ?? 'x'}${e.id}`
    if (e.type === 'node') {
      if (typeof e.lat !== 'number' || typeof e.lon !== 'number') continue
      const at: LonLat = [e.lon, e.lat]
      if (placeKind(t)) stopsAt.set(id, { id, tags: t, at, ring: null })
      if (t.aerialway === 'station') nodes.push({ id, name: t.name ?? null, kind: 'station', at, footprint: null, heightM: null })
      else if (t.natural === 'peak') {
        const ele = num(t.ele)
        if (ele !== null) peaks.set(id, { id, name: t.name ?? null, ele, at })
      }
      continue
    }
    if (t['piste:type'] && !pistes.has(id)) {
      const difficulty = normalizeDifficulty(t['piste:difficulty'])
      const type = pisteType(t, difficulty)
      // A run given up is not a run (`piste:abandoned=yes`, `disused:` never gets here).
      if (!type || t['piste:abandoned'] === 'yes') continue
      const base = {
        name: t['piste:name'] ?? t.name ?? null, ref: t['piste:ref'] ?? t.ref ?? null, type, difficulty,
        widthM: num(t['piste:width'] ?? t.width), groomed: t['piste:grooming'] !== 'backcountry' && t['piste:grooming'] !== 'no',
        ...(/mogul/.test(t['piste:grooming'] ?? '') || t['piste:moguls'] === 'yes' ? { moguls: true } : {}),
        ...(t.gladed === 'yes' || t['piste:gladed'] === 'yes' ? { gladed: true } : {}),
        ...([t['piste:lit'], t.lit].some((v) => v !== undefined && v !== 'no') ? { lit: true } : {}),
      }
      if (e.type === 'way') {
        const line = lineOf(e.geometry)
        if (line.length < 2) continue
        // A nordic loop is a closed line, not a field: only `area` or a downhill outline is an area.
        const area = closed(line) && t.area !== 'no' && (t.area === 'yes' || (type !== 'nordic' && type !== 'sled' && type !== 'connection'))
        pistes.set(id, { id, ...base, line, area, holes: [] })
      } else if (e.type === 'relation') {
        const rings = (role: string): LonLat[][] => chainRings((e.members ?? [])
          .filter((m) => m.type === 'way' && (m.role || 'outer') === role).map((m) => lineOf(m.geometry)))
        const holes = rings('inner')
        rings('outer').forEach((line, i) => pistes.set(`${id}.${i}`, { id: `${id}.${i}`, ...base, line, area: true, holes }))
      }
      continue
    }
    const kind = t.aerialway
    if (e.type === 'way' && kind && kind !== 'station' && kind !== 'pylon' && kind !== 'zip_line' && kind !== 'yes') {
      // A funicular is a railway: the rail layer draws it.
      if (kind === 'funicular' || t.railway || unseen(t)) continue
      const line = lineOf(e.geometry)
      if (line.length < 2 || lifts.has(id) || closed(line)) continue
      const at = (set: Set<number>): number[] => (e.nodes && e.nodes.length === line.length
        ? e.nodes.flatMap((n, i) => (set.has(n) && i > 0 && i < line.length - 1 ? [i] : [])) : [])
      lifts.set(id, {
        id, name: t.name ?? null, kind, ref: t.ref ?? null, line,
        capacity: num(t['aerialway:capacity']), occupancy: num(t['aerialway:occupancy:chairlift'] ?? t['aerialway:occupancy']),
        bubble: yes(t['aerialway:bubble']), heating: yes(t['aerialway:heating']),
        detachable: yes(t['aerialway:detachable']),
        // A mapped roof over a carpet is a gallery whatever it is called.
        covered: t.covered !== undefined ? t.covered !== 'no' : t.tunnel !== undefined && t.tunnel !== 'no',
        durationMin: minutes(t['aerialway:duration']), pylons: at(pylons), mid: at(stops),
      })
      continue
    }
    if (e.type === 'way' && placeKind(t)) {
      const ring = lineOf(e.geometry)
      if (closed(ring)) stopsAt.set(id, { id, tags: t, at: middle(ring), ring })
    }
    if (e.type === 'way' && t.building) { buildings.set(id, e); continue }
    if (t.natural === 'wood' || t.landuse === 'forest') {
      const rings = e.type === 'way' ? [lineOf(e.geometry)].filter(closed)
        : chainRings((e.members ?? []).filter((m) => m.type === 'way' && m.role !== 'inner').map((m) => lineOf(m.geometry)))
      if (rings.length > 0) woods.set(id, { rings, leaf: t.leaf_type === 'broadleaved' ? 'broad' : t.leaf_type === 'needleleaved' ? 'needle' : null })
    }
  }
  const paths = extractTrails(json)
  if (pistes.size === 0 && lifts.size === 0 && !isTrailMountain(paths, [...peaks.values()])) return null

  const stations = [...nodes]
  const ends = [...lifts.values()].flatMap((l) => [l.line[0], l.line[l.line.length - 1]])
  for (const [id, e] of buildings) {
    const ring = lineOf(e.geometry)
    if (!closed(ring)) continue
    const own = e.tags?.aerialway === 'station' || e.tags?.building === 'gondola_station'
    if (!own && !ends.some((p) => insideOrNearRing(p, ring, 4))) continue
    const at = middle(ring)
    const levels = num(e.tags?.['building:levels'])
    stations.push({
      id, name: e.tags?.name ?? null, kind: 'station_building', at, footprint: ring,
      heightM: num(e.tags?.height) ?? (levels !== null ? levels * 3.2 : null),
    })
  }
  const places = skiPlaces([...stopsAt.values()],
    [...buildings].map(([id, e]) => ({ id, ring: lineOf(e.geometry) })).filter((b) => closed(b.ring)),
    [...[...pistes.values()].filter((p) => p.type !== 'skitour').map((p) => p.line), ...[...lifts.values()].map((l) => l.line)])
  return { pistes: [...pistes.values()], lifts: [...lifts.values()], stations, peaks: [...peaks.values()], woods: [...woods.values()].flatMap((w) => w.rings), woodLeaf: [...woods.values()].flatMap((w) => w.rings.map(() => w.leaf)), paths, places }
}

function middle(ring: readonly LonLat[]): LonLat {
  const at: LonLat = [0, 0]
  for (const p of ring.slice(1)) { at[0] += p[0] / (ring.length - 1); at[1] += p[1] / (ring.length - 1) }
  return at
}

/**
 * The reply without the buildings and woods that were asked for only round the lifts:
 * the district draws what is in its own box, and the far city has the rest already.
 */
export function withoutFarSki(json: unknown, box: { south: number; west: number; north: number; east: number }): unknown {
  const elements = (json as { elements?: El[] })?.elements
  if (!Array.isArray(elements)) return json
  const touches = (g: El['geometry']): boolean => {
    let s = Infinity, n = -Infinity, w = Infinity, e = -Infinity
    for (const p of g ?? []) if (p) { s = Math.min(s, p.lat); n = Math.max(n, p.lat); w = Math.min(w, p.lon); e = Math.max(e, p.lon) }
    return n >= box.south && s <= box.north && e >= box.west && w <= box.east
  }
  return {
    ...(json as object),
    elements: elements.filter((el) => {
      const t = el?.tags
      if (!t || el.type === 'node' || !(t.building || t.natural === 'wood' || t.landuse === 'forest')) return true
      return el.type === 'relation' ? (el.members ?? []).some((m) => touches(m.geometry)) : touches(el.geometry)
    }),
  }
}

/** Is a point inside a ring, or within `nearM` metres of its outline? */
export function insideOrNearRing(p: LonLat, ring: readonly LonLat[], nearM: number): boolean {
  const kx = 111_320 * Math.cos((p[1] * Math.PI) / 180), ky = 110_574
  let inside = false, best = Infinity
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const ax = (ring[j][0] - p[0]) * kx, ay = (ring[j][1] - p[1]) * ky
    const bx = (ring[i][0] - p[0]) * kx, by = (ring[i][1] - p[1]) * ky
    if ((ay > 0) !== (by > 0) && ax + ((0 - ay) / (by - ay)) * (bx - ax) > 0) inside = !inside
    const dx = bx - ax, dy = by - ay, l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, -(ax * dx + ay * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(ax + dx * t, ay + dy * t))
  }
  return inside || best <= nearM
}

/** True when there is enough here to draw a mountain: a lift, a groomed downhill run, or paths up a peak. */
export function isSkiArea(ski: SkiContext | null | undefined): ski is SkiContext {
  return !!ski && (ski.lifts.length > 0 || ski.pistes.some((p) => p.type === 'downhill') || isTrailMountain(ski.paths, ski.peaks))
}

/**
 * True where people ski: some run is mapped. A lift alone is a cableway over a city (Montjuïc in
 * Barcelona) and brings no snow, no firs and no chalets.
 */
export function isSkiResort(ski: SkiContext | null | undefined): ski is SkiContext {
  return !!ski && ski.pistes.length > 0
}

/** A mountain with paths and no runs. The layer asks the relief too before it believes it. */
export function isTrailPlace(ski: SkiContext | null | undefined): ski is SkiContext {
  return !!ski && ski.pistes.length === 0 && ski.lifts.length === 0 && isTrailMountain(ski.paths, ski.peaks)
}

// ── Colours by country ────────────────────────────────────────────────────────

export type PisteConvention = 'europe' | 'north-america' | 'japan'

/** Rough boxes are enough: no ski area lies near their edges. */
export function pisteConvention(lat: number, lon: number): PisteConvention {
  if (lat > 24 && lat < 72 && lon > -170 && lon < -52) return 'north-america'
  // Australia and New Zealand use the North American signs.
  if (lat < -25 && lon > 110) return 'north-america'
  if (lat > 30 && lat < 46 && lon > 128 && lon < 147) return 'japan'
  return 'europe'
}

const GREEN = '#1f9a45', BLUE = '#1663c7', RED = '#d3202f', BLACK = '#17181b' // theme-allow-color: signs in the 3D scene
const ORANGE = '#ef7d14', TEAL = '#14878f', VIOLET = '#7d4fc0', GREY = '#7d838c' // theme-allow-color: signs in the 3D scene

/** The sign colour of a piste where it is. OSM's grades are the European ones, read by meaning. */
export function pisteColor(p: Pick<ContextPiste, 'type' | 'difficulty'>, where: PisteConvention): string {
  if (p.type === 'nordic') return TEAL
  if (p.type === 'sled') return VIOLET
  if (p.type === 'snow_park' || p.type === 'freeride' || p.type === 'skitour') return ORANGE
  switch (p.difficulty) {
    case 'novice': return GREEN
    case 'easy': return where === 'europe' ? BLUE : GREEN
    case 'intermediate': return where === 'north-america' ? BLUE : RED
    case 'advanced': case 'expert': return BLACK
    case 'freeride': case 'extreme': return ORANGE
    default: return GREY
  }
}

/**
 * Typical width of a groomed piste nobody mapped the width of, metres. An
 * ESTIMATE: beginners' runs are wide, black ones narrow, a link is one groomer pass.
 */
export function typicalPisteWidthM(p: Pick<ContextPiste, 'type' | 'difficulty'>): number {
  switch (p.type) {
    case 'nordic': return 7
    case 'sled': return 5
    case 'connection': return 9
    case 'skitour': case 'freeride': return 0
    case 'snow_park': return 40
  }
  switch (p.difficulty) {
    case 'novice': return 36
    case 'easy': return 32
    case 'intermediate': return 28
    case 'advanced': return 24
    case 'expert': return 20
    default: return 26
  }
}

// ── A model in the place of a mapped station ──────────────────────────────────

export interface SkiReplacement {
  /** Mapped station nodes and buildings the model stands in the place of (OSM ids, `w123`). */
  stationIds: string[]
  /** Lift ends whose generic station goes: the line docks to the model instead. */
  liftEnds: Array<{ liftId: string; end: 'first' | 'last' }>
}

/** A mapped line rarely ends exactly under the model: this far off is still the same station. */
export const DOCK_REACH_M = 25

/**
 * What a model's plan replaces in the ski area. Pure, for context-suppression and
 * the lift layer alike: a station node or station building it covers, and the
 * lifts that end inside it or within DOCK_REACH_M of its walls. The nearest model
 * plan wins; a lift that only passes over keeps both of its stations.
 */
export function skiReplacedBy(
  ski: Pick<SkiContext, 'lifts' | 'stations'>, plans: ReadonlyArray<ReadonlyArray<LonLat>>,
): SkiReplacement {
  const near = (p: LonLat): boolean => plans.some((ring) => ring.length >= 3 && insideOrNearRing(p, ring, DOCK_REACH_M))
  const inPlan = (p: LonLat): boolean => plans.some((ring) => ring.length >= 3 && insideOrNearRing(p, ring, 0))
  const liftEnds: SkiReplacement['liftEnds'] = []
  for (const l of ski.lifts) {
    if (near(l.line[0])) liftEnds.push({ liftId: l.id, end: 'first' })
    if (near(l.line[l.line.length - 1])) liftEnds.push({ liftId: l.id, end: 'last' })
  }
  const stationIds = ski.stations.filter((s) => (s.footprint
    // A building goes when the two share ground: its middle under the model, or a wall crossing it.
    ? inPlan(s.at) || s.footprint.some(inPlan) || plans.some((ring) => ring.some((p) => insideOrNearRing(p, s.footprint!, 0)))
    : near(s.at))).map((s) => s.id)
  return { stationIds, liftEnds }
}
