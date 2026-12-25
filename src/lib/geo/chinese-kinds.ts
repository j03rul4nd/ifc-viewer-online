// ─── chinese-kinds ────────────────────────────────────────────────────────────
// Which buildings are halls, gates, towers and pavilions of a Chinese temple, a classical
// garden or the old market beside them. The map almost never says it of the building: a
// temple is an area with a religion, and twenty `building=yes` inside it. So the kind is
// read from the plan: the biggest hall on the axis, the gate at the foot of it, square
// towers either side, long ranges that look at the court.
//
// By tags, plan and country, never by name. All of it is an ESTIMATE of a type.
//
// PURE: features and raw elements in; styles set, and the walls and floors of the
// compounds out.

import type { LatLonPoint, OsmFeature } from './osm-features'
import { boxOf, chineseHeightM, type ChineseForm } from './chinese-forms'
import { unionRings } from './riverfront-promenade'
import type { P2 } from './building-soup'

type Box = readonly [south: number, west: number, north: number, east: number]
/** Where people build this way: China east of the plateau, Taiwan, Hong Kong, Macau. */
const HAN: Box = [18, 100, 53.6, 135]
const NOT: readonly Box[] = [
  [18, 100, 21.4, 108.4], [21.4, 102.6, 22.9, 106.7], // Laos, Vietnam
  [33, 124.3, 40, 135], [40, 126.4, 41.6, 135], [24, 122.4, 33, 135], // Korea, Japan's islands
  [43.4, 100, 53.6, 115.5], [50, 115, 53.6, 119.5], [43, 131.4, 48.2, 135], // Mongolia, Russia
]
const within = (b: Box, lat: number, lon: number): boolean => lat >= b[0] && lat <= b[2] && lon >= b[1] && lon <= b[3]
export function isChineseBuilt(lat: number, lon: number): boolean {
  return within(HAN, lat, lon) && !NOT.some((b) => within(b, lat, lon))
}

type Tags = Record<string, string>
interface RawElement { type: string; id: number; tags?: Tags; geometry?: ReadonlyArray<LatLonPoint | null>; members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LatLonPoint | null> }> }

const FAITH = /buddhist|taoist|confucian|chinese_folk/
/** Someone wrote down that it is old: a listed place, or a year before the republic. */
const old = (t: Tags): boolean => !!t['heritage'] || !!t['historic'] || /^(1[0-8]\d\d|190\d|191[01])\b/.test(t['start_date'] ?? '')

type Compound = { kind: 'temple' | 'garden' | 'market'; tags: Tags; id: string; ring: LatLonPoint[] }
function compoundKind(t: Tags): Compound['kind'] | null {
  if (t['building'] && t['building'] !== 'no') return null
  if (FAITH.test(t['religion'] ?? '') && (t['amenity'] === 'place_of_worship' || t['landuse'] === 'religious')) return 'temple'
  if (t['leisure'] === 'garden' && (old(t) || t['garden:style'] === 'chinese')) return 'garden'
  // A shopping quarter that is itself a sight. Only one that touches a temple or a garden counts.
  return /^(retail|commercial)$/.test(t['landuse'] ?? '') && t['tourism'] === 'attraction' ? 'market' : null
}

/** What may stand in for a hall; a school or a block of flats inside the wall is what it says. */
const PLAIN = /^(yes|temple|shrine|pavilion|pagoda|religious|historic|retail|commercial|public|civic|roof|gatehouse|tower)$/
export const isPagoda = (t: Tags): boolean => t['building'] === 'pagoda' || (t['tower:type'] ?? '') === 'pagoda' || t['man_made'] === 'pagoda'

/** Past this it is a modern block on temple ground, metres. */
const HALL_MAX_M = 24
const TEMPLE_WALL = (t: Tags): ChineseForm['wall'] => (/taoist|confucian|folk/.test(t['religion'] ?? '') ? 'red' : 'ochre')

/** No roof timber goes further, metres: past it a building on a temple's land is a modern one. */
const SPAN_M = 40

export function markChinese(features: OsmFeature[], elements: ReadonlyArray<unknown>, look: {
  wall: OsmFeature['style']; floor: OsmFeature['style']
}): OsmFeature[] {
  const first = features.find((f) => f.kind === 'building' && f.ring)?.ring?.[0]
  if (!first || !isChineseBuilt(first.lat, first.lon)) return []
  const kx = 111_320 * Math.cos((first.lat * Math.PI) / 180), ky = 111_132
  const xy = (p: LatLonPoint): P2 => ({ x: (p.lon - first.lon) * kx, y: (p.lat - first.lat) * ky })
  const ll = (p: P2): LatLonPoint => ({ lat: first.lat + p.y / ky, lon: first.lon + p.x / kx })

  const tags = new Map<string, Tags>(), compounds: Compound[] = []
  for (const raw of elements) {
    const el = raw as RawElement
    if (!el?.tags || el.type === 'node') continue
    const id = `${el.type === 'relation' ? 'r' : 'w'}${el.id}`
    if (el.tags['building']) tags.set(id, el.tags)
    const kind = compoundKind(el.tags)
    if (!kind || compounds.some((c) => c.id === id)) continue
    for (const g of el.type === 'way' ? [el.geometry] : (el.members ?? []).filter((m) => m.role === 'outer').map((m) => m.geometry)) {
      const ring = (g ?? []).filter((p): p is LatLonPoint => !!p && Number.isFinite(p.lat))
      if (ring.length >= 4 && ring[0].lat === ring[ring.length - 1].lat && ring[0].lon === ring[ring.length - 1].lon) compounds.push({ kind, tags: el.tags, id, ring: ring.slice(0, -1) })
    }
  }
  const plots = compounds.map((c) => ({ ...c, plan: c.ring.map(xy) }))
  const sights = plots.filter((c) => c.kind !== 'market')
  const inUse = plots.filter((c) => c.kind !== 'market' || sights.some((s) => near(s.plan, c.plan, 25)))
  // The smaller plot first: a temple inside a market is a temple.
  inUse.sort((a, b) => areaOf(a.plan) - areaOf(b.plan))

  const taken = new Set<string>()
  type Member = { f: OsmFeature; t: Tags; ring: P2[]; box: ReturnType<typeof boxOf> }
  const members = new Map<string, Member[]>()
  const single: Member[] = []
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.isBuildingPart || f.style.mall || f.style.decks || f.style.stationHall || f.style.raisedStation) continue
    const t = tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) ?? {}
    const alone = isPagoda(t) || (FAITH.test(t['religion'] ?? '') && (t['amenity'] === 'place_of_worship' || /^(temple|shrine)$/.test(t['building'] ?? ''))) || (t['building'] === 'pavilion' && old(t))
    if (!alone && (!PLAIN.test(t['building'] ?? '') || inUse.length === 0)) continue
    if (f.style.monument || (!isPagoda(t) && f.height.basis !== 'guess' && f.height.heightM > HALL_MAX_M)) continue
    const ring = f.ring.map(xy), c = mean(ring), home = inUse.find((p) => inside(c, p.plan))
    if (!home && !alone) continue
    const m = { f, t, ring: ccw(ring), box: boxOf(ccw(ring)) }
    if (home?.kind === 'temple' && !alone && 2 * m.box.b > SPAN_M) continue
    if (home) (members.get(home.id) ?? members.set(home.id, []).get(home.id)!).push(m)
    else single.push(m)
    taken.add(f.id)
  }

  for (const m of single) dress(m, { kind: isPagoda(m.t) ? 'pagoda' : m.t['building'] === 'pavilion' ? 'pavilion' : 'hall', tile: 'dark', wall: TEMPLE_WALL(m.t), main: !isPagoda(m.t) && m.box.b > 6.5, front: southOf(m.box) })
  const out: OsmFeature[] = []
  for (const p of inUse) {
    const list = members.get(p.id) ?? []
    if (list.length === 0) continue
    let way: { c: P2; front: P2 } | null = null
    if (p.kind === 'temple') way = temple(list, p.tags)
    else for (const m of list) {
      const side = 2 * m.box.b, long = m.box.a / m.box.b, c = mean(p.plan)
      const kind = isPagoda(m.t) ? 'pagoda' : p.kind === 'garden' && areaOf(m.ring) < 48 && long < 1.8 ? 'pavilion' : long > 3.4 && side < 9 ? 'gallery' : 'hall'
      dress(m, { kind, tile: 'dark', wall: p.kind === 'garden' ? 'white' : 'red', front: unit({ x: c.x - m.box.c.x, y: c.y - m.box.c.y }) })
    }
    if (p.kind === 'market') continue
    // ── The wall round it, where nothing else closes it and no way goes through ─────
    const pieces = enclosure(p.plan, features, xy)
    // One comes in on the axis: the wall opens there, under an archway of its own width.
    const opened = way && opening(pieces, way)
    if (opened) out.push({ id: `${p.id}-archway`, kind: 'building', ring: opened.ring.map(ll), height: { heightM: ARCHWAY_M, minHeightM: 0, estimated: true, basis: 'levels', source: 'rule' }, style: { ...look.wall, roofTagged: true, chinese: { kind: 'archway', tile: 'dark', wall: 'grey', front: way!.front } } })
    for (const [k, w] of (opened?.pieces ?? pieces).entries()) {
      const chinese: ChineseForm = { kind: 'wall', tile: 'dark', wall: p.kind === 'garden' ? 'white' : TEMPLE_WALL(p.tags), ...(p.kind === 'garden' && k % 4 === 1 ? { moonGate: 0.5 } : {}) }
      out.push({ id: `${p.id}-wall-${k}`, kind: 'building', ring: w.map(ll), height: { heightM: 3.4, minHeightM: 0, estimated: true, basis: 'levels', source: 'rule' }, style: { ...look.wall, roofTagged: true, chinese } })
    }
    // ── The floor of its courts ─────────────────────────────────────────────────
    if (p.kind !== 'temple') continue
    const other = features.filter((f) => f.ring && f.ring.length >= 3 && ((f.kind === 'road' && f.widthM === undefined) || f.kind === 'green' || f.kind === 'water') && inside(mean(f.ring.map(xy)), p.plan)).map((f) => f.ring!)
    for (const [k, u] of unionRings([p.ring], other).entries()) {
      out.push({ id: `${p.id}-court-${k}`, kind: 'road', ring: u.ring, ...(u.holes.length ? { holes: u.holes } : {}), height: { heightM: 0, minHeightM: 0, estimated: true }, style: look.floor })
    }
  }
  return out

  function dress(m: Member, form: ChineseForm): void {
    const levels = Number.parseFloat(m.t['building:levels'] ?? ''), counted = Number.isFinite(levels) && levels >= 1 && form.kind !== 'pavilion' && form.kind !== 'wall'
    if (counted) form.storeys = Math.min(form.kind === 'pagoda' ? 15 : 6, Math.round(levels))
    const h = m.f.height, stated = h.basis === 'height' ? h.heightM : undefined, c = m.box.c
    const heightM = chineseHeightM(m.ring.map((p) => ({ x: p.x - c.x, y: p.y - c.y })), form, stated)
    m.f.height = { ...h, heightM, minHeightM: 0, ...(stated ? {} : { basis: 'levels' as const, estimated: true, source: 'rule' as const }) }
    // A pitched roof is stated so that nothing puts machines on it, and `simple` has one too.
    m.f.style = { ...m.f.style, chinese: form, monument: undefined, use: 'temple', openCanopy: undefined, ...(m.f.style.roofTagged ? {} : { roofTagged: true, roofShape: 'pyramidal', roofHeightM: heightM * 0.4 }) }
  }

  /** Its halls; what comes back is the axis one enters by. */
  function temple(list: Member[], t: Tags): { c: P2; front: P2 } {
    const wall = TEMPLE_WALL(t), halls = list.filter((m) => !isPagoda(m.t) && m.box.a / m.box.b < 2.4)
    // A range round three sides of a court covers more ground than the hall in the middle of it.
    const main = halls.filter((m) => m.box.fill > 0.8 && m.box.a < m.box.b * 2).reduce<Member | null>((a, m) => (!a || areaOf(m.ring) > areaOf(a.ring) ? m : a), null) ?? halls[0] ?? list[0]
    const front = southOf(main.box), across = { x: -front.y, y: front.x }, o = main.box.c
    const place = (m: Member): { down: number; off: number } => { const d = { x: m.box.c.x - o.x, y: m.box.c.y - o.y }; return { down: d.x * front.x + d.y * front.y, off: d.x * across.x + d.y * across.y } }
    // The gate is the first building on the axis as one comes in.
    const gate = halls.filter((m) => m !== main && Math.abs(place(m).off) < 7 && place(m).down > main.box.b).sort((a, b) => place(b).down - place(a).down)[0]
    for (const m of list) {
      const { off } = place(m), long = m.box.a / m.box.b, side = 2 * m.box.b
      if (isPagoda(m.t)) { dress(m, { kind: 'pagoda', tile: 'dark', wall }); continue }
      const axis = { x: -m.box.u.y, y: m.box.u.x }, looks = Math.abs(axis.x * front.x + axis.y * front.y) > 0.7
      const face = Math.abs(off) < 8 || looks ? front : { x: -Math.sign(off) * across.x, y: -Math.sign(off) * across.y }
      const kind: ChineseForm['kind'] = m === gate ? 'gate' : areaOf(m.ring) < 30 ? 'pavilion' : long < 1.3 && side >= 6 && side <= 13.5 && Math.abs(off) >= 7 && m !== main ? 'tower' : long > 3 && side < 13 ? 'gallery' : 'hall'
      dress(m, { kind, tile: 'dark', wall, front: face, main: kind === 'hall' && (m === main ? m.box.b > 4.5 : m.box.fill > 0.8 && long < 2.2 && areaOf(m.ring) > areaOf(main.ring) * 0.85 && m.box.b > 7) })
    }
    return { c: (gate ?? main).box.c, front }
  }
}

const unit = (p: P2): P2 => { const l = Math.hypot(p.x, p.y) || 1; return { x: p.x / l, y: p.y / l } }
const mean = (r: ReadonlyArray<P2>): P2 => ({ x: r.reduce((s, p) => s + p.x, 0) / r.length, y: r.reduce((s, p) => s + p.y, 0) / r.length })
const signed = (r: ReadonlyArray<P2>): number => r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]; return s + p.x * q.y - q.x * p.y }, 0) / 2
const areaOf = (r: ReadonlyArray<P2>): number => Math.abs(signed(r))
const ccw = (r: P2[]): P2[] => (signed(r) < 0 ? [...r].reverse() : r)

/** Halls look south, or as near to it as the plot allows; a long side before a short one. */
function southOf(b: ReturnType<typeof boxOf>): P2 {
  const v = { x: -b.u.y, y: b.u.x }, sides = [v, { x: -v.x, y: -v.y }, b.u, { x: -b.u.x, y: -b.u.y }], long = b.a / b.b
  return sides.map((n, i) => ({ n, s: -n.y - (i > 1 ? Math.min(0.9, (long - 1) * 1.6) : 0) })).reduce((a, q) => (q.s > a.s ? q : a)).n
}

function inside(p: P2, r: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}
function toSegment(p: P2, a: P2, b: P2): number {
  const dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t)
}
const toLine = (p: P2, r: ReadonlyArray<P2>, closed: boolean): number => {
  let d = Infinity
  for (let i = 0; i + (closed ? 0 : 1) < r.length; i++) d = Math.min(d, toSegment(p, r[i], r[(i + 1) % r.length]))
  return d
}
const near = (a: ReadonlyArray<P2>, b: ReadonlyArray<P2>, d: number): boolean => a.some((p) => inside(p, b) || toLine(p, b, true) < d) || b.some((p) => inside(p, a) || toLine(p, a, true) < d)

const THICK_M = 0.46
const STEP_M = 1.2

/** The free stretches of a plot's edge, as thin rectangles a little inside it. */
function enclosure(plan: P2[], features: ReadonlyArray<OsmFeature>, xy: (p: LatLonPoint) => P2): P2[][] {
  const ring = ccw(plan), c = mean(ring), reach = Math.max(...ring.map((p) => Math.hypot(p.x - c.x, p.y - c.y))) + 30
  const solids: P2[][] = [], ways: Array<{ line: P2[]; half: number; closed: boolean }> = []
  for (const f of features) {
    if (!f.ring || !['building', 'road', 'barrier', 'water', 'rail'].includes(f.kind)) continue
    const line = f.ring.map(xy)
    if (!line.some((p) => Math.hypot(p.x - c.x, p.y - c.y) < reach)) continue
    if (f.kind === 'building') solids.push(line)
    else if (f.kind === 'road' && f.widthM === undefined) ways.push({ line, half: 0.2, closed: true })
    else ways.push({ line, half: f.kind === 'barrier' ? 2.5 : f.kind === 'water' ? 0.5 : (f.widthM ?? 3) / 2 + 1, closed: f.kind === 'water' })
  }
  const free = (p: P2): boolean => !solids.some((s) => inside(p, s) || toLine(p, s, true) < 1.3)
    && !ways.some((w) => (w.closed && inside(p, w.line)) || toLine(p, w.line, w.closed) < w.half)
  const out: P2[][] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (l < 2.5) continue
    const u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: -u.y, y: u.x }, steps = Math.ceil(l / STEP_M)
    const P = (d: number, w: number): P2 => ({ x: a.x + u.x * d + n.x * w, y: a.y + u.y * d + n.y * w })
    let from = -1
    for (let k = 0; k <= steps + 1; k++) {
      const ok = k <= steps && free(P((l * k) / steps, 0.4))
      if (ok && from < 0) from = k
      if (ok || from < 0) continue
      const d0 = (l * from) / steps, d1 = (l * (k - 1)) / steps
      from = -1
      if (d1 - d0 > 3) out.push([P(d0, 0.2), P(d1, 0.2), P(d1, 0.2 + THICK_M), P(d0, 0.2 + THICK_M)])
    }
  }
  return out
}

/** Width of the way in, and how high its archway stands, metres. */
const WAY_M = 11
const ARCHWAY_M = 8.6

/** The wall with a gap where the axis leaves the plot, and the plan of an archway in it. */
function opening(pieces: P2[][], way: { c: P2; front: P2 }): { pieces: P2[][]; ring: P2[] } | null {
  let hit: { k: number; d: number; s: number; u: P2; l: number } | null = null
  for (const [k, w] of pieces.entries()) {
    const [a, b] = w, l = Math.hypot(b.x - a.x, b.y - a.y), u = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: u.y, y: -u.x }, along = way.front.x * n.x + way.front.y * n.y
    if (along < 0.8) continue
    const d = ((a.x - way.c.x) * n.x + (a.y - way.c.y) * n.y) / along, p = { x: way.c.x + way.front.x * d, y: way.c.y + way.front.y * d }, s = (p.x - a.x) * u.x + (p.y - a.y) * u.y
    if (d > 0 && d < 60 && s > WAY_M * 0.6 && s < l - WAY_M * 0.6 && (!hit || d < hit.d)) hit = { k, d, s, u, l }
  }
  if (!hit) return null
  const [a, b, c, e] = pieces[hit.k], { u, s } = hit, n = { x: u.y, y: -u.x }
  const on = (p: P2, x: number, y = 0): P2 => ({ x: p.x + u.x * x + n.x * y, y: p.y + u.y * x + n.y * y }), half = WAY_M / 2
  return {
    pieces: [...pieces.filter((_, k) => k !== hit!.k), [a, on(a, s - half), on(e, s - half), e], [on(a, s + half), b, c, on(e, s + half)]],
    ring: [on(a, s - half, 0.7), on(a, s + half, 0.7), on(a, s + half, -1.2), on(a, s - half, -1.2)],
  }
}
