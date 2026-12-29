// ─── chinese-fabric ───────────────────────────────────────────────────────────
// The two kinds of old street a Chinese port is made of besides its temples: the stone
// offices along the water (masonry-front) and the brick lanes behind them (lane-houses).
//
// The first is read from a listing or a date and from its floors. The second nobody
// writes down: it is read from the plan, three or more long narrow rows side by side
// with a lane between them too narrow for blocks of flats. Neither from a name.
//
// PURE: features and raw elements in, styles set.

import type { LatLonPoint, OsmFeature } from './osm-features'
import { boxOf } from './chinese-forms'
import { isChineseBuilt } from './chinese-kinds'
import { LANE_EAVE_M, LANE_BRICKS, LANE_PITCH, LANE_TYPOLOGY } from './lane-houses'
import { MASONRY_STOREY_M } from './masonry-front'
import type { P2 } from './building-soup'

type Tags = Record<string, string>
interface RawElement { type: string; id: number; tags?: Tags }
interface Item { f: OsmFeature; t: Tags; ring: P2[]; c: P2; m2: number; box: ReturnType<typeof boxOf>; reach: number }

const OFFICE = /^(yes|commercial|office|hotel|retail|public|civic|government|bank|historic|museum|train_station)$/
const LANE = /^(yes|house|residential|terrace|apartments|retail)$/
const year = (t: Tags): number | undefined => { const y = Number.parseInt((/\b(1[5-9]\d\d|20\d\d)\b/.exec(t['start_date'] ?? '') ?? [])[1] ?? '', 10); return Number.isFinite(y) ? y : undefined }
const listed = (t: Tags): boolean => (!!t['heritage'] && t['heritage'] !== 'no') || /^(building|heritage|yes)$/.test(t['historic'] ?? '')

/** Is it an office of the treaty-port years? A listing alone will do, a date must fit. */
export function isMasonryOffice(t: Tags): boolean {
  if (!OFFICE.test(t['building'] ?? '')) return false
  const levels = Number.parseFloat(t['building:levels'] ?? ''), y = year(t)
  if (!(levels >= 4 && levels <= 20)) return false
  return listed(t) ? y === undefined || y < 1950 || y > 1995 : y !== undefined && y >= 1880 && y <= 1942
}

export function markChineseFabric(features: ReadonlyArray<OsmFeature>, elements: ReadonlyArray<unknown>): void {
  const first = features.find((f) => f.kind === 'building' && f.ring)?.ring?.[0]
  if (!first || !isChineseBuilt(first.lat, first.lon)) return
  const kx = 111_320 * Math.cos((first.lat * Math.PI) / 180), ky = 111_132
  const xy = (p: LatLonPoint): P2 => ({ x: (p.lon - first.lon) * kx, y: (p.lat - first.lat) * ky })
  const tags = new Map<string, Tags>()
  for (const raw of elements) { const el = raw as RawElement; if (el?.tags?.['building'] && el.type !== 'node') tags.set(`${el.type === 'relation' ? 'r' : 'w'}${el.id}`, el.tags) }
  const items: Item[] = []
  for (const f of features) {
    if (f.kind !== 'building' || !f.ring || f.ring.length < 3 || f.isBuildingPart || f.style.chinese) continue
    const ring = f.ring.map(xy), c = { x: ring.reduce((s, p) => s + p.x, 0) / ring.length, y: ring.reduce((s, p) => s + p.y, 0) / ring.length }
    const m2 = Math.abs(ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]; return s + (p.x - c.x) * (q.y - c.y) - (q.x - c.x) * (p.y - c.y) }, 0) / 2)
    items.push({ f, t: tags.get(f.id.replace(/~\d+$/, '').replace(/^(r\d+)-\d+$/, '$1')) ?? {}, ring, c, m2, box: boxOf(ring), reach: Math.max(...ring.map((p) => Math.hypot(p.x - c.x, p.y - c.y))) })
  }
  offices(items)
  lanes(items)
  oldTown(items)
}

// ── Offices ───────────────────────────────────────────────────────────────────

function offices(items: ReadonlyArray<Item>): void {
  const plain = (i: Item): boolean => !i.f.style.monument && !i.f.style.mall && !i.f.style.decks && !i.f.style.stationHall && (i.f.height.minHeightM ?? 0) < 0.5
  const raise = (i: Item, levels: number): void => {
    // Floors counted, not measured: an old office has taller ones than the average house.
    if (i.f.height.basis === 'levels') i.f.height = { ...i.f.height, heightM: levels * MASONRY_STOREY_M + 2.2, estimated: true }
  }
  const main = items.filter((i) => plain(i) && i.m2 >= 240 && isMasonryOffice(i.t))
  for (const i of main) {
    const levels = Number.parseFloat(i.t['building:levels']), y = year(i.t)
    raise(i, levels)
    i.f.style = { ...i.f.style, masonry: { front: outlook(i, items), ...(levels > 9 || (y !== undefined && y >= 1929 && y < 1950) ? { deco: true } : {}) } }
  }
  // Its corner turrets, mapped as small buildings of their own a floor or two higher.
  const over = new Map<Item, Array<{ i: Item; levels: number }>>()
  for (const i of items) {
    const levels = Number.parseFloat(i.t['building:levels'] ?? '')
    if (!plain(i) || i.f.style.masonry || i.m2 > 130 || i.m2 < 16 || !(levels >= 4) || i.box.a > i.box.b * 1.8) continue
    const host = main.find((h) => Math.hypot(h.c.x - i.c.x, h.c.y - i.c.y) < h.reach + i.reach && (inside(i.c, h.ring) || i.ring.some((p) => edge(p, h.ring) < 0.6)) && Number.parseFloat(h.t['building:levels']) < levels)
    if (!host) continue
    raise(i, levels)
    i.f.style = { ...i.f.style, masonry: { turret: true } }
    ;(over.get(host) ?? over.set(host, []).get(host)!).push({ i, levels })
  }
  // One of them is higher than the others: the clock is on that one.
  for (const list of over.values()) {
    const top = Math.max(...list.map((t) => t.levels)), first = list.filter((t) => t.levels === top)
    if (first.length === 1) first[0].i.f.style.masonry = { turret: true, clock: true }
  }
}

/** Which long side has the most air before it: the river, a square, the wide street. */
function outlook(i: Item, items: ReadonlyArray<Item>): P2 | undefined {
  const round = items.filter((o) => o !== i && Math.hypot(o.c.x - i.c.x, o.c.y - i.c.y) < i.reach + o.reach + 90)
  let best: P2 | undefined, most = 0
  for (const n of [{ x: -i.box.u.y, y: i.box.u.x }, i.box.u].flatMap((v) => [v, { x: -v.x, y: -v.y }])) {
    const across = Math.abs(n.x * i.box.u.x + n.y * i.box.u.y) > 0.5, from = across ? i.box.a : i.box.b, width = 2 * (across ? i.box.b : i.box.a)
    let d = 6
    for (; d < 90; d += 6) { const p = { x: i.box.c.x + n.x * (from + d), y: i.box.c.y + n.y * (from + d) }; if (round.some((o) => inside(p, o.ring))) break }
    const score = d + Math.min(width, 40) * 0.4
    if (score > most) { most = score; best = n }
  }
  return best
}

// ── Lanes ─────────────────────────────────────────────────────────────────────

/** Rows closer than this share a lane; blocks of flats need the sun and stand further apart. */
const LANE_MAX_M = 6.4

function lanes(items: ReadonlyArray<Item>): void {
  const rows = items.filter((i) => LANE.test(i.t['building'] ?? '') && !i.f.style.masonry && !i.f.style.monument && !i.f.style.mall && !i.f.holes?.length
    && !i.f.style.roofTagged && !i.t['height'] && !(Number.parseFloat(i.t['building:levels'] ?? '') > 3)
    && i.box.fill > 0.8 && i.box.b > 2.6 && i.box.b < 7.6 && i.box.a > i.box.b * 1.7 && i.box.a < 60)
  const root = rows.map((_, k) => k), find = (k: number): number => (root[k] === k ? k : (root[k] = find(root[k])))
  // Neighbours by a grid: an old town has hundreds of rows.
  const CELL = 40, grid = new Map<string, number[]>(), key = (x: number, y: number): string => `${Math.floor(x / CELL)},${Math.floor(y / CELL)}`
  rows.forEach((r, k) => { const q = key(r.c.x, r.c.y); (grid.get(q) ?? grid.set(q, []).get(q)!).push(k) })
  rows.forEach((r, k) => {
    for (let dx = -2; dx <= 2; dx++) for (let dy = -2; dy <= 2; dy++) for (const j of grid.get(key(r.c.x + dx * CELL, r.c.y + dy * CELL)) ?? []) {
      if (j <= k) continue
      const o = rows[j], u = r.box.u
      if (Math.abs(u.x * o.box.u.y - u.y * o.box.u.x) > 0.17) continue
      const d = { x: o.box.c.x - r.box.c.x, y: o.box.c.y - r.box.c.y }, along = Math.abs(d.x * u.x + d.y * u.y), off = Math.abs(d.y * u.x - d.x * u.y)
      const gap = off - r.box.b - o.box.b, over = r.box.a + o.box.a - along
      if ((gap > -0.6 && gap < LANE_MAX_M && over > 0.4 * 2 * Math.min(r.box.a, o.box.a)) || (off < 1.5 && over > -5)) root[find(j)] = find(k)
    }
  })
  const groups = new Map<number, Item[]>()
  rows.forEach((r, k) => { const q = find(k); (groups.get(q) ?? groups.set(q, []).get(q)!).push(r) })
  for (const g of groups.values()) {
    if (g.length < 3) continue
    const seed = Math.min(...g.map((i) => Number.parseInt(i.f.id.replace(/\D/g, ''), 10) || 0)), tone = seed % LANE_BRICKS
    for (const i of g) {
      const v = { x: -i.box.u.y, y: i.box.u.x }, south = v.y > 0 ? { x: -v.x, y: -v.y } : v, rise = i.box.b * LANE_PITCH
      const levels = Number.parseFloat(i.t['building:levels'] ?? ''), eave = levels >= 1 ? levels * 3.3 + 0.3 : LANE_EAVE_M
      i.f.height = { ...i.f.height, heightM: eave + rise, minHeightM: 0, basis: 'levels', estimated: true, source: 'rule' }
      i.f.style = { ...i.f.style, lane: { front: south, tone }, use: 'house', roofTagged: true, roofShape: 'gabled', roofHeightTagged: true, roofHeightM: rise }
    }
  }
}

// ── The old town between them ─────────────────────────────────────────────────

const HOUSE = /^(yes|house|residential|hut|detached|semidetached_house|terrace|retail)$/
/** So many small houses this near make a quarter of them, metres. */
const CROWD_M = 42, CROWD = 6

/**
 * Small plots packed together: one or two storeys, whitewash or brick, under tiles. A
 * shed by itself, a kiosk in a park or a modern block among others stays what it was.
 */
function oldTown(items: ReadonlyArray<Item>): void {
  const small = items.filter((i) => HOUSE.test(i.t['building'] ?? '') && !i.f.style.masonry && !i.f.style.monument && !i.f.style.mall && !i.f.holes?.length && !i.f.style.alpine
    && !i.f.style.roofTagged && !i.t['height'] && !(Number.parseFloat(i.t['building:levels'] ?? '') > 3) && i.m2 > 14 && i.m2 < 420 && i.box.b < 9)
  const grid = new Map<string, Item[]>(), key = (x: number, y: number): string => `${Math.floor(x / CROWD_M)},${Math.floor(y / CROWD_M)}`
  for (const i of small) { const q = key(i.c.x, i.c.y); (grid.get(q) ?? grid.set(q, []).get(q)!).push(i) }
  for (const i of small) {
    if (i.f.style.lane) continue
    let n = 0
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (const o of grid.get(key(i.c.x + dx * CROWD_M, i.c.y + dy * CROWD_M)) ?? []) if (o !== i && Math.hypot(o.c.x - i.c.x, o.c.y - i.c.y) < CROWD_M) n++
    if (n < CROWD) continue
    const seed = Number.parseInt(i.f.id.replace(/\D/g, ''), 10) || 0, levels = Number.parseFloat(i.t['building:levels'] ?? '')
    const storeys = levels >= 1 ? levels : i.m2 < 45 ? 1 : 1 + (seed % 5 > 0 ? 1 : 0), rise = Math.min(3.1, i.box.b * 0.58), eave = storeys * 3 + 0.4
    i.f.height = { ...i.f.height, heightM: eave + rise, minHeightM: 0, basis: 'levels', estimated: true, source: 'rule' }
    // An L or a T has its valleys: the hipped roof knows them, the gabled one does not.
    i.f.style = { ...i.f.style, lane: { tone: LANE_TYPOLOGY.length - 3 + (seed % 7 < 4 ? 0 : seed % 7 < 6 ? 1 : 2) }, use: 'house', roofTagged: true, roofShape: i.box.fill > 0.86 ? 'gabled' : 'hipped', roofHeightTagged: true, roofHeightM: rise }
  }
}

function inside(p: P2, r: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}
function edge(p: P2, r: ReadonlyArray<P2>): number {
  let d = Infinity
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], dx = b.x - a.x, dy = b.y - a.y, l = dx * dx + dy * dy, t = l > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l)) : 0
    d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return d
}
