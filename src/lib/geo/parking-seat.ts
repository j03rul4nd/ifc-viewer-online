// ─── parking-seat ─────────────────────────────────────────────────────────────
// WHERE THE RAMP OF AN UNDERGROUND CAR PARK FITS.
//
// OSM draws the drive from the middle of the street it leaves to the node where
// the car park begins. It does not say where the ramp starts, and dug along the
// whole drive it opened the street, its pavement or the house next to it. So the
// open part of a ramp is measured first: from the mouth back to the kerb of the
// street, to the footway that crosses the drive, to the building it passes under.
//
//   • Room enough: the ramp comes up inside it (`runM`, read by sunk-ways).
//   • Too little: the mouth moves on along the bore, as far as there is open
//     ground over it. That stretch is under the ground on the map as well; only
//     where it is roofed changes, and nobody says that.
//   • Still too little to get a car under anything: no pit is dug. A roofed way
//     in (`hood`) stands at the node with its door, or, with no place even for
//     that, only the sign.
//
// Where ramps begin and end is an ESTIMATE like every depth of parking-access.
//
// PURE: features in, the same features with their rings and widths changed.

import type { OsmFeature } from './osm-features'

interface LL { lat: number; lon: number }
interface P2 { x: number; y: number }

/** Open metres a ramp needs to go down without hurry, and at the least. */
export const RUN_WANTED_M = 16
export const RUN_LEAST_M = 8.4
/** The most a mouth moves on along its bore, metres. */
const ON_AT_MOST_M = 16
/** What a mouth keeps of ground behind it, to be a mouth and not a gate, metres. */
const BEHIND_M = 3.5
/** Pavement between the kerb of a street and the first metre of ramp, metres. */
const KERB_M = 1.2
const FOOTWAY_M = 0.8
const STEP_M = 0.5
/** A roofed way in: how far back it goes, metres, and the least that is one. */
const HOOD_M = { long: 6.5, least: 2.4 }
/** Beside the lane: the wall of the ramp and its coping, metres. */
const BESIDE_M = 0.75
const NARROWEST_M = 2.7
/** One lane down, between its walls, metres. */
const LANE_M = 3.2
/** Nobody steers through more of a turn than this on a ramp, over a car's length. */
const BEND_COS = 0.55

interface Line { pts: P2[]; half: number; walk: boolean; id: string; x0: number; y0: number; x1: number; y1: number }
interface House { pts: P2[]; x0: number; y0: number; x1: number; y1: number }

const key = (p: LL): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** A mouth this near a door is the same entrance, metres. */
const BY_THE_DOOR_M = 9
/** How far a sign is moved to stand beside the street, metres. */
const SIGN_ASIDE_M = 14

/**
 * A sign on its post stands on the pavement, whatever the point it was mapped at:
 * that is often on the axis of the street the lane leaves. Where there is no room
 * near by, there is none.
 */
export function standSigns(features: OsmFeature[]): void {
  const signs = features.filter((f) => f.point && f.style.garageDoor?.form === 'sign')
  if (!signs.length) return
  const o = signs[0].point!, kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LL): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const gone = new Set<OsmFeature>()
  for (const s of signs) {
    const here = m(s.point!), by = SIGN_ASIDE_M + 12
    const streets: Array<{ pts: P2[]; half: number }> = [], houses: P2[][] = []
    for (const f of features) {
      if (!f.ring || f.ring.length < 2 || (f.kind !== 'road' && f.kind !== 'building')) continue
      if (f.kind === 'road' && (f.style.roadClass !== 'vehicular' || f.widthM === undefined || f.style.crossing || f.vertical?.structure === 'tunnel')) continue
      let w = Infinity, e = -Infinity, n = -Infinity, b = Infinity
      for (const p of f.ring) { if (p.lon < w) w = p.lon; if (p.lon > e) e = p.lon; if (p.lat > n) n = p.lat; if (p.lat < b) b = p.lat }
      if ((w - s.point!.lon) * kx > by || (s.point!.lon - e) * kx > by || (b - s.point!.lat) * ky > by || (s.point!.lat - n) * ky > by) continue
      const pts = f.ring.map(m)
      if (f.kind === 'road') streets.push({ pts, half: f.widthM! / 2 }); else houses.push(pts)
    }
    const fits = (p: P2): boolean => !streets.some((l) => toLine(p, l.pts) < l.half + 0.8) && !houses.some((h) => inside(p, h) || toRing(p, h) < 0.7)
    let to: P2 | null = fits(here) ? here : null
    for (let d = 1; d <= SIGN_ASIDE_M && !to; d++) for (let k = 0; k < 16 && !to; k++) {
      const p = { x: here.x + Math.cos((k * Math.PI) / 8) * d, y: here.y + Math.sin((k * Math.PI) / 8) * d }
      if (fits(p)) to = p
    }
    if (to) s.point = { lat: o.lat + to.y / ky, lon: o.lon + to.x / kx }
    else gone.add(s)
  }
  if (gone.size) features.splice(0, features.length, ...features.filter((f) => !gone.has(f)))
}

export interface Seated { ramps: number; moved: number; hoods: number; signs: number; narrowed: number }

export function seatRamps(features: OsmFeature[]): Seated {
  const out: Seated = { ramps: 0, moved: 0, hoods: 0, signs: 0, narrowed: 0 }
  const parks = features.filter((f) => f.kind === 'road' && f.vertical?.carPark && f.ring && f.ring.length >= 2)
  const bores = parks.filter((f) => f.vertical!.structure === 'tunnel')
  if (!bores.length) return out
  const o = bores[0].ring![0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LL): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const ll = (p: P2): LL => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })

  const box = (pts: ReadonlyArray<P2>): { x0: number; y0: number; x1: number; y1: number } => {
    const b = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    for (const p of pts) { b.x0 = Math.min(b.x0, p.x); b.x1 = Math.max(b.x1, p.x); b.y0 = Math.min(b.y0, p.y); b.y1 = Math.max(b.y1, p.y) }
    return b
  }
  /** Open ways of the car park by the node they end at. */
  const open = new Map<string, Array<{ f: OsmFeature; end: 0 | 1 }>>()
  for (const f of features) {
    if (f.kind !== 'road' || !f.ring || f.ring.length < 2 || f.style.roadClass !== 'vehicular' || f.style.crossing) continue
    const s = f.vertical?.structure
    if (s === 'tunnel' || s === 'bridge') continue
    for (const end of [0, 1] as const) {
      const k = key(f.ring[end ? f.ring.length - 1 : 0]), list = open.get(k)
      if (list) list.push({ f, end }); else open.set(k, [{ f, end }])
    }
  }
  /** Where a bore meets another under the ground: past there it cannot be opened. */
  const under = new Map<string, number>()
  for (const b of bores) for (const p of b.ring!) under.set(key(p), (under.get(key(p)) ?? 0) + 1)
  const mouths: Array<{ bore: OsmFeature; end: 0 | 1; at: P2; arms: Array<{ f: OsmFeature; end: 0 | 1 }> }> = []
  for (const bore of bores) for (const end of [0, 1] as const) {
    if (bore.vertical!.carPark!.door?.[end]) continue
    const node = bore.ring![end ? bore.ring!.length - 1 : 0], arms = open.get(key(node))
    if (arms?.length) mouths.push({ bore, end, at: m(node), arms })
    // A drive up on a deck comes to it, or nothing that is drawn: no opening there.
    else if (bore.id.endsWith('#ramp')) shut(bore, end)
  }
  if (!mouths.length) return out

  // ── What stands and runs near them ─────────────────────────────────────────
  const REACH = 60
  const grid = new Set<string>()
  const cell = (v: number): number => Math.floor(v / REACH)
  for (const q of mouths) for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) grid.add(`${cell(q.at.x) + i}:${cell(q.at.y) + j}`)
  const close = (b: { x0: number; y0: number; x1: number; y1: number }): boolean => {
    if (b.x1 - b.x0 > 3000 || b.y1 - b.y0 > 3000) return true
    for (let x = cell(b.x0); x <= cell(b.x1); x++) for (let y = cell(b.y0); y <= cell(b.y1); y++) if (grid.has(`${x}:${y}`)) return true
    return false
  }
  const lines: Line[] = [], houses: House[] = []
  for (const f of features) {
    if (!f.ring || f.ring.length < 2) continue
    if (f.kind === 'road' && f.widthM !== undefined && !f.style.crossing && !f.style.accessKind) {
      const s = f.vertical?.structure
      if (s === 'tunnel' || s === 'bridge' || s === 'trench' || f.vertical?.carPark) continue
      const pts = f.ring.map(m), b = box(pts)
      if (close(b)) lines.push({ pts, half: f.widthM / 2, walk: f.style.roadClass !== 'vehicular', id: f.id, ...b })
    } else if (f.kind === 'building' && !f.isBuildingPart && f.height.minHeightM < 2.5 && !f.style.openCanopy && f.ring.length > 2) {
      const pts = f.ring.map(m), b = box(pts)
      if (close(b)) houses.push({ pts, ...b })
    }
  }
  const clearOf = (p: P2, d: number): boolean => !houses.some((h) => p.x > h.x0 - d && p.x < h.x1 + d && p.y > h.y0 - d && p.y < h.y1 + d
    && (inside(p, h.pts) || (d > 0 && toRing(p, h.pts) < d)))
  /** Is this point of a ramp, coming from `prev`, in a street or across a path? */
  const inStreet = (p: P2, prev: P2, own: ReadonlySet<string>): 'street' | 'path' | null => {
    for (const l of lines) {
      const r = l.half + 2
      if (own.has(l.id) || p.x < l.x0 - r || p.x > l.x1 + r || p.y < l.y0 - r || p.y > l.y1 + r) continue
      // A path is crossed at its middle: one along the ramp is only drawn wide.
      if (l.walk) { if (crosses(prev, p, l.pts)) return 'path' } else if (toLine(p, l.pts) < l.half) return 'street'
    }
    return null
  }

  for (const q of mouths) {
    const park = q.bore.vertical!.carPark!
    // Any bore whose ring changed before keeps its other end where it was.
    let run = Infinity
    const own = new Set(q.arms.map((a) => a.f.id))
    for (const a of q.arms) run = Math.min(run, openRun(a, own))
    if (!Number.isFinite(run)) run = 0
    const stub = q.bore.id.endsWith('#ramp')
    let line = q.bore.ring!.map(m)
    if (q.end) line.reverse()
    const length = along(line)
    if (stub) line = extend(line, 40)
    // ── Room ahead, over the bore ────────────────────────────────────────────
    let ahead = 0
    if (run < RUN_WANTED_M) {
      const node = q.end ? [...q.bore.ring!].reverse() : q.bore.ring!, joint = node.findIndex((p, i) => i > 0 && under.get(key(p))! > 1)
      const far = stub ? 40 : Math.min(length - 5, joint > 0 ? along(node.slice(0, joint + 1).map(m)) - 1 + BEHIND_M : Infinity)
      for (let s = STEP_M, prev = line[0]; s <= Math.min(ON_AT_MOST_M + BEHIND_M, far); s += STEP_M) {
        const p = at(line, s)
        if (!clearOf(p, 1.6) || inStreet(p, prev, own)) break
        ahead = s; prev = p
      }
    }
    const on = Math.max(0, Math.min(ON_AT_MOST_M, RUN_WANTED_M - run, ahead - BEHIND_M))
    if (run + on >= RUN_LEAST_M) {
      out.ramps++
      if (on >= STEP_M) {
        out.moved++
        const cut = split(line, on), first = cut.before.slice(1).map(ll)
        for (const a of q.arms.slice(0, 1)) a.f.ring = a.end ? [...a.f.ring!, ...first] : [...first.slice().reverse(), ...a.f.ring!]
        const node = first[first.length - 1]
        const rest = [node, ...(stub ? split(cut.after, 20).before : cut.after).slice(1).map(ll)]
        q.bore.ring = q.end ? rest.reverse() : rest
      }
      park.runM = q.end ? [park.runM?.[0] ?? null, run + on] : [run + on, park.runM?.[1] ?? null]
      // A lane mapped along a wall: as wide as there is room for, never into it.
      for (const a of q.arms) narrow(a, run)
      if (stub || along(q.bore.ring!.map(m)) < 40) q.bore.widthM = Math.min(q.bore.widthM ?? 4, ...q.arms.map((a) => a.f.widthM ?? 4))
      continue
    }
    // ── No pit ───────────────────────────────────────────────────────────────
    shut(q.bore, q.end)
    // …nor a trench to it: what leads there stays in the street.
    for (const a of q.arms) if (a.f.vertical?.carPark?.ramp || a.f.vertical?.structure === 'trench') a.f.vertical = { ...a.f.vertical!, structure: 'ground', layer: 0, carPark: undefined }
    // The door it goes in by is in the wall beside it, and says it all.
    if (features.some((f) => f.style.garageDoor && f.point && (f.style.garageDoor.form ?? 'door') === 'door' && Math.hypot(m(f.point).x - line[0].x, m(f.point).y - line[0].y) < BY_THE_DOOR_M)) continue
    const into = unit(line[0], at(line, Math.min(3, Math.max(1, length)))), w = Math.min(3.4, q.arms[0].f.widthM ?? 3.4)
    let deep = 0
    for (let s = STEP_M; s <= HOOD_M.long; s += STEP_M) {
      const sides = [-1, 0, 1].map((k) => ({ x: line[0].x + into.x * s - into.y * k * (w / 2 + 0.3), y: line[0].y + into.y * s + into.x * k * (w / 2 + 0.3) }))
      if (sides.some((p) => !clearOf(p, 0.2) || inStreet(p, line[0], own))) break
      deep = s
    }
    const hood = deep >= HOOD_M.least
    if (hood) out.hoods++; else out.signs++
    features.push({
      id: `${q.bore.id}#${q.end}hood`, kind: 'furniture', point: ll(line[0]), height: { heightM: 0, minHeightM: 0, estimated: true },
      style: { roofShape: 'flat', roofHeightM: 0, furniture: 'garage_door', garageDoor: {
        outDeg: ((Math.atan2(-into.x, -into.y) * 180) / Math.PI + 360) % 360, widthM: w, heightM: Math.min(2.6, park.headroomM + 0.1), open: park.open === true,
        form: hood ? 'hood' : 'sign', ...(hood ? { deepM: deep } : {}),
      } },
    })
  }
  return out

  function shut(bore: OsmFeature, end: 0 | 1): void {
    const park = bore.vertical!.carPark!
    park.door = end ? [park.door?.[0] ?? false, true] : [true, park.door?.[1] ?? false]
  }

  /** Metres from the mouth back along its drive before it is a street's, a path's or a house's. */
  function openRun(a: { f: OsmFeature; end: 0 | 1 }, own: Set<string>): number {
    let s = 0, f = a.f, end = a.end, prev = m(f.ring![end ? f.ring!.length - 1 : 0])
    for (let hop = 0; hop < 5; hop++) {
      own.add(f.id)
      const line = f.ring!.map(m)
      if (end) line.reverse()
      const l = along(line)
      for (let d = STEP_M; d <= l; d += STEP_M) {
        const p = at(line, d), hit = inStreet(p, prev, own)
        if (hit) return Math.max(0, s + d - (hit === 'street' ? KERB_M : FOOTWAY_M) - STEP_M)
        if (!clearOf(p, 0)) return Math.max(0, s + d - 1)
        if (s + d > 1 && d > STEP_M) {
          const a0 = at(line, Math.max(0, d - 2.5)), a1 = at(line, Math.min(l, d + 2.5)), u = unit(a0, p), v = unit(p, a1)
          if (d + 1 < l && u.x * v.x + u.y * v.y < BEND_COS) return Math.max(0, s + d - 1)
        }
        prev = p
        if (s + d > REACH) return s + d
      }
      s += l
      // On into the next piece of the same drive; a street that begins there ends it.
      const node = key(f.ring![end ? 0 : f.ring!.length - 1])
      const next = (open.get(node) ?? []).filter((n) => n.f !== f)
      if (next.length !== 1 || next[0].f.style.highway !== 'service') return Math.max(0, s - (next.length ? KERB_M : 0))
      f = next[0].f; end = next[0].end
    }
    return s
  }

  function narrow(a: { f: OsmFeature; end: 0 | 1 }, run: number): void {
    const f = a.f, half = (f.widthM ?? 4) / 2, line = f.ring!.map(m)
    if (a.end) line.reverse()
    if (f.style.oneway && f.widthM! > LANE_M) f.widthM = LANE_M
    let room = Infinity
    for (let s = 0; s <= Math.min(run, along(line)); s += 1) for (const h of houses) {
      const p = at(line, s), d = half + BESIDE_M
      if (p.x < h.x0 - d || p.x > h.x1 + d || p.y < h.y0 - d || p.y > h.y1 + d || inside(p, h.pts)) continue
      room = Math.min(room, toRing(p, h.pts))
    }
    if (room >= half + BESIDE_M) return
    f.widthM = Math.max(NARROWEST_M, 2 * (room - BESIDE_M))
    out.narrowed++
  }
}

const unit = (a: P2, b: P2): P2 => { const l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l } }
const along = (line: ReadonlyArray<P2>): number => line.reduce((s, p, i) => s + (i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0), 0)

/** The point `s` metres down a line; past its end, straight on. */
function at(line: ReadonlyArray<P2>, s: number): P2 {
  let left = s
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (left <= l || i === line.length - 1) { const t = l ? left / l : 0; return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t } }
    left -= l
  }
  return line[0]
}

function extend(line: P2[], to: number): P2[] {
  const l = along(line)
  if (l >= to || line.length < 2) return line
  const u = unit(line[line.length - 2], line[line.length - 1]), e = line[line.length - 1]
  return [...line.slice(0, -1), { x: e.x + u.x * (to - l), y: e.y + u.y * (to - l) }]
}

/** A line cut in two, `s` metres from its start: both have the cut. */
export function split(line: ReadonlyArray<P2>, s: number): { before: P2[]; after: P2[] } {
  const before: P2[] = [line[0]]
  let done = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y)
    if (done + l > s + 0.05) {
      const t = (s - done) / l, c = { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }
      if (Math.hypot(c.x - before[before.length - 1].x, c.y - before[before.length - 1].y) > 0.02) before.push(c)
      return { before, after: [before[before.length - 1], ...line.slice(i)] }
    }
    before.push(b)
    done += l
  }
  return { before, after: [line[line.length - 1]] }
}

function toLine(p: P2, line: ReadonlyArray<P2>): number {
  let d = Infinity
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return d
}
const toRing = (p: P2, ring: ReadonlyArray<P2>): number => Math.min(toLine(p, ring), toLine(p, [ring[ring.length - 1], ring[0]]))

function crosses(a: P2, b: P2, line: ReadonlyArray<P2>): boolean {
  const side = (p: P2, q: P2, r: P2): number => (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x)
  for (let i = 1; i < line.length; i++) {
    const c = line[i - 1], d = line[i]
    if (side(a, b, c) * side(a, b, d) <= 0 && side(c, d, a) * side(c, d, b) <= 0) return true
  }
  return false
}

function inside(p: P2, ring: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}
