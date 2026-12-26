// ─── city-wall-tags ───────────────────────────────────────────────────────────
// The walls of a walled town, out of the ways they are mapped with. There are three:
//
//   • a thin area, `barrier=city_wall` closed on itself (Chiang Mai; Ávila is one ring of a
//     thousand points, its eighty towers included, and carries `building=yes` as well);
//   • a line, `barrier=city_wall`, of a stretch or of the whole circuit;
//   • buildings: `defensive_works=curtain_wall`, `tower:type=defensive` (Carcassonne).
//
// All of them become footprints, metres of real wall on the ground, and each says which part
// of the work it is, what it is made of and where the streets go through it. A height or a
// material nobody mapped is the usual one of the region, and stays marked as that.
//
// PURE: raw OSM elements in, features of the `barrier` kind out.

import type { LatLonPoint, OsmFeature } from './osm-features'

export type RampartPart = 'curtain' | 'tower' | 'gate'
export type RampartMaterial = 'brick' | 'greyBrick' | 'granite' | 'limestone' | 'earth' | 'stone'
/** The builders whose habits fill what the map leaves out: merlons, plinths, roofs, gates. */
export type RampartSchool = 'lanna' | 'china' | 'castile' | 'languedoc' | 'maghreb' | 'europe'

/** A street, a lane or a path that goes through the wall. */
export interface RampartWay {
  /** Where its middle line enters and leaves the footprint. */
  a: LatLonPoint; b: LatLonPoint
  widthM: number
  /** Nothing over it: the wall was pulled down there for the street. */
  open: boolean
  heightM: number
}

export interface Rampart {
  part: RampartPart
  school: RampartSchool
  material: RampartMaterial
  materialFrom: 'osm' | 'region'
  /** Of the walk over the ground outside, metres, where the map has it. */
  heightM?: number
  ruined?: boolean
  /** The footprint is a line made as wide as such walls are. */
  widthEstimated?: boolean
  ways: RampartWay[]
  /** A piece left standing, of a wall long gone: nothing is said of its top, so it is drawn plain, without battlements. */
  plain?: boolean
  /** A gate is mapped in the gap at one end of it: its doors hang there. */
  leaves?: boolean
}

interface P { x: number; y: number }
interface El {
  type?: string; id?: number; lat?: number; lon?: number; tags?: Record<string, string>
  geometry?: ReadonlyArray<LatLonPoint | null>
  members?: ReadonlyArray<{ type?: string; ref?: number; role?: string; geometry?: ReadonlyArray<LatLonPoint | null> }>
}

const num = (v: string | undefined): number | undefined => { const n = Number.parseFloat((v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : undefined }
const good = (g: ReadonlyArray<LatLonPoint | null> | undefined): LatLonPoint[] => (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)).map((p) => ({ lat: p.lat, lon: p.lon }))
const same = (a: LatLonPoint, b: LatLonPoint): boolean => a.lat === b.lat && a.lon === b.lon
const key = (p: LatLonPoint): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** Wider than this on average and a closed line runs round a place instead of being a wall's outline. */
const WALL_AT_MOST_M = 16

const BY_REGION: ReadonlyArray<{ box: readonly [number, number, number, number]; school: RampartSchool; material: RampartMaterial }> = [
  // south, west, north, east. The first that holds the place.
  { box: [5, 92, 23, 109.5], school: 'lanna', material: 'brick' },
  { box: [18, 97, 54, 135], school: 'china', material: 'greyBrick' },
  { box: [39.4, -8, 42.2, -3.3], school: 'castile', material: 'granite' },
  { box: [35.9, -10, 43.8, 0.2], school: 'castile', material: 'limestone' },
  { box: [41.5, -1.8, 45.2, 7.7], school: 'languedoc', material: 'limestone' },
  { box: [27, -13.5, 35.9, 11.6], school: 'maghreb', material: 'earth' },
]
/** Castles of white plaster and tiles on stone bases: none of these builders. Their gates and turrets are buildings. */
const JAPAN = [24, 129.45, 46, 146.5] as const
const inJapan = (p: LatLonPoint): boolean => p.lat >= JAPAN[0] && p.lat <= JAPAN[2] && p.lon >= JAPAN[1] && p.lon <= JAPAN[3]

export function rampartRegion(p: LatLonPoint): { school: RampartSchool; material: RampartMaterial } {
  const r = BY_REGION.find(({ box: [s, w, n, e] }) => p.lat >= s && p.lat <= n && p.lon >= w && p.lon <= e)
  return r ? { school: r.school, material: r.material } : { school: 'europe', material: 'stone' }
}

function taggedMaterial(t: Record<string, string>): RampartMaterial | null {
  const said = `${t['material'] ?? ''} ${t['building:material'] ?? ''} ${t['wall'] ?? ''} ${t['tower:construction'] ?? ''}`.toLowerCase()
  if (/brick/.test(said)) return 'brick'
  if (/granite/.test(said)) return 'granite'
  if (/limestone|sandstone/.test(said)) return 'limestone'
  if (/earth|adobe|mud|clay|pise/.test(said)) return 'earth'
  return null
}
/** `stone` says the family and not the stone: the region's own, where it builds in stone. */
const isStone = (t: Record<string, string>): boolean => /stone|masonry/.test(`${t['material'] ?? ''} ${t['building:material'] ?? ''} ${t['tower:construction'] ?? ''}`.toLowerCase())

/** Which part of the work an element is, or null. */
export function rampartPart(t: Record<string, string> | undefined): RampartPart | null {
  // A street on top of a wall is a street.
  if (!t || t['highway'] || t['demolished'] || t['razed:barrier'] || t['location'] === 'underground') return null
  // With storeys or a pitched roof of its own it is a house, whatever it was.
  if (t['building'] && (t['building:levels'] || t['building:min_level'] || (t['roof:shape'] && !/^(flat|conical|cone|pyramidal)$/.test(t['roof:shape'])))) return null
  const works = t['defensive_works'] ?? '', built = !!t['building'] && t['building'] !== 'no'
  if (t['historic'] === 'city_gate' || t['building'] === 'city_gate' || works === 'gatehouse' || works === 'gate') return built || t['barrier'] === 'city_wall' ? 'gate' : null
  if (t['tower:type'] === 'defensive' && !works && (t['building'] === 'tower' || t['man_made'] === 'tower' || t['historic'] === 'tower')) return 'tower'
  if (works === 'bastion' || works === 'tower') return 'tower'
  if (works === 'curtain_wall' || works === 'barbican' || works === 'battlement') return 'curtain'
  if (t['barrier'] === 'city_wall' || t['historic'] === 'citywalls') return 'curtain'
  return null
}

const WALKED = /^(footway|path|pedestrian|steps|cycleway|bridleway|corridor|track)$/
function wayWidth(t: Record<string, string>): number {
  const said = num(t['width']) ?? num(t['maxwidth:physical']) ?? num(t['maxwidth']), lanes = num(t['lanes'])
  if (said) return Math.min(24, said)
  if (WALKED.test(t['highway']) && t['highway'] !== 'pedestrian') return 1.9
  if (t['highway'] === 'pedestrian') return 3.4
  return lanes ? Math.min(24, lanes * 3.1 + 0.6) : t['highway'] === 'service' ? 3.2 : 4.6
}

const area2 = (r: ReadonlyArray<P>): number => { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; return a }
const inside = (p: P, r: ReadonlyArray<P>): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** A line as a footprint, `half` metres to each side, mitred and never a spike. */
export function widened(line: ReadonlyArray<P>, half: number): P[] {
  const n = line.length, L: P[] = [], R: P[] = []
  for (let i = 0; i < n; i++) {
    const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], p = line[i]
    const d0 = i > 0 ? unit(a, p) : unit(p, b), d1 = i < n - 1 ? unit(p, b) : d0
    const mx = -(d0.y + d1.y), my = d0.x + d1.x, l = Math.hypot(mx, my) || 1, k = Math.min(1.8, 1 / Math.max(0.3, (mx * -d1.y + my * d1.x) / l))
    L.push({ x: p.x + (mx / l) * half * k, y: p.y + (my / l) * half * k }); R.push({ x: p.x - (mx / l) * half * k, y: p.y - (my / l) * half * k })
  }
  return [...R, ...L.reverse()]
}
const unit = (a: P, b: P): P => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }

/** How thick a wall mapped as a line is, metres: nobody maps it, so an estimate by who built it. */
const LINE_WIDTH_M: Record<RampartSchool, number> = { lanna: 4.5, china: 11, castile: 2.6, languedoc: 2.2, maghreb: 2.4, europe: 2.2 }

/** Turned this much over a few metres, a wall has a tower at the corner (radians). */
const BEND = 0.5
const BEND_REACH_M = 7
const APART_M = 24

/** The towers a wall drawn as a line would have at its corners: round in the west, square elsewhere. */
export function bendTowers(line: ReadonlyArray<P>, half: number, school: RampartSchool): Array<{ at: P; radiusM: number; ring: P[] }> {
  const s = [0]
  for (let i = 1; i < line.length; i++) s.push(s[i - 1] + Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y))
  const at = (d: number): P => { let i = 1; while (i < line.length - 1 && s[i] < d) i++; const f = Math.max(0, Math.min(1, (d - s[i - 1]) / (s[i] - s[i - 1] || 1))); return { x: line[i - 1].x + (line[i].x - line[i - 1].x) * f, y: line[i - 1].y + (line[i].y - line[i - 1].y) * f } }
  const turns: Array<{ i: number; turn: number }> = []
  for (let i = 1; i < line.length - 1; i++) {
    if (s[i] < BEND_REACH_M || s[line.length - 1] - s[i] < BEND_REACH_M) continue
    const u = unit(at(s[i] - BEND_REACH_M), line[i]), v = unit(line[i], at(s[i] + BEND_REACH_M))
    const turn = Math.atan2(u.x * v.y - u.y * v.x, u.x * v.x + u.y * v.y)
    if (Math.abs(turn) > BEND) turns.push({ i, turn })
  }
  const out: Array<{ at: P; radiusM: number; ring: P[]; s: number }> = [], round = /^(europe|languedoc|castile)$/.test(school), radiusM = half * 1.35 + 1.7
  for (const { i, turn } of turns.sort((a, b) => Math.abs(b.turn) - Math.abs(a.turn))) {
    if (out.some((o) => Math.abs(o.s - s[i]) < APART_M)) continue
    const u = unit(at(s[i] - BEND_REACH_M), line[i]), v = unit(line[i], at(s[i] + BEND_REACH_M)), k = Math.sign(turn)
    // Out on the far side of the bend.
    const w = unit({ x: 0, y: 0 }, { x: (u.y + v.y) * k, y: -(u.x + v.x) * k }), c = { x: line[i].x + w.x * radiusM * 0.35, y: line[i].y + w.y * radiusM * 0.35 }
    const n = round ? 14 : 4, r = round ? radiusM : radiusM * 1.25, a0 = Math.atan2(w.y, w.x) + (round ? 0 : Math.PI / 4)
    out.push({ at: c, radiusM: r, s: s[i], ring: Array.from({ length: n }, (_, j) => ({ x: c.x + Math.cos(a0 + (j / n) * 2 * Math.PI) * r, y: c.y + Math.sin(a0 + (j / n) * 2 * Math.PI) * r })) })
  }
  return out.map(({ at: p, radiusM: r, ring }) => ({ at: p, radiusM: r, ring }))
}

/** A gate this near a wall is part of it, metres; a tower may stand on its own, in a castle inside the walls. */
const WITH_WALL_M = 14, WITH_TOWN_M = 90
/** A line shorter than this is what is left of a wall, metres. */
const REMNANT_M = 90

/** Longer than this it crosses a river, and not a ditch, metres. */
const MOAT_BRIDGE_M = 60

const apart = (g: P, ring: ReadonlyArray<P>): number => {
  let best = Infinity
  for (let j = 0; j < ring.length; j++) { const p = ring[j], q = ring[(j + 1) % ring.length], l2 = (q.x - p.x) ** 2 + (q.y - p.y) ** 2 || 1, s = Math.max(0, Math.min(1, ((g.x - p.x) * (q.x - p.x) + (g.y - p.y) * (q.y - p.y)) / l2)); best = Math.min(best, Math.hypot(g.x - p.x - s * (q.x - p.x), g.y - p.y - s * (q.y - p.y))) }
  return best
}

/** Does this line run on the masonry for most of its length? */
function onTop(line: ReadonlyArray<P>, pieces: ReadonlyArray<{ ring: P[]; x0: number; y0: number; x1: number; y1: number }>): boolean {
  let on = 0, all = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.ceil(l / 4)), nx = -(b.y - a.y) / (l || 1), ny = (b.x - a.x) / (l || 1)
    for (let k = 0; k < n; k++) {
      const x = a.x + ((b.x - a.x) * (k + 0.5)) / n, y = a.y + ((b.y - a.y) * (k + 0.5)) / n
      all += l / n
      // Drawn from the ground or the air, a metre out either way.
      if ([0, 1.2, -1.2].some((d) => pieces.some((w) => x + nx * d > w.x0 && x + nx * d < w.x1 && y + ny * d > w.y0 && y + ny * d < w.y1 && inside({ x: x + nx * d, y: y + ny * d }, w.ring)))) on += l / n
    }
  }
  return all > 0 && on > all * 0.6
}

export interface Ramparts {
  /** What the walls are drawn from. */
  features: OsmFeature[]
  /** Elements that say no more than that: `way:45976728`. */
  taken: ReadonlySet<string>
  /** Bridges to a gate over the ditch before it: level with the street that goes in, whatever passes below. Way ids. */
  moatBridges: ReadonlySet<number>
}

const NONE: Ramparts = { features: [], taken: new Set(), moatBridges: new Set() }

export function readRamparts(elements: ReadonlyArray<unknown>): Ramparts {
  const all: El[] = [], once = new Set<string>()
  let any = false
  for (const raw of elements) {
    const el = raw as El
    if (!el || typeof el !== 'object' || el.id === undefined) continue
    const k = `${el.type}:${el.id}`
    if (once.has(k)) continue
    once.add(k); all.push(el)
    if (!any && el.type !== 'node' && rampartPart(el.tags)) any = true
  }
  if (!any) return NONE

  const first = all.find((e) => e.type === 'way' && rampartPart(e.tags) && good(e.geometry).length > 1) ?? all.find((e) => rampartPart(e.tags) && e.members)
  const o = first && (good(first.geometry)[0] ?? good(first.members?.find((m) => good(m.geometry).length)?.geometry)[0])
  if (!o || inJapan(o)) return NONE
  const kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): P => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const back = (p: P): LatLonPoint => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })

  // A height, a material or a ruin said of the whole reaches its stretches.
  const inherited = new Map<number, Record<string, string>>()
  for (const el of all) if (el.type === 'relation' && el.tags && rampartPart(el.tags)) for (const q of el.members ?? []) if (q.ref !== undefined) inherited.set(q.ref, el.tags)

  const taken = new Set<string>(), features: OsmFeature[] = []
  const pieces: Array<{ f: OsmFeature; r: Rampart; ring: P[]; x0: number; y0: number; x1: number; y1: number }> = []
  const add = (el: El, id: string, ring: P[], part: RampartPart, t: Record<string, string>, widthEstimated?: boolean): void => {
    if (ring.length < 3) return
    if (area2(ring) < 0) ring.reverse()
    const region = rampartRegion(back(ring[0])), said = taggedMaterial(t)
    const stone = isStone(t) && /brick|earth/i.test(region.material) ? 'stone' : null
    const h = num(t['height']), high = h !== undefined && /ft|'/.test(t['height']) ? h * 0.3048 : h
    const r: Rampart = {
      part, school: region.school, material: said ?? stone ?? region.material, materialFrom: said || isStone(t) ? 'osm' : 'region', ways: [],
      ...(high ? { heightM: Math.min(60, high) } : {}), ...(widthEstimated ? { widthEstimated } : {}),
      ...((t['ruins'] && t['ruins'] !== 'no') || t['historic'] === 'ruins' || t['building'] === 'ruins' || t['wall:condition'] === 'ruined' ? { ruined: true } : {}),
    }
    const f: OsmFeature = {
      id, kind: 'barrier', ring: ring.map(back), name: t['name'], label: part === 'tower' ? 'Wall tower' : part === 'gate' ? 'City gate' : 'City wall',
      height: { heightM: high ?? 0, minHeightM: 0, estimated: high === undefined },
      style: { roofShape: 'flat', roofHeightM: 0, barrier: 'city_wall', barrierHeightM: high, rampart: r },
    }
    features.push(f)
    pieces.push({ f, r, ring, x0: Math.min(...ring.map((p) => p.x)), x1: Math.max(...ring.map((p) => p.x)), y0: Math.min(...ring.map((p) => p.y)), y1: Math.max(...ring.map((p) => p.y)) })
    if (el.id !== undefined) taken.add(`${el.type}:${el.id}`)
  }

  const corners = new Map<string, Set<number>>()
  const lines: Array<{ el: El; t: Record<string, string>; pts: LatLonPoint[] }> = []
  for (const el of all) {
    if (el.type !== 'way') continue
    const above = inherited.get(el.id!), own = el.tags ?? {}, part = rampartPart(own) ?? (above && !own['highway'] ? rampartPart(above) : null)
    if (!part) continue
    const pts = good(el.geometry), closed = pts.length > 3 && same(pts[0], pts[pts.length - 1])
    if (pts.length < 2) continue
    const t = { ...above, ...own }, ring = closed ? pts.slice(0, -1).map(m) : []
    const built = !!own['building'] && own['building'] !== 'no'
    let round = 0
    for (let i = 0; i < ring.length; i++) { const b = ring[(i + 1) % ring.length]; round += Math.hypot(b.x - ring[i].x, b.y - ring[i].y) }
    const wide = closed ? Math.abs(area2(ring)) / round : 0
    if (closed && (part !== 'curtain' || built || own['area'] === 'yes' || (wide > 0.3 && wide < WALL_AT_MOST_M))) {
      add(el, `w${el.id}`, ring, part, t)
      for (const p of pts) { const k = key(p), s = corners.get(k); if (s) s.add(el.id!); else corners.set(k, new Set([el.id!])) }
    } else if (part === 'curtain' && !own['building']) lines.push({ el, t, pts })
  }
  // The gatehouse nobody tagged: a building between two stretches that has a corner on each.
  const stretches = new Set(pieces.map((p) => p.f.id)), guessed = new Set<string>()
  for (const el of all) {
    const t = el.tags
    if (el.type !== 'way' || !t || taken.has(`way:${el.id}`) || !/^(yes|castle|tower|gatehouse|historic)$/.test(t['building'] ?? '') || t['addr:housenumber'] || t['amenity'] || t['shop']) continue
    const pts = good(el.geometry)
    if (pts.length < 5 || !same(pts[0], pts[pts.length - 1])) continue
    const touched = new Set<number>()
    for (const p of pts) for (const id of corners.get(key(p)) ?? []) if (stretches.has(`w${id}`)) touched.add(id)
    if (touched.size < 2) continue
    const ring = pts.slice(0, -1).map(m)
    let round = 0
    for (let i = 0; i < ring.length; i++) { const b = ring[(i + 1) % ring.length]; round += Math.hypot(b.x - ring[i].x, b.y - ring[i].y) }
    const thin = Math.abs(area2(ring)) / round < 2.6
    add(el, `w${el.id}`, ring, thin ? 'curtain' : 'gate', t)
    if (!thin) guessed.add(`w${el.id}`)
    for (const p of pts) { const k = key(p), s = corners.get(k); if (s) s.add(el.id!); else corners.set(k, new Set([el.id!])) }
  }
  const drawn: Array<{ el: El; t: Record<string, string>; line: P[]; half: number; school: RampartSchool }> = []
  // A line that only runs along the outline of a stretch says it twice.
  for (const { el, t, pts } of lines) {
    taken.add(`way:${el.id}`)
    if (pts.filter((p) => corners.has(key(p))).length > pts.length * 0.6) continue
    const line = pts.map(m), half = (num(t['width']) ?? LINE_WIDTH_M[rampartRegion(pts[0]).school]) / 2, clean = line.filter((p, i) => i === 0 || Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) > 0.1)
    if (clean.length < 2) continue
    const shut = same(pts[0], pts[pts.length - 1])
    // A closed circuit is cut open where it began: its two ends meet there.
    add(el, `w${el.id}`, widened(shut ? [...clean.slice(0, -1), clean[0]] : clean, half), 'curtain', t, t['width'] === undefined)
    const made = features[features.length - 1].style.rampart!, long = clean.reduce((sum, p, i) => sum + (i ? Math.hypot(p.x - clean[i - 1].x, p.y - clean[i - 1].y) : 0), 0)
    if (long < REMNANT_M || /roman|ancient/.test(t['historic:civilization'] ?? '')) made.plain = true
    if (!made.ruined && !made.plain) drawn.push({ el, t, line: clean, half, school: rampartRegion(pts[0]).school })
  }
  // A wall that is only a line has its towers where it turns: nobody mapped them, so they are
  // an estimate, and none stands against a mapped one, in a house or on a street.
  const turrets = new Set<string>()
  if (drawn.length) {
    const near = (p: P, d: number): boolean => pieces.some((w) => w.r.part !== 'curtain' && p.x > w.x0 - d && p.x < w.x1 + d && p.y > w.y0 - d && p.y < w.y1 + d)
    const spots = drawn.flatMap((l) => {
      const own = bendTowers(l.line, l.half, l.school), n = l.line.length, z = l.line[n - 1]
      // Where a circuit begins and ends it has a corner too.
      if (n > 3 && Math.hypot(z.x - l.line[0].x, z.y - l.line[0].y) < 0.2) for (const b of bendTowers([l.line[n - 2], l.line[0], l.line[1]], l.half, l.school)) if (own.every((o) => Math.hypot(o.at.x - b.at.x, o.at.y - b.at.y) > APART_M)) own.push(b)
      return own.map((b) => ({ ...b, l }))
    }).filter((b) => !near(b.at, 9))
    const housed = new Set<object>()
    if (spots.length) for (const el of all) if (el.type === 'way' && el.tags?.['building'] && !taken.has(`way:${el.id}`)) {
      const r = good(el.geometry).map(m)
      if (r.length > 3) for (const b of spots) if (r.some((p) => Math.hypot(p.x - b.at.x, p.y - b.at.y) < b.radiusM) || inside(b.at, r) || b.ring.some((p) => inside(p, r))) housed.add(b)
    }
    spots.forEach((b, i) => {
      if (housed.has(b)) return
      const id = `w${b.l.el.id}:t${i}`
      turrets.add(id)
      const { name: _name, height: _height, ...t } = b.l.t
      add(b.l.el, id, b.ring, 'tower', t, true)
    })
  }
  // A gate or a tower with no wall at it is a building in a street, with the roof and the windows it has.
  const by = (p: (typeof pieces)[number], walls: typeof pieces, d: number): boolean => walls.some((w) => w.x0 < p.x1 + d && w.x1 > p.x0 - d && w.y0 < p.y1 + d && w.y1 > p.y0 - d && p.ring.some((q) => apart(q, w.ring) < d))
  const walls = pieces.filter((p) => p.r.part === 'curtain'), towers = pieces.filter((p) => p.r.part === 'tower' && by(p, walls, WITH_TOWN_M))
  const alone = new Set(pieces.filter((p) => p.r.part !== 'curtain' && !towers.includes(p) && !by(p, [...walls, ...towers], WITH_WALL_M)))
  if (alone.size) {
    for (const p of alone) taken.delete(`way:${p.f.id.slice(1)}`)
    const left = pieces.filter((p) => !alone.has(p))
    pieces.length = 0; pieces.push(...left)
    features.length = 0; features.push(...left.map((p) => p.f))
  }
  // Rings of a multipolygon that are ways of their own were read above. A band as wide as a
  // street between two rings is the ground between two circuits, not masonry.
  for (const el of all) {
    if (el.type !== 'relation' || !el.tags) continue
    const part = rampartPart(el.tags)
    if (!part) continue
    taken.add(`relation:${el.id}`)
    if (pieces.length > 0) continue
    const outer = good(el.members?.find((q) => q.role !== 'inner')?.geometry)
    if (outer.length > 3 && same(outer[0], outer[outer.length - 1])) add(el, `r${el.id}`, outer.slice(0, -1).map(m), part, el.tags)
  }
  // ── Where the streets go through ──
  const gates: P[] = [], tops = new Set<string>(), links: El[] = []
  for (const el of all) if (el.type === 'node' && el.tags && (el.tags['historic'] === 'city_gate' || el.tags['barrier'] === 'sally_port') && Number.isFinite(el.lat)) gates.push(m({ lat: el.lat!, lon: el.lon! }))
  const gated = (p: P): boolean => gates.some((g) => Math.hypot(g.x - p.x, g.y - p.y) < 6)
  for (const el of all) {
    const t = el.tags
    if (el.type !== 'way' || !t?.['highway'] || t['area'] === 'yes' || /^(construction|proposed|elevator)$/.test(t['highway'])) continue
    if (t['tunnel'] === 'yes' || t['indoor'] === 'yes') continue
    const layer = Number(t['layer'] ?? 0)
    const line = good(el.geometry).map(m)
    if (line.length < 2) continue
    // The walk along the top of the wall, and what bridges it.
    if (layer > 0 && (WALKED.test(t['highway']) || t['bridge']) && !t['tunnel'] && t['covered'] !== 'yes') {
      // The top of the masonry is that walk: a second one, on a bridge of its own, ran through the wall at half its height.
      if (WALKED.test(t['highway'])) { if (onTop(line, pieces)) { taken.add(`way:${el.id}`); for (const p of good(el.geometry)) tops.add(key(p)) } else if (!t['bridge']) links.push(el) }
      continue
    }
    const lx0 = Math.min(...line.map((p) => p.x)), lx1 = Math.max(...line.map((p) => p.x)), ly0 = Math.min(...line.map((p) => p.y)), ly1 = Math.max(...line.map((p) => p.y))
    const through = t['tunnel'] === 'building_passage' || t['covered'] === 'yes'
    for (const w of pieces) {
      if (w.x0 > lx1 || w.x1 < lx0 || w.y0 > ly1 || w.y1 < ly0) continue
      // The stretches of it that are in the masonry.
      const runs: Array<{ a: P; b: P; m: number }> = []
      let from: P | null = null, gone = 0
      for (let i = 1; i < line.length; i++) {
        const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, l = Math.hypot(dx, dy)
        if (l < 1e-6) continue
        const cuts: number[] = [0, 1]
        for (let j = 0; j < w.ring.length; j++) {
          const p = w.ring[j], q = w.ring[(j + 1) % w.ring.length], ex = q.x - p.x, ey = q.y - p.y, den = dx * ey - dy * ex
          if (Math.abs(den) < 1e-9) continue
          const s = ((p.x - a.x) * ey - (p.y - a.y) * ex) / den, u = ((p.x - a.x) * dy - (p.y - a.y) * dx) / den
          if (s > 0 && s < 1 && u >= -1e-6 && u <= 1 + 1e-6) cuts.push(s)
        }
        cuts.sort((x, y) => x - y)
        // Asked of the middle of each piece: gates share their corners with the outline, and counting crossings there goes wrong.
        for (let c = 1; c < cuts.length; c++) {
          const s0 = cuts[c - 1], s1 = cuts[c], m = (s0 + s1) / 2
          if ((s1 - s0) * l < 0.02) continue
          const p0 = { x: a.x + dx * s0, y: a.y + dy * s0 }
          if (inside({ x: a.x + dx * m, y: a.y + dy * m }, w.ring)) { if (!from) { from = p0; gone = 0 } gone += (s1 - s0) * l } else if (from) { runs.push({ a: from, b: p0, m: gone }); from = null }
        }
      }
      if (from) runs.push({ a: from, b: line[line.length - 1], m: gone })
      for (const run of runs) {
        const straight = Math.hypot(run.b.x - run.a.x, run.b.y - run.a.y)
        // Along the wall and not through it; or a corner of it brushed by a line drawn carelessly.
        if (straight < 0.5 || straight < run.m * 0.6 || straight > 32) continue
        const mid = { x: (run.a.x + run.b.x) / 2, y: (run.a.y + run.b.y) / 2 }, walked = WALKED.test(t['highway'])
        const arched = through || w.r.part !== 'curtain' || gated(mid) || walked, widthM = wayWidth(t)
        const d = unit(run.a, run.b)
        // The same gate, mapped as two ways one after the other or side by side.
        const twin = w.r.ways.find((v) => { const c = m(v.a), e = m(v.b), q = { x: (c.x + e.x) / 2, y: (c.y + e.y) / 2 }; const off = Math.abs((q.x - mid.x) * -d.y + (q.y - mid.y) * d.x), along = Math.abs((q.x - mid.x) * d.x + (q.y - mid.y) * d.y); return off < (v.widthM + widthM) / 2 && along < (Math.hypot(c.x - e.x, c.y - e.y) + straight) / 2 + 1 })
        const heightM = num(t['maxheight']) ?? (widthM > 3 ? Math.max(3.8, widthM * 0.95) : widthM > 2.2 ? 3 : 2.4)
        if (twin) {
          // One opening for both: the wider, from the first entry to the last exit.
          const pts = [m(twin.a), m(twin.b), run.a, run.b].map((p) => ({ p, k: p.x * d.x + p.y * d.y })).sort((x, y) => x.k - y.k)
          if (widthM > twin.widthM) { twin.widthM = widthM; twin.heightM = heightM; twin.open = twin.open && !arched }
          const lo = pts[0].k, hi = pts[pts.length - 1].k, k = mid.x * d.x + mid.y * d.y
          twin.a = back({ x: mid.x + d.x * (lo - k), y: mid.y + d.y * (lo - k) }); twin.b = back({ x: mid.x + d.x * (hi - k), y: mid.y + d.y * (hi - k) })
          continue
        }
        w.r.ways.push({ a: back(run.a), b: back(run.b), widthM, open: !arched, heightM: Math.min(7, heightM) })
      }
    }
  }
  // The stairs and the bits round a tower that join that walk hang from it, and not from piers of their own.
  for (let more = true; more;) {
    more = false
    for (const el of links) {
      const pts = good(el.geometry)
      if (taken.has(`way:${el.id}`) || !pts.some((p) => tops.has(key(p))) || !pts.every((p) => pieces.some((w) => apart(m(p), w.ring) < WITH_WALL_M))) continue
      taken.add(`way:${el.id}`); for (const p of pts) tops.add(key(p)); more = true
    }
  }
  for (const g of gates) {
    // A gate mapped in the gap between two stretches: its doors hang between their two ends.
    const near = pieces.filter((w) => w.r.part === 'curtain' && !inside(g, w.ring)).map((w) => ({ w, best: apart(g, w.ring) }))
      .filter((v) => v.best < 5).sort((a, b) => a.best - b.best)
    if (near.length >= 2 && near[0].w.r.school === 'lanna') { near[0].w.r.leaves = true; near[1].w.r.leaves = true }
  }
  // Between two stretches and nothing goes through it: a house against the wall, or a range of the castle.
  const kept = features.filter((f) => guessed.has(f.id) ? f.style.rampart!.ways.length > 0 : !turrets.has(f.id) || f.style.rampart!.ways.length === 0)
  for (const f of features) if (guessed.has(f.id) && !kept.includes(f)) taken.delete(`way:${f.id.slice(1)}`)
  const moatBridges = new Set<number>()
  for (const el of all) {
    const t = el.tags
    if (el.type !== 'way' || !t?.['highway'] || !t['bridge'] || t['bridge'] === 'no' || Number(t['layer'] ?? 1) > 1 || taken.has(`way:${el.id}`)) continue
    const line = good(el.geometry).map(m), n = line.length
    let long = 0
    for (let i = 1; i < n; i++) long += Math.hypot(line[i].x - line[i - 1].x, line[i].y - line[i - 1].y)
    if (n < 2 || long > MOAT_BRIDGE_M || !kept.length) continue
    if (pieces.some((w) => [line[0], line[n - 1]].some((e) => apart(e, w.ring) < WITH_WALL_M))) moatBridges.add(el.id!)
  }
  return { features: kept, taken, moatBridges }
}

/** What of it the one query asks for: the towers and curtains that are buildings come with the buildings. */
export const rampartQueryParts = (b: string): string =>
  `way["barrier"="city_wall"](${b});way["historic"~"^(citywalls|city_gate)$"](${b});relation["historic"="citywalls"](${b});relation["barrier"="city_wall"](${b});node["historic"="city_gate"](${b});node["barrier"="sally_port"](${b});`
