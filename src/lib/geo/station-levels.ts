// ─── station-levels ───────────────────────────────────────────────────────────
// WHICH LEVELS A STATION HAS, HOW DEEP EACH ONE IS, AND WHAT JOINS THEM.
//
// OSM knows the ORDER of what lies under a street (`level`, `layer`) far better
// than its depth, which it never says, and it knows the order patchily: in one
// large station half the stairs carry `level` and none of the metro platforms
// do. So the answer is built in three steps, each with its own confidence:
//
//   order   `level`, else `layer` (read through the parts of the same station
//           that carry both), else what the part touches.
//   depth   the distance between two neighbouring levels comes from what climbs
//           it: counted steps, else the run of an escalator (always 30°), else
//           the run of a stair. With none of them, a typical storey.
//   lines   a track lies a platform's height under its platform and keeps to
//           what a train can climb from there to the next one.
//
// The levels of one station never cross, by construction: a depth is a sum of
// gaps, and every gap has a least value (headroom and a slab).
//
// NOTHING HERE IS A SURVEY. `mapped` means a mapper wrote the order down;
// `deduced` that mapped geometry implies it; `typical` that it is a guess.
//
// PURE: no three.js, no scene. Metres below the street, positive down.

import { isUnderStreet, parseLevels } from './metro-entrance'
import type { LatLonPoint, OsmFeature } from './osm-features'
import { runToEnd, type Steps } from './steps'

export type StationPartKind =
  | 'platform' | 'corridor' | 'hall' | 'stairs' | 'escalator' | 'lift' | 'track' | 'entrance' | 'station'
export type LevelConfidence = 'mapped' | 'deduced' | 'typical'

/** One mapped element that belongs to a station, as the survey has it. */
export interface StationPart {
  /** Same id as its map feature: `w123`, `n123`, `r123-0`. */
  id: string
  kind: StationPartKind
  /** Line as mapped, outline without its closing point, or one point. */
  points: LatLonPoint[]
  area?: boolean
  /** The storeys of `level`, as tagged. Empty when nobody said. */
  levels: number[]
  /** The floor's own name, `level:ref`: B1F, M2. */
  floor?: string
  layer?: number
  /** Enclosed and under the street, by its tags. */
  under: boolean
  system?: 'metro' | 'rail'
  widthM?: number
  steps?: number
  /** +1 climbs along its points, −1 goes down. */
  climbs?: 1 | -1
  name?: string
  /** Of a station: who runs it. */
  operator?: string
}

export interface SolvedPart {
  part: StationPart
  /** Index in `StationModel.stations`; −1 for a track between stations. */
  station: number
  /** Where the depths are given: the mapped points, denser along tracks. */
  line: LatLonPoint[]
  /** Metres below the street at each of `line`. */
  depthM: number[]
  /** Storey at the first and last point. */
  from: number
  to: number
  order: LevelConfidence
}

export interface StationLevel {
  /** The storey, as in `level`: −1 is the first one down. */
  level: number
  /** What the station calls it (`level:ref`), when somebody mapped it. */
  floor?: string
  depthM: number
  /** How we know the level exists. */
  order: LevelConfidence
  /** How we know its depth. Never `mapped`: OSM has no depths. */
  depth: LevelConfidence
  platform: boolean
}

export interface Station {
  /** Id of the part that names it, else of its first part. */
  id: string
  name?: string
  centre: LatLonPoint
  /** From the street down. */
  levels: StationLevel[]
  /** Stairs, escalators and lifts, by the storeys they join. */
  links: Array<{ id: string; kind: StationPartKind; from: number; to: number }>
}

export interface StationModel {
  stations: Station[]
  parts: SolvedPart[]
}

/** Typical metres, used where nothing mapped says better. */
export const LEVEL_DEFAULTS = {
  firstM: 5.5,
  storeyM: 5,
  riserM: 0.17,
  /** An escalator climbs at 30°, between two level combs of about a metre and a half. */
  escalatorGrade: 0.577,
  escalatorCombsM: 3,
  /** A long stair with its landings. */
  stairGrade: 0.45,
  /** Least distance between floors: headroom and a slab. */
  minGapM: 3.6,
  /** The same over a platform: the train's headroom, its slab, less the platform. */
  minPlatformGapM: 5.4,
  /** Least earth and paving over the first ceiling. */
  coverM: 0.8,
  platformM: 1,
  /** Depth of a railway where it goes in under a street: headroom and roof. */
  mouthM: 6.9,
  trackGrade: { metro: 0.045, rail: 0.03 },
  /** Depth of a line far from any station we know. */
  line: { metro: 16, rail: 14 },
  layerStepM: 6,
} as const

// ── Reading the reply ─────────────────────────────────────────────────────────

interface RawEl {
  type: string
  id: number
  lat?: number
  lon?: number
  tags?: Record<string, string>
  geometry?: Array<LatLonPoint | null>
  members?: Array<{ role?: string; geometry?: Array<LatLonPoint | null> }>
}

const pointKey = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
const clean = (g: ReadonlyArray<LatLonPoint | null> | undefined): LatLonPoint[] =>
  (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon))
    .map((p) => ({ lat: p.lat, lon: p.lon }))

/**
 * The storey in a floor's own name. Only basements: `B2F` is −2 in every
 * country that writes it, while `2F` is the first or the second floor up.
 */
export function levelsOfFloor(raw: string | undefined): number[] {
  return (raw ?? '').split(/[;,]/).flatMap((s) => { const m = /^\s*B(\d{1,2})F?\s*$/i.exec(s); return m ? [-Number(m[1])] : [] })
}

function partKind(t: Record<string, string>, type: string): StationPartKind | null {
  const rail = t['railway'], hw = t['highway']
  if (rail === 'platform' || (t['public_transport'] === 'platform' && (t['train'] === 'yes' || t['subway'] === 'yes' || t['light_rail'] === 'yes'))) {
    return type === 'node' ? null : 'platform'
  }
  if (type === 'node') {
    if (rail === 'subway_entrance' || rail === 'train_station_entrance') return 'entrance'
    if (hw === 'elevator') return 'lift'
    return rail === 'station' ? 'station' : null
  }
  if (hw === 'elevator') return 'lift'
  if (hw === 'steps') return t['conveying'] && t['conveying'] !== 'no' ? 'escalator' : 'stairs'
  if (rail && /^(rail|subway|light_rail|narrow_gauge)$/.test(rail)) return 'track'
  if (rail === 'tram' && isUnderStreet(t)) return 'track'
  const below = isUnderStreet(t) || [...parseLevels(t['level']), ...(t['level'] ? [] : levelsOfFloor(t['level:ref']))].some((l) => l < 0)
  if (hw && /^(corridor|footway|pedestrian|path|cycleway)$/.test(hw) && below) return 'corridor'
  if (/^(area|room|corridor|level|yes)$/.test(t['indoor'] ?? '') && !hw && !t['building'] && !t['shop'] && below) return 'hall'
  return null
}

/** The parts of every station in a raw Overpass reply, surface tracks included. */
export function readStationParts(elements: ReadonlyArray<unknown>): StationPart[] {
  const out: StationPart[] = []
  const seen = new Set<string>()
  const steps: StationPart[] = []
  for (const raw of elements) {
    const el = raw as RawEl
    const t = el?.tags
    if (!t) continue
    const kind = partKind(t, el.type)
    if (!kind) continue
    const id = `${el.type === 'node' ? 'n' : el.type === 'way' ? 'w' : 'r'}${el.id}`
    if (seen.has(id)) continue
    seen.add(id)
    const layer = Number.parseInt(t['layer'] ?? '', 10)
    const width = Number.parseFloat(t['width'] ?? '')
    const incline = (t['incline'] ?? '').trim().toLowerCase()
    const said = parseLevels(t['level']), floor = t['level:ref']?.trim()
    const base = {
      kind, levels: said.length > 0 ? said : levelsOfFloor(floor),
      ...(floor && floor.length <= 5 && !/[;,]/.test(floor) ? { floor } : {}),
      ...(Number.isFinite(layer) ? { layer } : {}),
      under: isUnderStreet(t) || ((kind === 'platform' || kind === 'track') && layer < 0 && t['cutting'] === undefined),
      ...(kind === 'track' ? { system: /^(subway|light_rail)$/.test(t['railway']) ? 'metro' as const : 'rail' as const } : {}),
      ...(Number.isFinite(width) && width > 0.6 ? { widthM: Math.min(30, width) } : {}),
      ...(/^\d+$/.test(t['step_count'] ?? '') && Number(t['step_count']) > 1 ? { steps: Math.min(400, Number(t['step_count'])) } : {}),
      ...(/^up|^\d/.test(incline) ? { climbs: 1 as const } : /^down|^-\d/.test(incline) ? { climbs: -1 as const } : {}),
      ...(t['name'] ?? (kind === 'station' ? undefined : t['ref']) ? { name: t['name'] ?? t['ref'] } : {}),
      ...(kind === 'station' && t['operator'] ? { operator: t['operator'] } : {}),
    }
    if (el.type === 'node') {
      if (Number.isFinite(el.lat) && Number.isFinite(el.lon)) out.push({ id, ...base, points: [{ lat: el.lat!, lon: el.lon! }] })
      continue
    }
    if (el.type === 'relation') {
      // Only an outline closed in one member: the rest is for the ring assembler.
      ;(el.members ?? []).forEach((m, i) => {
        const pts = clean(m.geometry)
        if (m.role !== 'inner' && pts.length > 3 && pointKey(pts[0]) === pointKey(pts[pts.length - 1])) {
          out.push({ id: `${id}-${i}`, ...base, points: pts.slice(0, -1), area: true })
        }
      })
      continue
    }
    const pts = clean(el.geometry)
    if (pts.length < 2) continue
    const closed = pts.length > 3 && pointKey(pts[0]) === pointKey(pts[pts.length - 1])
    if (kind === 'lift') {
      const ring = closed ? pts.slice(0, -1) : pts
      out.push({ id, ...base, points: [{ lat: ring.reduce((s, p) => s + p.lat, 0) / ring.length, lon: ring.reduce((s, p) => s + p.lon, 0) / ring.length }] })
      continue
    }
    if (kind === 'hall' && !closed) continue
    const area = closed && kind !== 'track' && kind !== 'stairs' && kind !== 'escalator'
      && (kind !== 'corridor' || t['area'] === 'yes' || t['highway'] === 'pedestrian')
    const part: StationPart = { id, ...base, points: area ? pts.slice(0, -1) : pts, ...(area ? { area } : {}) }
    if (kind === 'stairs' || kind === 'escalator') steps.push(part)
    else out.push(part)
  }
  // Stairs belong here when they, or what they touch, go under the street. A
  // flight between two streets is somebody else's.
  const below = new Set<string>()
  for (const p of out) if (p.under && p.kind !== 'track') for (const q of p.points) below.add(pointKey(q))
  let open = steps
  for (let pass = 0; pass < 6 && open.length > 0; pass++) {
    const rest: StationPart[] = []
    for (const s of open) {
      const ends = [pointKey(s.points[0]), pointKey(s.points[s.points.length - 1])]
      const up = s.levels.length > 0 && Math.min(...s.levels) >= 0
      if (s.under || s.levels.some((l) => l < 0) || (!up && ends.some((k) => below.has(k)))) {
        out.push(s)
        // Its lower end is under the street too; which one that is, is solved later.
        for (const k of ends) if (!below.has(k) && s.under) below.add(k)
      } else rest.push(s)
    }
    if (rest.length === open.length) break
    open = rest
  }
  const kept = out.some((p) => p.under || p.levels.some((l) => l < 0)) ? out : []
  return kept.sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
}

/** The station parts carried by a parsed set of features, never one twice. */
export function stationPartsOf(features: ReadonlyArray<OsmFeature>): StationPart[] {
  const out = new Map<string, StationPart>()
  for (const f of features) for (const p of f.style?.stationParts ?? []) if (!out.has(p.id)) out.set(p.id, p)
  return [...out.values()]
}

/**
 * What of a map the trains of a station need before the city is built. With its
 * platforms the tunnels too, although they are not seen: they say which track
 * goes to which station, and without them a train stands at the wrong platform.
 */
export const isTrainTunnel = (f: OsmFeature): boolean =>
  f.style.railKind === 'platform' || !!f.style.stationParts || (f.kind === 'rail' && f.vertical?.structure === 'tunnel')

// ── Solving ───────────────────────────────────────────────────────────────────

type V = { x: number; y: number }

const isJoiner = (p: StationPart): boolean => p.kind === 'stairs' || p.kind === 'escalator' || p.kind === 'lift'

function distToLine(p: V, line: ReadonlyArray<V>, closed: boolean): number {
  let best = Infinity
  const n = closed ? line.length : line.length - 1
  if (line.length === 1) return Math.hypot(p.x - line[0].x, p.y - line[0].y)
  for (let i = 0; i < n; i++) {
    const a = line[i], b = line[(i + 1) % line.length]
    const dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy
    const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2)) : 0
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

function insideRing(p: V, ring: ReadonlyArray<V>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

const lengthOf = (line: ReadonlyArray<V>): number => {
  let s = 0
  for (let i = 1; i < line.length; i++) s += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y)
  return s
}

const median = (v: number[]): number => { const s = [...v].sort((a, b) => a - b); return s[Math.floor((s.length - 1) * 0.6)] }

/** Two parts of one station lie within this of each other, metres. */
const CLUSTER_M = 22

/**
 * Solve every station of a set of parts. Deterministic: the same parts give the
 * same answer whatever order they came in.
 */
export function solveStationLevels(input: ReadonlyArray<StationPart>): StationModel {
  return runToEnd(stationLevelSteps(input))
}

/** The same, a little at a time: a station of a thousand parts takes over a second. */
export function* stationLevelSteps(input: ReadonlyArray<StationPart>): Steps<StationModel> {
  const parts = [...input].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  if (parts.length === 0) return { stations: [], parts: [] }
  const o = parts[0].points[0]
  const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const local = (p: LatLonPoint): V => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const back = (p: V): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })
  const plan = parts.map((p) => p.points.map(local))

  const walk = parts.map((_, i) => i).filter((i) => parts[i].kind !== 'track' && parts[i].kind !== 'station')
  const touching = new Map<string, number[]>()
  for (const i of walk) for (const k of new Set(parts[i].points.map(pointKey))) {
    const list = touching.get(k)
    if (list) list.push(i); else touching.set(k, [i])
  }

  // ── Which parts are one station ─────────────────────────────────────────────
  const root = parts.map((_, i) => i)
  const find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i] } return i }
  const join = (a: number, b: number): void => { const p = find(a), q = find(b); if (p !== q) root[Math.max(p, q)] = Math.min(p, q) }
  const cells = new Map<string, number>()
  for (const i of walk) {
    if (i % 100 === 0) yield
    const pts = plan[i]
    const n = parts[i].area ? pts.length : pts.length - 1
    const visit = (p: V): void => {
      const cx = Math.floor(p.x / CLUSTER_M), cy = Math.floor(p.y / CLUSTER_M)
      const own = `${cx}:${cy}`
      if (cells.has(own)) join(i, cells.get(own)!); else cells.set(own, i)
      for (const [dx, dy] of [[1, 0], [0, 1], [-1, 0], [0, -1]]) {
        const near = cells.get(`${cx + dx}:${cy + dy}`)
        if (near !== undefined) join(i, near)
      }
    }
    if (pts.length === 1) { visit(pts[0]); continue }
    for (let k = 0; k < n; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length], m = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / 15))
      for (let s = 0; s <= m; s++) visit({ x: a.x + ((b.x - a.x) * s) / m, y: a.y + ((b.y - a.y) * s) / m })
    }
  }

  // ── The order of the levels ─────────────────────────────────────────────────
  // What `layer` means in each station, where parts carry both tags.
  const calibration = new Map<string, number[]>()
  for (const i of walk) {
    const p = parts[i]
    if (p.layer === undefined || p.levels.length !== 1 || isJoiner(p)) continue
    const k = `${find(i)}:${p.layer}`
    const list = calibration.get(k)
    if (list) list.push(p.levels[0]); else calibration.set(k, [p.levels[0]])
  }
  const flat = new Map<number, { level: number; order: LevelConfidence }>()
  for (const i of walk) {
    const p = parts[i]
    if (isJoiner(p)) continue
    if (p.levels.length > 0) { flat.set(i, { level: Math.min(...p.levels), order: 'mapped' }); continue }
    if (p.kind === 'entrance') { flat.set(i, { level: 0, order: 'deduced' }); continue }
    if (p.layer !== undefined && p.layer < 0) {
      const seen = calibration.get(`${find(i)}:${p.layer}`)
      flat.set(i, { level: seen ? median(seen) : p.layer, order: 'deduced' })
    } else if (!p.under) flat.set(i, { level: Math.max(0, p.layer ?? 0), order: 'deduced' })
  }
  const nodeLevel = (k: string, but: number): number | null => {
    const v = (touching.get(k) ?? []).filter((j) => j !== but && flat.has(j) && parts[j].kind !== 'entrance').map((j) => flat.get(j)!.level)
    if (v.length > 0) return Math.min(...v)
    return (touching.get(k) ?? []).some((j) => j !== but && parts[j].kind === 'entrance' && flat.get(j)!.level === 0) ? 0 : null
  }
  /** Ends of what climbs: level at the first and at the last point. */
  const ends = new Map<number, { a: number; b: number; order: LevelConfidence }>()
  const endKeys = (i: number): [string, string] => [pointKey(parts[i].points[0]), pointKey(parts[i].points[parts[i].points.length - 1])]
  const known = (k: string, but: number): number | null => {
    const f = nodeLevel(k, but)
    if (f !== null) return f
    for (const j of touching.get(k) ?? []) {
      const e = j !== but ? ends.get(j) : undefined
      if (e && parts[j].kind !== 'lift') return endKeys(j)[0] === k ? e.a : e.b
    }
    return null
  }
  for (let pass = 0; pass < 10; pass++) {
    yield
    let changed = false
    for (const i of walk) {
      const p = parts[i]
      if (isJoiner(p)) {
        if (ends.has(i) || p.kind === 'lift') continue
        const [ka, kb] = endKeys(i)
        const a = known(ka, i), b = known(kb, i)
        const hi = p.levels.length ? Math.max(...p.levels) : NaN, lo = p.levels.length ? Math.min(...p.levels) : NaN
        if (hi > lo) {
          // Which end is up: the slope arrow, then the floor each end is on.
          const up = p.climbs ?? (a !== null && b !== null && a !== b ? (b > a ? 1 : -1)
            : a !== null ? (Math.abs(a - hi) < Math.abs(a - lo) ? -1 : 1)
              : b !== null ? (Math.abs(b - hi) < Math.abs(b - lo) ? 1 : -1) : pass > 4 ? -1 : 0)
          if (up !== 0) { ends.set(i, up > 0 ? { a: lo, b: hi, order: 'mapped' } : { a: hi, b: lo, order: 'mapped' }); changed = true }
        } else if (a !== null && b !== null && a !== b) {
          ends.set(i, { a, b, order: 'deduced' }); changed = true
        } else if (pass > 2 && (a !== null || b !== null)) {
          // One end known. The arrow says up or down; without one, stairs that
          // leave the street go down, and the rest climb towards it.
          const from = (a ?? b)!, atA = a !== null
          const up = p.climbs !== undefined ? (atA ? p.climbs : -p.climbs) : from >= 0 ? -1 : (p.layer ?? from) < from ? -1 : 1
          const to = Math.min(0, from + up)
          if (to !== from) { ends.set(i, atA ? { a: from, b: to, order: 'typical' } : { a: to, b: from, order: 'typical' }); changed = true }
        }
      } else if (!flat.has(i)) {
        const v = p.points.map((q) => known(pointKey(q), i)).filter((x): x is number => x !== null && x < 0)
        if (v.length > 0) { flat.set(i, { level: median(v), order: 'deduced' }); changed = true }
      }
    }
    if (!changed && pass > 5) break
  }
  for (const i of walk) {
    const p = parts[i]
    if (p.kind === 'lift') {
      const on = p.levels.length > 1 ? p.levels
        : [...p.levels, ...p.points.flatMap((q) => (touching.get(pointKey(q)) ?? []).filter((j) => j !== i && flat.has(j)).map((j) => flat.get(j)!.level))]
      const hi = on.length ? Math.max(...on) : 0, lo = on.length ? Math.min(...on) : 0
      if (lo < 0) ends.set(i, { a: hi > lo ? hi : 0, b: lo, order: p.levels.length > 1 ? 'mapped' : 'deduced' })
    } else if (isJoiner(p) && !ends.has(i)) {
      if (p.levels.length === 0 && !p.under) continue
      const at = p.levels.length ? p.levels[0] : Math.min(-1, p.layer ?? -1)
      ends.set(i, p.climbs === 1 ? { a: at, b: Math.min(0, at + 1), order: 'typical' } : { a: Math.min(0, at + 1), b: at, order: 'typical' })
    } else if (!isJoiner(p) && !flat.has(i)) flat.set(i, { level: -1, order: 'typical' })
  }

  // ── The depth of each level, station by station ─────────────────────────────
  const D = LEVEL_DEFAULTS
  const groups = new Map<number, number[]>()
  for (const i of walk) { const r = find(i), g = groups.get(r); if (g) g.push(i); else groups.set(r, [i]) }
  const stations: Station[] = []
  const stationOf = new Map<number, number>()
  const depthOf: Array<Map<number, number>> = []
  for (const members of groups.values()) {
    yield
    const platforms = new Set<number>(), order = new Map<number, LevelConfidence>([[0, 'mapped']])
    const rank = { mapped: 2, deduced: 1, typical: 0 }
    const note = (level: number, c: LevelConfidence): void => {
      if (level > 0) return
      const had = order.get(level)
      if (!had || rank[c] > rank[had]) order.set(level, c)
    }
    for (const i of members) {
      const f = flat.get(i), e = ends.get(i)
      if (f) { note(f.level, f.order); if (parts[i].kind === 'platform') platforms.add(f.level) }
      if (e) { note(e.a, e.order); note(e.b, e.order) }
    }
    const list = [...order.keys()].sort((a, b) => b - a)
    if (list.length < 2) continue
    /** Heights that what climbs between two levels gives, best evidence last. */
    const climbs = new Map<string, Array<{ w: number; m: number }>>()
    for (const i of members) {
      const e = ends.get(i), p = parts[i]
      if (!e || p.kind === 'lift' || e.a === e.b || e.order === 'typical') continue
      const run = lengthOf(plan[i])
      const m = p.steps ? p.steps * D.riserM : p.kind === 'escalator' ? (run - D.escalatorCombsM) * D.escalatorGrade : run * D.stairGrade
      if (m < 2.4) continue // a few steps in a corridor say nothing about a storey
      const k = `${Math.max(e.a, e.b)}>${Math.min(e.a, e.b)}`
      const had = climbs.get(k), v = { w: p.steps ? 3 : p.kind === 'escalator' ? 2 : 1, m }
      if (had) had.push(v); else climbs.set(k, [v])
    }
    // The name most of its parts give a floor.
    const names = new Map<number, Map<string, number>>()
    for (const i of members) {
      const f = parts[i].floor, at = flat.get(i)?.level
      if (!f || at === undefined || at >= 0) continue
      const m = names.get(at) ?? new Map<string, number>()
      m.set(f, (m.get(f) ?? 0) + 1); names.set(at, m)
    }
    const floorOf = (level: number): string | undefined => [...(names.get(level) ?? [])].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))[0]?.[0]
    const depths = new Map<number, number>([[0, 0]])
    const levels: StationLevel[] = []
    for (let k = 1; k < list.length; k++) {
      const hi = list[k - 1], lo = list[k]
      const seen = climbs.get(`${hi}>${lo}`) ?? []
      const best = seen.length ? Math.max(...seen.map((v) => v.w)) : 0
      const span = Math.max(0.5, hi - lo)
      let gap = hi === 0 ? D.firstM + (span - 1) * D.storeyM : span * D.storeyM
      let conf: LevelConfidence = 'typical'
      if (best > 0) { gap = Math.min(34, median(seen.filter((v) => v.w === best).map((v) => v.m))); conf = 'deduced' }
      // A line that misses a level in between: what goes past it, less what is known.
      else for (let j = k - 2; j >= 0 && conf === 'typical'; j--) {
        const past = climbs.get(`${list[j]}>${lo}`)
        if (past) { gap = Math.min(34, median(past.map((v) => v.m)) - (depths.get(hi)! - depths.get(list[j])!)); conf = 'deduced' }
      }
      const least = (platforms.has(lo) ? D.minPlatformGapM : D.minGapM) * (span < 1 ? 0.6 : 1) + (hi === 0 ? D.coverM : 0)
      gap = Math.max(least, gap)
      depths.set(lo, depths.get(hi)! + gap)
      const floor = floorOf(lo)
      levels.push({ level: lo, ...(floor ? { floor } : {}), depthM: depths.get(lo)!, order: order.get(lo)!, depth: conf, platform: platforms.has(lo) })
    }
    const index = stations.length
    for (const i of members) stationOf.set(i, index)
    depthOf.push(depths)
    const all = members.flatMap((i) => plan[i])
    const centre = { x: all.reduce((s, p) => s + p.x, 0) / all.length, y: all.reduce((s, p) => s + p.y, 0) / all.length }
    // The station node nearest to any of its parts names it.
    let name: { i: number; d: number } | null = null
    for (let i = 0; i < parts.length; i++) {
      if (parts[i].kind !== 'station') continue
      yield
      const d = Math.min(...members.map((m) => (parts[m].area && insideRing(plan[i][0], plan[m]) ? 0 : distToLine(plan[i][0], plan[m], !!parts[m].area))))
      if (d < 60 && (!name || d < name.d)) name = { i, d }
    }
    const named = name as { i: number; d: number } | null
    stations.push({
      id: named ? parts[named.i].id : parts[members[0]].id,
      ...(named && parts[named.i].name ? { name: parts[named.i].name } : {}),
      centre: back(centre), levels,
      links: members.filter((i) => ends.has(i) && ends.get(i)!.a !== ends.get(i)!.b)
        .map((i) => ({ id: parts[i].id, kind: parts[i].kind, from: ends.get(i)!.a, to: ends.get(i)!.b })),
    })
  }

  yield
  // ── The depth of each part ──────────────────────────────────────────────────
  const depthAt = (i: number, level: number): number => {
    const d = depthOf[stationOf.get(i) ?? -1]
    return d?.get(level) ?? -Math.max(0, level) * D.storeyM
  }
  /** Depths agreed at shared points: floors first, then what hangs between them. */
  const held = new Map<string, number>()
  for (const [k, list] of touching) {
    const on = list.filter((i) => flat.has(i) && stationOf.has(i) && parts[i].kind !== 'entrance')
    if (on.length > 0) held.set(k, on.reduce((s, i) => s + depthAt(i, flat.get(i)!.level), 0) / on.length)
  }
  // Two or more flights with only a landing between them: the landing hangs
  // where their lengths put it, not on either of the floors they are tagged with.
  const free = new Map<string, Array<{ to: string; w: number }>>()
  const flights = walk.filter((i) => isJoiner(parts[i]) && parts[i].kind !== 'lift' && ends.has(i) && stationOf.has(i))
  const meet = new Map<string, number>()
  for (const i of flights) for (const k of new Set(endKeys(i))) meet.set(k, (meet.get(k) ?? 0) + 1)
  for (const i of flights) {
    const [ka, kb] = endKeys(i), e = ends.get(i)!, w = 1 / Math.max(1, lengthOf(plan[i]))
    for (const [k, other, level] of [[ka, kb, e.a], [kb, ka, e.b]] as Array<[string, string, number]>) {
      if (held.has(k)) continue
      if ((meet.get(k) ?? 0) < 2) { held.set(k, depthAt(i, level)); continue }
      const list = free.get(k)
      if (list) list.push({ to: other, w }); else free.set(k, [{ to: other, w }])
    }
  }
  const hung = new Map<string, number>([...free.keys()].map((k) => [k, NaN]))
  for (let pass = 0; pass < 60 && free.size > 0; pass++) for (const [k, list] of free) {
    let s = 0, w = 0
    for (const e of list) {
      const d = held.get(e.to) ?? hung.get(e.to)!
      if (Number.isFinite(d)) { s += d * e.w; w += e.w }
    }
    if (w > 0) hung.set(k, s / w)
  }

  yield
  const solved: SolvedPart[] = []
  parts.forEach((p, i) => {
    if (p.kind === 'track' || p.kind === 'station') return
    const station = stationOf.get(i)
    if (station === undefined) return
    const e = ends.get(i), f = flat.get(i)
    if (p.kind === 'lift') {
      if (e) solved.push({ part: p, station, line: [p.points[0], p.points[0]], depthM: [depthAt(i, e.a), depthAt(i, e.b)], from: e.a, to: e.b, order: e.order })
      return
    }
    if (e) {
      const [ka, kb] = endKeys(i)
      const at = (k: string, level: number): number => {
        const d = held.get(k) ?? hung.get(k)
        return d !== undefined && Number.isFinite(d) ? d : depthAt(i, level)
      }
      const a = at(ka, e.a), b = at(kb, e.b), total = lengthOf(plan[i]) || 1
      let s = 0
      const depthM = plan[i].map((q, k) => { if (k > 0) s += Math.hypot(q.x - plan[i][k - 1].x, q.y - plan[i][k - 1].y); return a + ((b - a) * s) / total })
      solved.push({ part: p, station, line: p.points, depthM, from: e.a, to: e.b, order: e.order })
      return
    }
    if (!f) return
    const own = depthAt(i, f.level)
    // A corridor that meets another floor slopes to it: no step at the join.
    const depthM = p.area || p.kind === 'platform' || p.kind === 'entrance' ? p.points.map(() => own)
      : p.points.map((q) => held.get(pointKey(q)) ?? own)
    solved.push({ part: p, station, line: p.points, depthM, from: f.level, to: f.level, order: f.order })
  })

  for (const t of yield* solveTracks(parts, plan, solved)) solved.push({ ...t, line: t.line.map(back) })
  return { stations, parts: solved }
}

// ── Tracks ────────────────────────────────────────────────────────────────────

/** A platform edge this near a track's centreline is that track's platform. */
const BESIDE_M = 4.5
const TRACK_STEP_M = 12
/** How far a station's own depth is felt along the line before the typical one. */
const FADE_M = 260
const REACH_M = 900
const CROSS_CLEAR_M = 6.6

function* solveTracks(
  parts: ReadonlyArray<StationPart>, plan: ReadonlyArray<ReadonlyArray<V>>, walked: ReadonlyArray<SolvedPart>,
): Steps<Array<Omit<SolvedPart, 'line'> & { line: V[] }>> {
  const D = LEVEL_DEFAULTS
  const tracks = parts.map((_, i) => i).filter((i) => parts[i].kind === 'track')
  const under = tracks.filter((i) => parts[i].under)
  if (tracks.length === 0) return []
  const index = new Map(parts.map((p, i) => [p.id, i]))
  const platforms = walked.filter((s) => s.part.kind === 'platform' && s.from < 0).map((s) => {
    const ring = plan[index.get(s.part.id)!]
    return { s, ring, x0: Math.min(...ring.map((p) => p.x)) - 9, x1: Math.max(...ring.map((p) => p.x)) + 9,
      y0: Math.min(...ring.map((p) => p.y)) - 9, y1: Math.max(...ring.map((p) => p.y)) + 9 }
  })

  interface Node { x: number; y: number; near: Array<{ to: number; d: number }>; grade: number; want: number
    anchor: number | null; station: number; ways: Set<number> }
  const nodes: Node[] = []
  const at = new Map<string, number>()
  const lines = new Map<number, number[]>()
  const open = new Set<string>()
  for (const i of tracks) if (!parts[i].under) for (const p of parts[i].points) open.add(pointKey(p))
  for (const i of under) {
    yield
    const p = parts[i], pts = plan[i], grade = D.trackGrade[p.system ?? 'rail']
    const layer = p.levels.length === 1 && p.levels[0] < 0 ? p.levels[0] : p.layer ?? -1
    const want = D.line[p.system ?? 'rail'] + D.layerStepM * Math.max(0, -layer - 1)
    const ids: number[] = []
    const add = (v: V, k: string | null): void => {
      let n = k !== null ? at.get(k) : undefined
      if (n === undefined) {
        n = nodes.length
        nodes.push({ x: v.x, y: v.y, near: [], grade, want, anchor: null, station: -1, ways: new Set() })
        if (k !== null) at.set(k, n)
      }
      nodes[n].ways.add(i)
      const last = ids[ids.length - 1]
      if (last === n) return
      if (last !== undefined) {
        const d = Math.hypot(nodes[last].x - v.x, nodes[last].y - v.y)
        nodes[last].near.push({ to: n, d }); nodes[n].near.push({ to: last, d })
      }
      ids.push(n)
    }
    pts.forEach((v, k) => {
      if (k > 0) {
        const a = pts[k - 1], m = Math.min(200, Math.ceil(Math.hypot(v.x - a.x, v.y - a.y) / TRACK_STEP_M))
        for (let s = 1; s < m; s++) add({ x: a.x + ((v.x - a.x) * s) / m, y: a.y + ((v.y - a.y) * s) / m }, null)
      }
      add(v, pointKey(p.points[k]))
    })
    lines.set(i, ids)
    // Beside a platform the track is a platform's height below it.
    for (const n of ids) {
      const v = nodes[n]
      let best: { cost: number; depth: number; station: number } | null = null
      for (const q of platforms) {
        if (v.x < q.x0 || v.x > q.x1 || v.y < q.y0 || v.y > q.y1) continue
        const d = q.s.part.area ? (insideRing(v, q.ring) ? 0 : distToLine(v, q.ring, true)) : distToLine(v, q.ring, false) - 1.5
        if (d > BESIDE_M) continue
        const same = q.s.part.layer !== undefined && p.layer !== undefined ? Math.abs(q.s.part.layer - p.layer) : Math.abs(q.s.from - layer)
        // Another line's platform, a storey over or under this one.
        if (same >= 1 && platforms.some((o) => o !== q && o.s.station === q.s.station && o.s.from !== q.s.from)) continue
        const cost = d + same * 10
        if (!best || cost < best.cost) best = { cost, depth: q.s.depthM[0] + D.platformM, station: q.s.station }
      }
      if (best && v.anchor === null) { v.anchor = best.depth; v.station = best.station }
    }
    for (const e of [0, p.points.length - 1]) {
      const k = pointKey(p.points[e])
      const n = at.get(k)!
      if (open.has(k) && nodes[n].anchor === null) { nodes[n].anchor = D.mouthM; nodes[n].station = -2 }
    }
  }

  // Parallel tracks of one line lie side by side at one depth, though only the
  // inner ones touch the platform and nothing mapped joins them.
  const cell = 40
  const bins = new Map<string, number[]>()
  nodes.forEach((v, n) => {
    const k = `${Math.floor(v.x / 10)}:${Math.floor(v.y / 10)}`
    const list = bins.get(k)
    if (list) list.push(n); else bins.set(k, [n])
  })
  const layerOf = (i: number): number => parts[i].layer ?? parts[i].levels[0] ?? -1
  // The first way of each node, once: this is asked nine cells of nodes at a time.
  const wayOf = nodes.map((v) => v.ways.values().next().value as number)
  for (let n = 0; n < nodes.length; n++) {
    if (n % 400 === 0) yield
    const v = nodes[n]
    const own = wayOf[n], cx = Math.floor(v.x / 10), cy = Math.floor(v.y / 10)
    let best = -1, d = 9
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const m of bins.get(`${cx + dx}:${cy + dy}`) ?? []) {
      const other = wayOf[m]
      if (m === n || v.ways.has(other)) continue
      if (parts[other].system !== parts[own].system || layerOf(other) !== layerOf(own)) continue
      const l = Math.hypot(nodes[m].x - v.x, nodes[m].y - v.y)
      if (l < d) { d = l; best = m }
    }
    if (best >= 0) { v.near.push({ to: best, d }); nodes[best].near.push({ to: n, d }) }
  }

  // Every node starts from the stations it is near, weighted by distance along
  // the line, and from the typical depth where none is near.
  const sum = new Float64Array(nodes.length), weight = new Float64Array(nodes.length)
  const spread = (from: ReadonlyArray<number>, visit: (n: number, d: number) => void): void => {
    const dist = new Map<number, number>(from.map((n) => [n, 0])), queue = [...from]
    const queued = new Set(from)
    for (let head = 0; head < queue.length; head++) {
      const n = queue[head], d = dist.get(n)!
      queued.delete(n)
      for (const e of nodes[n].near) {
        const nd = d + e.d
        if (nd < REACH_M && nd < (dist.get(e.to) ?? Infinity) - 0.5) {
          dist.set(e.to, nd)
          if (!queued.has(e.to)) { queued.add(e.to); queue.push(e.to) }
        }
      }
    }
    dist.forEach((d, n) => visit(n, d))
  }
  const groups = new Map<number, number[]>()
  nodes.forEach((n, i) => { if (n.anchor !== null) { const g = groups.get(n.station); if (g) g.push(i); else groups.set(n.station, [i]) } })
  for (const g of groups.values()) {
    const levels = new Map<number, number[]>()
    for (const n of g) { const k = nodes[n].anchor!; const l = levels.get(k); if (l) l.push(n); else levels.set(k, [n]) }
    for (const [m, from] of levels) { yield; spread(from, (n, d) => {
      const w = 1 / Math.max(1, d) ** 2
      sum[n] += m * w; weight[n] += w
    }) }
  }
  const typical = 1 / FADE_M ** 2
  const depth = nodes.map((v, n) => v.anchor ?? (sum[n] + v.want * typical) / (weight[n] + typical))

  // Where one line passes over another.
  const grid = new Map<string, Array<[number, number, number]>>()
  for (const [way, ids] of lines) for (let k = 1; k < ids.length; k++) {
    const a = nodes[ids[k - 1]], b = nodes[ids[k]]
    const key = `${Math.floor((a.x + b.x) / 2 / cell)}:${Math.floor((a.y + b.y) / 2 / cell)}`
    const list = grid.get(key)
    if (list) list.push([way, ids[k - 1], ids[k]]); else grid.set(key, [[way, ids[k - 1], ids[k]]])
  }
  const crossings: Array<{ over: number; below: number }> = []
  let looked = 0
  for (const [key, list] of grid) {
    if (++looked % 20 === 0) yield
    const [cx, cy] = key.split(':').map(Number)
    const near = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1]].flatMap(([dx, dy]) => grid.get(`${cx + dx}:${cy + dy}`) ?? [])
    for (const [w, a, b] of list) for (const [u, c, d] of near) {
      if (u === w || a === c || a === d || b === c || b === d) continue
      const P = nodes[a], Q = nodes[b], R = nodes[c], S = nodes[d]
      const den = (Q.x - P.x) * (S.y - R.y) - (Q.y - P.y) * (S.x - R.x)
      if (Math.abs(den) < 1e-9) continue
      const t = ((R.x - P.x) * (S.y - R.y) - (R.y - P.y) * (S.x - R.x)) / den
      const s = ((R.x - P.x) * (Q.y - P.y) - (R.y - P.y) * (Q.x - P.x)) / den
      if (t < 0 || t > 1 || s < 0 || s > 1) continue
      // On one layer it is a junction on the flat, or nobody said who is over whom.
      const la = layerOf(w), lb = layerOf(u)
      if (la !== lb) crossings.push(la > lb ? { over: a, below: c } : { over: c, below: a })
    }
  }
  // Three things to agree on, a little at a time: no steeper than a train can
  // climb, the lower line clear of the upper one, and a roof over both. Platforms
  // and mouths stay where they are.
  const edges = nodes.flatMap((v, n) => v.near.filter((e) => e.to > n).map((e) => ({ n, to: e.to, most: e.d * Math.min(v.grade, nodes[e.to].grade) })))
  const move = (n: number, by: number): void => { if (nodes[n].anchor === null) depth[n] = Math.max(D.mouthM, depth[n] + by) }
  for (let pass = 0; pass < 120; pass++) {
    if (pass % 4 === 0) yield
    let worst = 0
    if (pass < 90) for (const { over, below } of crossings) {
      const need = depth[over] + CROSS_CLEAR_M - depth[below]
      if (need <= 0.05) continue
      const fixed = nodes[below].anchor !== null
      move(below, need * 0.8); move(over, -need * (fixed ? 1 : 0.2))
    }
    for (let k = 0; k < edges.length; k++) {
      const { n, to, most } = edges[pass % 2 ? edges.length - 1 - k : k]
      const d = depth[to] - depth[n], over = Math.abs(d) - most
      if (over <= 0) continue
      worst = Math.max(worst, over)
      const s = Math.sign(d) * over, a = nodes[n].anchor !== null, b = nodes[to].anchor !== null
      move(n, b ? s : s / 2); move(to, a ? -s : -s / 2)
    }
    if (worst < 0.05) break
  }

  return tracks.map((i) => {
    const ids = lines.get(i), p = parts[i]
    if (!ids) return { part: p, station: -1, line: [...plan[i]], depthM: p.points.map(() => 0), from: 0, to: 0, order: 'deduced' as const }
    const station = ids.map((n) => nodes[n].station).find((s) => s >= 0) ?? -1
    const level = p.levels[0] ?? p.layer ?? -1
    return { part: p, station, line: ids.map((n) => ({ x: nodes[n].x, y: nodes[n].y })), depthM: ids.map((n) => depth[n]),
      from: level, to: level, order: station >= 0 ? 'deduced' as const : 'typical' as const }
  })
}

// ── For whoever puts a model on the map ───────────────────────────────────────

/** The mapped station round a point. Every id is that of its map feature. */
export interface StationAt {
  station: Station
  /** From the point to the nearest part of the station, metres. */
  distanceM: number
  /** Stairs, escalators, ramps and lifts that open at the street, and entrance nodes. */
  mouths: SolvedPart[]
  corridors: SolvedPart[]
  /** Stairs, escalators and lifts wholly under the street. */
  inside: SolvedPart[]
  platforms: SolvedPart[]
  tracks: SolvedPart[]
}

/**
 * Which mapped mouths, corridors, platforms and tracks belong to the station
 * near a point: what a station model placed there may replace.
 *
 *     const near = stationAt(solveStationLevels(stationPartsOf(features)), { lat, lon })
 *     near?.mouths.map((m) => m.part.id)      // 'w549384298', 'n4332551986', …
 *     near?.platforms[0].depthM               // metres below the street, estimated
 *
 * It says what belongs together, not what to hide: a station complex has more
 * mouths than one model describes, so the caller still compares plans. Null when
 * no station has a part within `reachM`.
 */
export function stationAt(model: StationModel, at: LatLonPoint, reachM = 60): StationAt | null {
  const kx = 111_320 * Math.cos((at.lat * Math.PI) / 180)
  const local = (p: LatLonPoint): V => ({ x: (p.lon - at.lon) * kx, y: (p.lat - at.lat) * 111_132 })
  const zero = { x: 0, y: 0 }
  let best = -1, d = reachM
  for (const s of model.parts) {
    if (s.station < 0 || s.part.kind === 'track') continue
    const line = s.line.map(local)
    const own = s.part.area && insideRing(zero, line) ? 0 : distToLine(zero, line, !!s.part.area)
    if (own < d || (own === d && best < 0)) { d = own; best = s.station }
  }
  if (best < 0) return null
  const own = model.parts.filter((s) => s.station === best)
  const climbs = own.filter((s) => isJoiner(s.part))
  const atStreet = (s: SolvedPart): boolean => Math.min(...s.depthM) < 1
  return {
    station: model.stations[best], distanceM: d,
    mouths: [...climbs.filter(atStreet), ...own.filter((s) => s.part.kind === 'entrance')],
    inside: climbs.filter((s) => !atStreet(s)),
    corridors: own.filter((s) => s.part.kind === 'corridor' || s.part.kind === 'hall'),
    platforms: own.filter((s) => s.part.kind === 'platform'),
    tracks: own.filter((s) => s.part.kind === 'track'),
  }
}
