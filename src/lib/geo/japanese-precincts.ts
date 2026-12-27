// ─── japanese-precincts ───────────────────────────────────────────────────────
// WHICH BUILDINGS OF A DISTRICT BELONG TO A SHRINE OR A TEMPLE, what each one is
// and where it looks; and the gateways, lanterns and little shrines that are
// mapped as points and lines. japanese-halls draws them.
//
// Only in Japan: the forms are that country's. What decides, in this order: the
// tags (`building=pagoda`, `man_made=ceremonial_gate`, `religion`, a mapped
// roof), then the place (inside the grounds of a temple; crossed by its path: a
// gate; over a water tap: the basin), then the size. No names, no coordinates.
//
// Its paint and its roof are one choice for the whole precinct: tagged or, from
// the grounds' id, one of the typical ones. That is an ESTIMATE and says so
// (`sacred.estimated`).
//
// PURE: features and raw elements in, styles and features out.

import { drivesOnLeft } from './driving-side'
import { hashId } from './feature-variation'
import { courts, type CourtStyles } from './japanese-court'
import { pagodaHeightM, sacredBox, type SacredForm, type SacredStyle } from './japanese-halls'
import { toriiHeightM } from './japanese-kit'
import type { LatLonPoint, OsmFeature } from './osm-features'

type Tags = Record<string, string>
interface Raw { type: string; id: number; tags?: Tags; lat?: number; lon?: number; geometry?: ReadonlyArray<LatLonPoint | null>; members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LatLonPoint | null> }> }
interface P { x: number; y: number }

/** Coarse, as driving-side is: Korea and Russia are cut out of the box there. */
export const inJapan = (lat: number, lon: number): boolean => lat > 24 && lat < 45.7 && lon > 122.9 && lon < 146 && drivesOnLeft(lat, lon)

const FAITH = /^(shinto|buddhist)$/
const SACRED = /^(shrine|temple|pagoda)$/
/** Kinds a mapper gives a building of the grounds that is one of its halls all the same. */
const LOOSE = /^(yes|roof|gatehouse|gate|hall|religious|civic|public)$/
export const isTorii = (t: Tags): boolean => t['man_made'] === 'torii' || (t['man_made'] === 'ceremonial_gate' && (t['ceremonial_gate'] ?? 'torii') === 'torii')
const isStoneLamp = (t: Tags): boolean => t['historic'] === 'toro' || (t['man_made'] === 'lamp' && t['material'] === 'stone')
/** A great seated figure in the open, at least two storeys high: the map says its height. */
const isFigure = (t: Tags): boolean => (t['artwork_type'] === 'statue' || t['memorial'] === 'statue' || t['man_made'] === 'statue' || t['building'] === 'statue') && (num(t['height']) ?? 0) >= 5 && /観音|大仏|如来|菩薩|buddha|daibutsu|kann?on|kwan|bodhisatt/i.test(`${t['name'] ?? ''} ${t['name:en'] ?? ''} ${t['subject'] ?? ''}`)
const isWayside = (t: Tags): boolean => t['historic'] === 'wayside_shrine' && FAITH.test(t['religion'] ?? '')
const isGrounds = (t: Tags): boolean => !t['building'] && FAITH.test(t['religion'] ?? '') && (t['amenity'] === 'place_of_worship' || t['landuse'] === 'religious')

const MAX_LANTERNS = 90
const num = (v: string | undefined): number | undefined => { const n = Number.parseFloat(v ?? ''); return Number.isFinite(n) ? n : undefined }

function inRing(p: P, r: ReadonlyArray<P>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[i], b = r[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
const areaOf = (r: ReadonlyArray<P>): number => { let s = 0; for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length]; s += a.x * b.y - b.x * a.y } return Math.abs(s / 2) }
const mid = (r: ReadonlyArray<P>): P => ({ x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length })
const dist = (a: P, b: P): number => Math.hypot(a.x - b.x, a.y - b.y)
const bearing = (d: P): number => ((Math.atan2(d.x, d.y) * 180) / Math.PI + 360) % 360
const toward = (deg: number): P => ({ x: Math.sin((deg * Math.PI) / 180), y: Math.cos((deg * Math.PI) / 180) })

interface Entry { at: P; w: number; home?: Grounds; faith?: 'shinto' }
interface Path { pts: P[]; people: boolean; box: Box }
/** West, south, east, north. */
type Box = readonly [number, number, number, number]
function boxOf(pts: ReadonlyArray<P>): Box {
  let [a, b, c, d] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const p of pts) { if (p.x < a) a = p.x; if (p.y < b) b = p.y; if (p.x > c) c = p.x; if (p.y > d) d = p.y }
  return [a, b, c, d]
}
const off = (p: P, b: Box): number => Math.hypot(Math.max(0, b[0] - p.x, p.x - b[2]), Math.max(0, b[1] - p.y, p.y - b[3]))
interface Grounds { id: string; ring: P[]; faith: 'shinto' | 'buddhist' }
interface Item { f: OsmFeature; t: Tags; ring: P[]; c: P; m2: number; w: number; d: number; fill: number; grounds?: Grounds; faith: 'shinto' | 'buddhist'; form?: SacredForm; way?: P }

/**
 * Mark the buildings (`style.sacred`) and return what has no building of its
 * own: what is mapped, and what is only typical of such a place. Nothing happens outside Japan or where no faith is mapped.
 */
export function markSacred(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>, styles?: CourtStyles): { mapped: OsmFeature[]; typical: OsmFeature[] } {
  const first = features.find((f) => f.ring?.length || f.point), at0 = first?.ring?.[0] ?? first?.point
  if (!at0 || !inJapan(at0.lat, at0.lon)) return { mapped: [], typical: [] }
  const kx = 111_320 * Math.cos((at0.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LatLonPoint): P => ({ x: (p.lon - at0.lon) * kx, y: (p.lat - at0.lat) * ky })
  const back = (p: P): LatLonPoint => ({ lat: at0.lat + p.y / ky, lon: at0.lon + p.x / kx })

  const tags = new Map<string, Tags>(), seen = new Set<string>(), grounds: Grounds[] = [], gates: Array<{ id: string; t: Tags; a?: P; b?: P; at: P }> = [], lamps: Array<{ id: string; at: P }> = [], figures: Figure[] = [], wayside: Array<{ id: string; t: Tags; at: P; ring?: P[] }> = [], taps: P[] = [], shrines: Array<{ at: P; faith: 'shinto' | 'buddhist' }> = []
  for (const raw of elements) {
    const el = raw as Raw, t = el?.tags
    if (!t || !el.type) continue
    const id = `${el.type === 'relation' ? 'r' : el.type === 'node' ? 'n' : 'w'}${el.id}`
    if (seen.has(id)) continue
    seen.add(id)
    if (el.type !== 'node') tags.set(id, t)
    const pts = (el.type === 'node' ? (Number.isFinite(el.lat) ? [{ lat: el.lat!, lon: el.lon! }] : []) : (el.geometry ?? el.members?.find((q) => q.role === 'outer')?.geometry ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat))).map(m)
    if (!pts.length) continue
    const at = mid(pts), faith = t['religion'] === 'shinto' ? 'shinto' : 'buddhist'
    if (isTorii(t) && pts.length > 4 && dist(pts[0], pts[pts.length - 1]) < 0.05) {
      // Drawn as an outline, from above: the lintel's, which reaches past the posts.
      const box = sacredBox(pts.slice(0, -1), { x: 0, y: -1 }), l = (Math.max(box.w, box.d) * 0.66) / 2, u = box.w >= box.d ? { x: -box.front.y, y: box.front.x } : box.front
      gates.push({ id, t, at: box.c, a: { x: box.c.x - u.x * l, y: box.c.y - u.y * l }, b: { x: box.c.x + u.x * l, y: box.c.y + u.y * l } })
    } else if (isTorii(t)) gates.push({ id, t, at, ...(pts.length > 1 ? { a: pts[0], b: pts.reduce((p, q) => (dist(q, pts[0]) > dist(p, pts[0]) ? q : p)) } : {}) })
    else if (isStoneLamp(t)) lamps.push({ id, at })
    else if (isFigure(t)) figures.push({ id, t, at: pts.length > 3 ? sacredBox(pts.slice(0, -1), { x: 0, y: -1 }).c : at, ring: pts.length > 3 ? pts.slice(0, -1) : [] })
    else if (isWayside(t) && !t['building']) wayside.push({ id, t, at, ...(pts.length > 3 ? { ring: pts.slice(0, -1) } : {}) })
    else if (t['man_made'] === 'water_tap' || t['amenity'] === 'drinking_water') taps.push(at)
    else if (isGrounds(t)) { if (pts.length > 3) grounds.push({ id, ring: pts, faith }); else shrines.push({ at, faith }) }
  }
  grounds.sort((p, q) => areaOf(p.ring) - areaOf(q.ring))
  // The same gateway as a point and as a line.
  for (let i = gates.length - 1; i >= 0; i--) if (!gates[i].a && gates.some((g) => g.a && dist(g.at, gates[i].at) < 5)) gates.splice(i, 1)

  // Its buildings.
  const items: Item[] = []
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.isBuildingPart || f.style.raisedStation) continue
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) ?? {}, b = t['building'] ?? '', religion = t['religion']
    if ((religion && !FAITH.test(religion)) || isTorii(t)) continue
    const ring = f.ring.map(m), c = mid(ring), here = grounds.find((g) => inRing(c, g.ring)), levels = num(t['building:levels']) ?? 1
    const named = SACRED.test(b) || (!!religion && LOOSE.test(b)) || isWayside(t)
    if (!named && !(LOOSE.test(b) && here)) continue
    // Offices of a sect, flats over a hall, a museum: they look like what they are.
    if (levels > (b === 'pagoda' ? 9 : 2) || (t['shop'] && !SACRED.test(b)) || t['tourism'] === 'museum' || (t['amenity'] && !/^(place_of_worship|toilets|shelter)$/.test(t['amenity'])) || (t['amenity'] === 'toilets') || (t['roof:shape'] === 'flat' && b !== 'pagoda')) {
      if (SACRED.test(b) && levels > 2) f.style.use = 'civic'
      continue
    }
    const m2 = areaOf(ring), box = sacredBox(ring, { x: 0, y: -1 })
    if (m2 > (SACRED.test(b) ? 25_000 : 7000)) continue
    items.push({ f, t, ring, c, m2, w: box.w, d: box.d, fill: box.fill, grounds: here, faith: religion === 'shinto' || religion === 'buddhist' ? (here?.faith ?? religion) as 'shinto' | 'buddhist' : here?.faith ?? shrines.filter((s) => dist(s.at, c) < 60).sort((p, q) => dist(p.at, c) - dist(q.at, c))[0]?.faith ?? (b === 'shrine' ? 'shinto' : 'buddhist') })
  }
  if (!items.length && !gates.length && !wayside.length && !figures.length) return { mapped: [], typical: [] }

  // Ways people come by, near anything of ours.
  const near = [...items.map((i) => i.c), ...gates.map((g) => g.at), ...wayside.map((w) => w.at)]
  const paths: Path[] = []
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring || f.ring.length < 2) continue
    const pts = f.ring.map(m)
    const box = boxOf(pts)
    if (!near.some((c) => off(c, box) < 60)) continue
    paths.push({ pts, box, people: f.style.roadClass === 'pedestrian' || !!(f.style as { sidewalkWay?: boolean }).sidewalkWay })
  }

  for (const it of items) {
    const { t, ring, c, f: f0 } = it, b = t['building'], roofed = it.f.style.openCanopy, long = Math.max(it.w, it.d), wide = Math.min(it.w, it.d)
    it.way = b === 'pagoda' || it.m2 > 950 ? undefined : through(ring, c, wide, paths.filter((p) => off(c, p.box) < 1))
    const gate = /^(gatehouse|gate)$/.test(b ?? '') || (!!it.way && it.m2 < 950 && it.m2 > 9 && long < 48)
    it.form = b === 'pagoda' ? 'pagoda' : isWayside(t) || it.m2 < 7 ? 'hokora'
      : gate ? (it.m2 > 165 && !/gabled/.test(t['roof:shape'] ?? '') ? 'towergate' : 'gate')
        : roofed ? (t['man_made'] === 'tower' ? 'belfry' : it.m2 < 110 && taps.some((p) => dist(p, c) < 9) ? 'basin' : it.m2 < 45 ? 'basin' : 'pavilion')
          // No one roof goes over an outline in several wings, or round a court.
          : f0.holes?.length || (it.fill < 0.70 && it.m2 > 45) ? 'wings'
          : long > wide * 4.2 && wide < 9 ? 'corridor'
            : it.faith === 'shinto' && it.m2 < 70 ? 'shrine' : 'hall'
  }
  // One paint and one roof for a precinct: what a mapper said of any of its buildings, or its id.
  const looks = new Map<string, Pick<SacredStyle, 'paint' | 'cover'>>()
  const lookOf = (g: Grounds | undefined, id: string, faith: 'shinto' | 'buddhist'): Pick<SacredStyle, 'paint' | 'cover'> => {
    const key = g?.id ?? id, hit = looks.get(key)
    if (hit) return hit
    const kin = items.filter((i) => (g ? i.grounds === g : i.f.id === id)).sort((p, q) => q.m2 - p.m2), h = hashId(`${key}#look`) % 100
    const says = (k: string, re: RegExp): boolean => kin.some((i) => re.test((i.t[k] ?? '').toLowerCase()))
    // Put up again in concrete after the war, they are painted; old wood is bare.
    const rebuilt = kin.some((i) => (num(i.t['start_date']) ?? 0) >= 1946) || says('material', /concrete|steel/) || says('building:material', /concrete|steel/)
    const paint = says('building:colour', /red|vermil|orange|#[c-f]/) || rebuilt ? 'vermilion' : says('material', /wood/) || says('building:material', /wood/) ? 'timber' : h < (faith === 'shinto' ? 30 : 14) ? 'vermilion' : 'timber'
    const cover = says('roof:material', /copper/) || says('roof:colour', /green|aqua|teal/) ? 'copper' : says('roof:material', /tile/) ? 'tile' : says('roof:material', /thatch|bark|wood/) ? 'bark' : faith === 'shinto' ? (h % 10 < 7 ? 'copper' : h % 10 < 9 ? 'tile' : 'bark') : h % 10 < 9 ? 'tile' : 'copper'
    looks.set(key, { paint, cover })
    return looks.get(key)!
  }

  const homeAt = (p: P): Grounds | undefined => grounds.find((g) => inRing(p, g.ring))
  const entries: Entry[] = [...gates.map((g) => ({ at: g.at, w: 3, home: homeAt(g.at), faith: 'shinto' as const })), ...items.filter((i) => i.form === 'gate' || i.form === 'towergate').map((i) => ({ at: i.c, w: Math.min(4.5, 0.6 + Math.sqrt(i.m2) / 5), home: i.grounds }))]
  for (const it of items) {
    const { f, t } = it, look = lookOf(it.grounds, f.id, it.faith), form = it.form!
    const known = f.height.estimated ? null : f.height.heightM
    const s: SacredStyle = {
      form, faith: it.faith, ...look, seed: hashId(`${f.id}#sacred`) % 9973, estimated: true,
      frontDeg: it.way && (form === 'gate' || form === 'towergate') ? bearing(gateFront(it, items)) : frontOf(it, items, entries, paths, grounds),
      ...(/gabled/.test(t['roof:shape'] ?? '') ? { gabled: true } : {}),
      ...(form === 'pagoda' ? { storeys: Math.max(2, Math.min(9, num(t['building:levels']) ?? (known && known < 26 ? 3 : 5))) } : {}),
    }
    f.style.sacred = s
    f.style.use = it.faith === 'shinto' ? 'shrine' : 'temple'
    // Nobody measured it: its size says more than the houses round it (a hall's own rule is in japanese-halls).
    if (known === null) f.height = { ...f.height, heightM: typicalHeightM(s, it.w, it.d), minHeightM: 0, basis: 'levels', estimated: true, source: 'rule' }
  }
  const put = standing({ gates, lamps, wayside, figures, shrines, items, paths, back, lookOf, grounds })
  // A gateway mapped as a building is that building, in its true form.
  const homes = new Map(features.filter((f) => f.kind === 'building').map((f) => [f.id, f]))
  const mapped = put.filter((f) => { const own = homes.get(f.id); if (own) Object.assign(own, { ring: f.ring, holes: undefined, height: f.height, style: f.style, label: f.label }); return !own && !f.id.endsWith('#est') })
  return { mapped, typical: [...put.filter((f) => f.id.endsWith('#est')), ...(styles ? courts({ grounds, features, paths, toM: m, back }, styles) : [])] }
}

/** Height over the ground of the ridge, near what japanese-halls builds. */
export function typicalHeightM(s: Pick<SacredStyle, 'form' | 'storeys'>, w: number, d: number): number {
  const small = Math.min(w, d)
  switch (s.form) {
    case 'pagoda': return pagodaHeightM(small, s.storeys ?? 3)
    case 'hokora': return 1.4 + Math.min(3, small) * 0.7
    case 'gate': return 3 + w * 0.12 + small * 0.37
    case 'towergate': return 5.6 + Math.min(w, 40) * 0.3 + small * 0.37
    case 'corridor': return 4.8
    case 'wings': return 7
    case 'belfry': return 2 + small * 0.75
    case 'basin': case 'pavilion': return 2.2 + small * 0.45
    default: return 2.4 + small * 0.6
  }
}

/** The direction of a path that goes in at one side and out at the other, through the middle. */
function through(ring: P[], c: P, wide: number, paths: Path[]): P | undefined {
  for (const { pts } of paths) {
    let cuts = 0, inA: P | undefined, inB: P | undefined
    for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i], hits: Array<[number, P]> = []
      for (let k = 0; k < ring.length; k++) {
        const a = ring[k], b = ring[(k + 1) % ring.length], rx = q.x - p.x, ry = q.y - p.y, sx = b.x - a.x, sy = b.y - a.y, den = rx * sy - ry * sx
        if (Math.abs(den) < 1e-9) continue
        const u = ((a.x - p.x) * sy - (a.y - p.y) * sx) / den, v = ((a.x - p.x) * ry - (a.y - p.y) * rx) / den
        if (u >= 0 && u <= 1 && v >= 0 && v < 1) hits.push([u, { x: p.x + rx * u, y: p.y + ry * u }])
      }
      for (const [, h] of hits.sort((a, b) => a[0] - b[0])) { if (cuts++ % 2 === 0) inA = h; else inB = h }
    }
    if (!inA || !inB || cuts < 2) continue
    const l = dist(inA, inB), off = Math.abs((c.x - inA.x) * (inB.y - inA.y) - (c.y - inA.y) * (inB.x - inA.x)) / Math.max(l, 1e-3)
    if (l > wide * 0.6 && l < wide * 1.6 && off < Math.max(2.5, Math.sqrt(areaOf(ring)) * 0.3)) return { x: (inB.x - inA.x) / l, y: (inB.y - inA.y) / l }
  }
  return undefined
}

/** A gate looks away from the hall it leads to. */
function gateFront(it: Item, items: Item[]): P {
  const v = it.way!
  let far = 0
  for (const o of items) if (o !== it && o.form !== 'gate' && o.form !== 'towergate' && o.grounds === it.grounds && dist(o.c, it.c) < 260) far += (Math.sign((o.c.x - it.c.x) * v.x + (o.c.y - it.c.y) * v.y) * o.m2) / (30 + dist(o.c, it.c))
  return far > 0 || (far === 0 && v.y > 0) ? { x: -v.x, y: -v.y } : v
}

/** Which of its four sides a hall opens on: where the gates, the torii and the paths are; south when nothing says. */
function frontOf(it: Item, items: Item[], entries: ReadonlyArray<Entry>, paths: Path[], grounds: Grounds[]): number {
  const box = sacredBox(it.ring, { x: 0, y: -1 }), sides = [0, 90, 180, 270].map((a) => { const f = toward((bearing(box.front) + a) % 360), across = a % 180 === 0 ? box.w : box.d; return { f, across, half: (a % 180 === 0 ? box.d : box.w) / 2, score: across >= Math.max(box.w, box.d) * 0.87 ? 0.7 : 0 } })
  const home = it.grounds ?? grounds.find((g) => inRing(it.c, g.ring)), by = paths.filter((p) => off(box.c, p.box) < 32 + Math.max(box.w, box.d) / 2)
  for (const s of sides) {
    // South first, then east: how nearly all of them were laid out.
    s.score += 1.0 * Math.max(0, -s.f.y) + 0.45 * Math.max(0, s.f.x)
    let gate = 0
    const door = { x: box.c.x + s.f.x * s.half, y: box.c.y + s.f.y * s.half }
    for (const e of entries) {
      const v = { x: e.at.x - it.c.x, y: e.at.y - it.c.y }, l = Math.hypot(v.x, v.y)
      // The gateway of the shrine next door is no way in here.
      if (l < 3 || l > 230 || (home && l > 70 && !inRing(e.at, home.ring)) || (home && e.home && e.home !== home) || (e.faith && it.faith !== e.faith)) continue
      gate = Math.max(gate, (e.w * Math.max(0, (v.x * s.f.x + v.y * s.f.y) / l) ** 8) / (1 + l / 70))
    }
    s.score += gate
    // Metres of path in the strip before the side.
    let run = 0
    for (const { pts, people } of by) for (let i = 1; i < pts.length; i++) {
      const p = pts[i - 1], q = pts[i]
      if (off(door, [Math.min(p.x, q.x), Math.min(p.y, q.y), Math.max(p.x, q.x), Math.max(p.y, q.y)]) > 32 + s.across * 0.22) continue
      const l = dist(p, q), n = Math.max(1, Math.ceil(l / 3))
      for (let k = 0; k < n; k++) {
        const o = { x: p.x + ((q.x - p.x) * (k + 0.5)) / n - door.x, y: p.y + ((q.y - p.y) * (k + 0.5)) / n - door.y }, out = o.x * s.f.x + o.y * s.f.y, aside = Math.abs(o.x * -s.f.y + o.y * s.f.x)
        if (out > 0 && out < 30 && aside < Math.max(2, s.across * 0.22)) run += (l / n) * (people ? 1 : 0.5) * (Math.abs((q.x - p.x) * s.f.x + (q.y - p.y) * s.f.y) / Math.max(l, 0.1))
      }
    }
    s.score += Math.min(1.6, run / 14)
    if (items.some((o) => o !== it && o.m2 > it.m2 * 0.4 && inRing({ x: door.x + s.f.x * 4, y: door.y + s.f.y * 4 }, o.ring))) s.score -= 1.4
  }
  return bearing(sides.reduce((p, q) => (q.score > p.score + 1e-6 ? q : p)).f)
}

interface Figure { id: string; t: Tags; at: P; ring: P[] }
interface Rest { figures: Figure[]; gates: Array<{ id: string; t: Tags; a?: P; b?: P; at: P }>; lamps: Array<{ id: string; at: P }>; wayside: Array<{ id: string; t: Tags; at: P; ring?: P[] }>; shrines: Array<{ at: P; faith: 'shinto' | 'buddhist' }>; items: Item[]; paths: Path[]; back(p: P): LatLonPoint; lookOf(g: Grounds | undefined, id: string, faith: 'shinto' | 'buddhist'): Pick<SacredStyle, 'paint' | 'cover'>; grounds: Grounds[] }

/** The way nearest to a point: its direction there, and how far. */
function pathAt(at: P, paths: Path[]): { dir: P; off: number } | null {
  let best: { dir: P; off: number } | null = null
  for (const { pts, people, box } of paths) if (off(at, box) < 16) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l = dist(a, b)
    if (l < 0.3) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, k = Math.max(0, Math.min(l, (at.x - a.x) * u.x + (at.y - a.y) * u.y)), off = Math.hypot(a.x + u.x * k - at.x, a.y + u.y * k - at.y) + (people ? 0 : 1.5)
    if (!best || off < best.off) best = { dir: u, off }
  }
  return best
}

/** Torii, lanterns and wayside shrines, as buildings of a hand's thickness: one mesh, one pick, hidden by a model like the rest. */
function standing(r: Rest): OsmFeature[] {
  const out: OsmFeature[] = []
  const put = (id: string, at: P, front: P, w: number, d: number, heightM: number, s: Omit<SacredStyle, 'frontDeg' | 'seed' | 'estimated'>, label: string, name?: string, derived = false): void => {
    const u = { x: -front.y, y: front.x }, c = ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([i, j]) => r.back({ x: at.x + (u.x * w * i + front.x * d * j) / 2, y: at.y + (u.y * w * i + front.y * d * j) / 2 }))
    out.push({
      id: derived ? `${id}#est` : id, kind: 'building', ring: c, height: { heightM, minHeightM: 0, estimated: true, basis: 'levels', source: 'rule' }, name, label,
      style: { roofShape: 'flat', roofHeightM: 0, openCanopy: true, use: s.faith === 'shinto' ? 'shrine' : 'temple', sacred: { ...s, frontDeg: bearing(front), seed: hashId(`${id}#sacred`) % 9973, estimated: true } },
    })
  }
  const halls = r.items.filter((i) => i.form === 'hall' || i.form === 'shrine')
  const homeOf = (p: P): Grounds | undefined => r.grounds.find((g) => inRing(p, g.ring))
  const clear = (p: P, d: number): boolean => !r.items.some((i) => dist(i.c, p) < d + Math.hypot(i.w, i.d) / 2 && (inRing(p, i.ring) || i.ring.some((a, k) => segDist(p, a, i.ring[(k + 1) % i.ring.length]) < d)))
  const lit: P[] = r.lamps.map((l) => l.at)

  for (const g of r.gates) {
    const hall = halls.filter((i) => dist(i.c, g.at) < 220).sort((p, q) => dist(p.c, g.at) - dist(q.c, g.at))[0], way = pathAt(g.at, r.paths)
    let axis = g.a && g.b && dist(g.a, g.b) > 0.8 ? { x: (g.b.x - g.a.x) / dist(g.a, g.b), y: (g.b.y - g.a.y) / dist(g.a, g.b) } : undefined
    const span = axis ? Math.min(24, dist(g.a!, g.b!)) : num(g.t['width']) ?? (hall ? Math.max(2.2, Math.min(4.6, Math.sqrt(hall.m2) * 0.32)) : 2.6)
    const v = way && way.off < 5 ? way.dir : hall ? { x: (hall.c.x - g.at.x) / dist(hall.c, g.at), y: (hall.c.y - g.at.y) / dist(hall.c, g.at) } : { x: 0, y: 1 }
    axis ??= { x: -v.y, y: v.x }
    let front = { x: axis.y, y: -axis.x }
    if (hall ? (hall.c.x - g.at.x) * front.x + (hall.c.y - g.at.y) * front.y > 0 : front.y > 0) front = { x: -front.x, y: -front.y }
    const at = g.a && g.b ? { x: (g.a.x + g.b.x) / 2, y: (g.a.y + g.b.y) / 2 } : g.at, home = homeOf(at), look = r.lookOf(home, hall?.f.id ?? g.id, 'shinto'), h = hashId(`${home?.id ?? g.id}#torii`) % 10
    const stuff = `${g.t['material'] ?? ''} ${g.t['colour'] ?? ''}`.toLowerCase()
    const paint = /wood/.test(stuff) && !/red|vermil/.test(stuff) ? 'timber' : /stone|concrete|granite/.test(stuff) ? 'stone' : /bronze|copper|metal|steel/.test(stuff) ? 'bronze' : /red|vermil|orange/.test(stuff) ? 'vermilion' : look.paint === 'vermilion' || span < 2.2 ? 'vermilion' : h < 6 ? 'stone' : h < 8 ? 'vermilion' : 'timber'
    const kind = paint === 'timber' && span > 2.4 ? 'shinmei' : paint === 'stone' && h % 3 === 0 ? 'shinmei' : 'myojin', H = num(g.t['height']) ?? toriiHeightM(span)
    put(g.id, at, front, span, Math.max(0.5, span * 0.12), H, { form: 'torii', faith: 'shinto', ...look, torii: { span, kind, paint, heightM: H } }, 'Torii', g.t['name'])
    // A pair of lanterns behind it, where nobody mapped any.
    if (span > 2.4 && !lit.some((p) => dist(p, at) < 30)) for (const e of [-1, 1]) for (const k of span > 4 ? [0.9, 2.2] : [0.9]) {
      const p = { x: at.x + axis.x * e * (span * 0.5 + 0.9) - front.x * span * k, y: at.y + axis.y * e * (span * 0.5 + 0.9) - front.y * span * k }
      if (clear(p, 0.8)) { put(`${g.id}-${e}-${k}`, p, front, 0.9, 0.9, 1.7 + span * 0.09, { form: 'lantern', faith: 'shinto', ...look }, 'Stone lantern', undefined, true); lit.push(p) }
    }
  }
  for (const l of r.lamps.slice(0, MAX_LANTERNS)) put(l.id, l.at, { x: 0, y: -1 }, 0.9, 0.9, 2.2, { form: 'lantern', faith: 'buddhist', paint: 'timber', cover: 'tile' }, 'Stone lantern')
  for (const w of r.wayside) {
    if (!clear(w.at, 0.1)) continue
    const way = pathAt(w.at, r.paths), side = way && way.off < 14 ? way.dir : { x: 1, y: 0 }, n = { x: -side.y, y: side.x }, road = nearestPoint(w.at, r.paths), f = road && (road.x - w.at.x) * n.x + (road.y - w.at.y) * n.y < 0 ? { x: -n.x, y: -n.y } : n
    const size = w.ring ? Math.max(0.8, Math.min(3, Math.sqrt(areaOf(w.ring)))) : 0.95, faith = w.t['religion'] === 'shinto' ? 'shinto' : 'buddhist'
    put(w.id, w.at, f, size, size, 1.4 + size * 0.7, { form: 'hokora', faith, ...r.lookOf(homeOf(w.at), w.id, faith) }, 'Wayside shrine', w.t['name'])
  }
  for (const g of r.figures) {
    const deg = num(g.t['direction']), way = nearestPoint(g.at, r.paths), a = deg !== undefined ? (deg * Math.PI) / 180 : way ? Math.atan2(way.x - g.at.x, way.y - g.at.y) : Math.PI, f = { x: Math.sin(a), y: Math.cos(a) }, h = num(g.t['height'])!
    const box = g.ring.length ? sacredBox(g.ring, f) : null, said = `${g.t['name'] ?? ''} ${g.t['name:en'] ?? ''} ${g.t['subject'] ?? ''}`
    put(g.id, g.at, f, box ? Math.max(box.w, h * 0.5) : h * 0.72, box ? Math.max(box.d, h * 0.45) : h * 0.62, h, { form: 'figure', faith: 'buddhist', paint: 'timber', cover: 'tile', figure: { of: /観音|菩薩|kann?on|kwan|bodhisatt/i.test(said) ? 'kannon' : 'buddha', bronze: !/concrete|stone|granite|marble/.test(g.t['material'] ?? '') } }, 'Great statue', g.t['name'])
  }
  // A court before a great hall has its two lanterns: only inside its own grounds.
  for (const i of halls) {
    if (i.m2 < 130 || !i.grounds || !i.f.style.sacred) continue
    const f = toward(i.f.style.sacred.frontDeg), box = sacredBox(i.ring, f), gap = Math.max(3, Math.min(9, box.w * 0.2)), deep = box.d / 2 + Math.max(6, Math.min(16, box.d * 0.32))
    for (const e of [-1, 1]) {
      const p = { x: box.c.x + box.front.x * deep - box.front.y * gap * e, y: box.c.y + box.front.y * deep + box.front.x * gap * e }
      if (lit.some((q) => dist(p, q) < 14 && dist(p, q) > 0.1) || !inRing(p, i.grounds.ring) || !clear(p, 1.2)) continue
      put(`${i.f.id}-${e}`, p, box.front, 1.2, 1.2, Math.min(4.2, 1.9 + box.w * 0.035), { form: 'lantern', faith: i.faith, paint: 'timber', cover: 'tile' }, 'Stone lantern', undefined, true)
    }
  }
  return out
}

function segDist(p: P, a: P, b: P): number {
  const l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, k = l2 ? Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / l2)) : 0
  return Math.hypot(a.x + (b.x - a.x) * k - p.x, a.y + (b.y - a.y) * k - p.y)
}
function nearestPoint(at: P, paths: Path[]): P | null {
  let best: P | null = null, d = 14
  for (const { pts, box } of paths) if (off(at, box) < 14) for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1], b = pts[i], l2 = (b.x - a.x) ** 2 + (b.y - a.y) ** 2, k = l2 ? Math.max(0, Math.min(1, ((at.x - a.x) * (b.x - a.x) + (at.y - a.y) * (b.y - a.y)) / l2)) : 0, p = { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k }
    if (dist(p, at) < d) { d = dist(p, at); best = p }
  }
  return best
}
