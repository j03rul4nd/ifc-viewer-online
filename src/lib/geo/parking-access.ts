// ─── parking-access ───────────────────────────────────────────────────────────
// WHERE A CAR PARK UNDER THE GROUND OPENS TO THE STREET, AND HOW.
//
// OSM maps an entrance in three ways, and each needs another drawing:
//   • a RAMP in the street: a surface way that joins a tunnel, or that simply
//     ends at an `amenity=parking_entrance` (the tunnel was never mapped, or is
//     mapped `indoor=yes`, which the parser leaves out);
//   • a DOOR in a facade: the way, or the entrance itself, meets the outline of a
//     building. The descent is inside, so the street stays whole;
//   • an entrance with no way at all, or on a way that passes by: a door if a
//     facade is at hand, else the sign alone. Where the ramp lies nobody said.
//
// A car park is not a road tunnel. Its headroom is what a car needs, so its ramp
// goes down half as far, steeper, in a third of the length. That headroom is
// tagged now and then (`maxheight`); else it is an ESTIMATE, and so is every
// depth that follows from it.
//
// PURE: raw OSM elements in, plans in lat/lon out.

import type { OsmFeature } from './osm-features'

interface LL { lat: number; lon: number }
interface P2 { x: number; y: number }

export interface RawElement {
  type: string
  id: number
  tags?: Record<string, string>
  lat?: number
  lon?: number
  geometry?: ReadonlyArray<LL | null>
  members?: ReadonlyArray<{ role: string; geometry?: ReadonlyArray<LL | null> }>
}

/** What a way of a car park adds to its vertical tags. */
export interface CarParkWay {
  /** Clear height over the floor, metres. */
  headroomM: number
  /** Which ends come out inside a building: a door stands there, not a mouth. */
  door?: [boolean, boolean]
  /** The open way that leads down to it from the street. */
  ramp?: boolean
  /** Of a bore: metres of drive before each end where a ramp may lie (parking-seat). */
  runM?: [number | null, number | null]
  /** Anybody may drive in, as far as the map says: a private one has its door down. */
  open?: boolean
  /** Of a ramp: one way, and that way is out. */
  leaves?: boolean
}

export interface ParkingBore { id: string; points: LL[]; headroomM: number; oneway: boolean; open: boolean }

export interface ParkingDoor {
  id: string
  at: LL
  /** Compass degrees the door looks out to. */
  outDeg: number
  widthM: number
  heightM: number
  /** Metres from the door to the roadway end of its drive, 0 when nobody mapped one. */
  driveM: number
  /** Anybody may drive in, as far as the map says. */
  open: boolean
  /** Only the sign: the way passes by and nobody mapped the ramp. */
  sign?: boolean
}

export interface ParkingAccess {
  ways: Map<number, CarParkWay>
  bores: ParkingBore[]
  doors: ParkingDoor[]
}

/** Clear height of a car park when nobody says, metres: the usual sign reads 2.0 to 2.2. */
export const CAR_HEADROOM_M = 2.3
/** The slab and what is laid on it, over a car park, metres. */
export const CAR_ROOF_M = 0.45
/** A ramp shorter than this cannot get down under a street, metres. */
const RAMP_MIN_M = 13
/** A stub of tunnel past an entrance nobody mapped any further, metres. */
const STUB_M = 20
/** This near a facade an entrance is a door in it, metres. */
const AT_FACADE_M = 2.5
/** A drive that stops this short of the wall it points at goes on to a door in it, metres. */
const WALL_AHEAD_M = 7
/** How far back up its drive the facade of an entrance inside a building may be, metres. */
const DRIVE_BACK_M = 45

const key = (p: LL): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
const good = (p: LL | null | undefined): p is LL => !!p && Number.isFinite(p.lat) && Number.isFinite(p.lon)
const yes = (v: string | undefined): boolean => v !== undefined && v !== 'no'

/** Is the way under something for cars, whatever tag says so? */
function sunk(t: Record<string, string>): boolean {
  if (t['tunnel'] === 'building_passage') return false
  return yes(t['tunnel']) || t['location'] === 'underground' || Number.parseInt(t['layer'] ?? '0', 10) < 0
}

/** `maxheight` in metres, or null for the many values that are words. */
function maxHeightM(t: Record<string, string>): number | null {
  const v = Number.parseFloat((t['maxheight'] ?? '').replace(',', '.'))
  return Number.isFinite(v) && v >= 1.6 && v <= 5 ? v : null
}

/** An entrance for people only has no ramp and no garage door. */
const onFoot = (t: Record<string, string>): boolean =>
  t['access'] === 'foot' || t['motor_vehicle'] === 'no' || (t['foot'] === 'yes' && !t['maxheight'] && !!t['building'])

/** `access=private` is a shutter; nothing said at a named or paying one is a public car park. */
const isOpen = (t: Record<string, string>): boolean =>
  /^(yes|customers|permissive|public)$/.test(t['access'] ?? '') || (!t['access'] && (!!t['name'] || yes(t['fee']) || !!t['maxheight']))

interface Way { el: RawElement; t: Record<string, string>; pts: LL[]; sunk: boolean; dropped: boolean }
interface Ring { pts: P2[]; x0: number; y0: number; x1: number; y1: number }

export function resolveParkingAccess(elements: ReadonlyArray<unknown>): ParkingAccess {
  const out: ParkingAccess = { ways: new Map(), bores: [], doors: [] }
  const ways: Way[] = [], entrances: Array<{ el: RawElement; at: LL; t: Record<string, string> }> = []
  const seen = new Set<string>(), walked: LL[] = []
  const buildings: RawElement[] = [], yards: RawElement[] = []
  for (const raw of elements) {
    const el = raw as RawElement, t = el?.tags
    if (!t || seen.has(`${el.type}${el.id}`)) continue
    if (t['building'] && t['building'] !== 'no' && el.type !== 'node') buildings.push(el)
    if (el.type === 'way' && t['amenity'] === 'parking' && /^(|surface|street_side|lane)$/.test(t['parking'] ?? '') && !t['building'] && Number.parseInt(t['layer'] ?? '0', 10) >= 0) yards.push(el)
    if (el.type === 'node' && t['amenity'] === 'parking_entrance' && good(el as LL)) {
      seen.add(`node${el.id}`)
      if (!onFoot(t)) entrances.push({ el, at: { lat: el.lat!, lon: el.lon! }, t })
    } else if (el.type === 'way' && /^(steps|footway|corridor|path|elevator)$/.test(t['highway'] ?? '') && el.geometry) {
      seen.add(`way${el.id}`)
      for (const p of el.geometry) if (good(p)) walked.push(p)
    } else if (el.type === 'way' && t['highway'] === 'service' && el.geometry) {
      seen.add(`way${el.id}`)
      const pts = el.geometry.filter(good)
      if (pts.length >= 2) ways.push({ el, t, pts, sunk: sunk(t), dropped: t['indoor'] === 'yes' })
    }
  }
  if (!ways.length && !entrances.length) return out

  const o = entrances[0]?.at ?? ways[0].pts[0], kx = 111_320 * Math.cos((o.lat * Math.PI) / 180), ky = 111_132
  const m = (p: LL): P2 => ({ x: (p.lon - o.lon) * kx, y: (p.lat - o.lat) * ky })
  const ll = (p: P2): LL => ({ lat: o.lat + p.y / ky, lon: o.lon + p.x / kx })

  const at = new Map<string, Array<{ w: Way; i: number }>>()
  for (const w of ways) w.pts.forEach((p, i) => {
    const k = key(p), l = at.get(k)
    if (l) l.push({ w, i }); else at.set(k, [{ w, i }])
  })
  // An entrance that only stairs and footways reach is one for people.
  const pathOnly = new Set(walked.map(key).filter((k) => !at.has(k)))
  const entranceAt = new Map(entrances.map((e) => [key(e.at), e]))

  // ── Which tunnels are a car park's ─────────────────────────────────────────
  // Said by the way (`parking_aisle`), by an entrance on it, or by what it joins:
  // the tag is on one piece of a ramp and the next piece is plain `service`.
  const queue: Way[] = []
  const claim = (w: Way): void => {
    if (!w.sunk || out.ways.has(w.el.id)) return
    out.ways.set(w.el.id, { headroomM: Math.max(2.1, (maxHeightM(w.t) ?? CAR_HEADROOM_M - 0.1) + 0.1) })
    queue.push(w)
  }
  for (const w of ways) if (w.t['service'] === 'parking_aisle' || (maxHeightM(w.t) ?? 9) < 2.6) claim(w)
  for (const k of entranceAt.keys()) for (const { w } of at.get(k) ?? []) claim(w)
  while (queue.length) for (const p of queue.pop()!.pts) for (const { w } of at.get(key(p)) ?? []) claim(w)

  // ── Facades ────────────────────────────────────────────────────────────────
  const rings: Ring[] = []
  const wanted = [...entrances.map((e) => m(e.at)), ...ways.filter((w) => out.ways.has(w.el.id)).flatMap((w) => [m(w.pts[0]), m(w.pts[w.pts.length - 1])])]
  if (!wanted.length) return out
  const addRing = (g: ReadonlyArray<LL | null> | undefined): void => {
    const pts = (g ?? []).filter(good).map(m)
    if (pts.length < 4) return
    const r: Ring = { pts, x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }
    for (const p of pts) { r.x0 = Math.min(r.x0, p.x); r.x1 = Math.max(r.x1, p.x); r.y0 = Math.min(r.y0, p.y); r.y1 = Math.max(r.y1, p.y) }
    if (wanted.some((p) => p.x > r.x0 - DRIVE_BACK_M && p.x < r.x1 + DRIVE_BACK_M && p.y > r.y0 - DRIVE_BACK_M && p.y < r.y1 + DRIVE_BACK_M)) rings.push(r)
  }
  for (const b of buildings) {
    // A canopy has no facade, and an underground volume has none either.
    if (b.tags!['building'] === 'roof' || b.tags!['location'] === 'underground' || Number.parseInt(b.tags!['layer'] ?? '0', 10) < 0) continue
    if (b.type === 'way') addRing(b.geometry)
    // The members of a relation join end to end; one that is not closed is closed by the next.
    else addRing(chain((b.members ?? []).filter((x) => x.role === 'outer').map((x) => (x.geometry ?? []).filter(good))))
  }
  const holder = (p: P2): Ring | null => rings.find((r) => p.x > r.x0 && p.x < r.x1 && p.y > r.y0 && p.y < r.y1 && inside(p, r.pts)) ?? null
  /** Nearest point of a facade within `d` metres. */
  const facade = (p: P2, d: number, dir?: P2): { p: P2; n: P2; len: number; s: number } | null => {
    let best: { p: P2; n: P2; len: number; s: number } | null = null, bd = d
    for (const r of rings) {
      if (p.x < r.x0 - d || p.x > r.x1 + d || p.y < r.y0 - d || p.y > r.y1 + d) continue
      for (let i = 1; i < r.pts.length; i++) {
        const a = r.pts[i - 1], b = r.pts[i], len = Math.hypot(b.x - a.x, b.y - a.y)
        if (len < 2.4) continue
        const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, s = Math.max(0, Math.min(len, (p.x - a.x) * u.x + (p.y - a.y) * u.y))
        const q = { x: a.x + u.x * s, y: a.y + u.y * s }, off = Math.hypot(p.x - q.x, p.y - q.y)
        let n = { x: -u.y, y: u.x }
        if (inside({ x: (a.x + b.x) / 2 + n.x * 0.3, y: (a.y + b.y) / 2 + n.y * 0.3 }, r.pts)) n = { x: u.y, y: -u.x }
        // The wall a car drives through, not the party wall it runs along.
        if (dir && Math.abs(dir.x * n.x + dir.y * n.y) < 0.45) continue
        if (off < bd) { bd = off; best = { p: q, n, len, s } }
      }
    }
    return best
  }
  const taken: P2[] = []
  const door = (id: string, f: { p: P2; n: P2; len: number; s: number }, t: Record<string, string>, oneway: boolean, driveM: number): void => {
    // A wall between two houses has nobody to look out to.
    if (holder({ x: f.p.x + f.n.x * 1.2, y: f.p.y + f.n.y * 1.2 })) return
    if (taken.some((q) => Math.hypot(q.x - f.p.x, q.y - f.p.y) < 3.2)) return
    const widthM = Math.min(oneway ? 3 : 4.2, f.len - 0.5), half = widthM / 2 + 0.2, u = { x: -f.n.y, y: f.n.x }
    // Clear of the corner of the wall, whichever way that runs.
    const slide = f.s < half ? half - f.s : f.s > f.len - half ? f.len - half - f.s : 0
    const p = [1, -1].map((k) => ({ x: f.p.x + u.x * slide * k, y: f.p.y + u.y * slide * k }))
      .find((q) => !slide || facade(q, 0.2)) ?? f.p
    taken.push(p)
    out.doors.push({
      id, at: ll(p), outDeg: ((Math.atan2(f.n.x, f.n.y) * 180) / Math.PI + 360) % 360,
      widthM, heightM: Math.min(2.7, (maxHeightM(t) ?? CAR_HEADROOM_M - 0.1) + 0.25), driveM,
      open: isOpen(t),
    })
  }

  // ── Every node where a drive goes down ─────────────────────────────────────
  const oneway = (w: Way): boolean => yes(w.t['oneway'])
  /** An entrance that opens a car park in the open air: its barrier, not a way down. */
  const lots = yards.map((y) => (y.geometry ?? []).filter(good).map(m)).filter((r) => r.length > 3)
  const ofYard = (e: { t: Record<string, string> }, p: P2): boolean =>
    e.t['parking'] === 'surface' || (e.t['parking'] !== 'underground' && (yes(e.t['barrier']) || lots.some((r) => inside(p, r) || toRing(p, r) < 3)))
  const done = new Set<string>()
  const nodes = new Set<string>(entranceAt.keys())
  for (const w of ways) if (w.sunk && out.ways.has(w.el.id)) for (const p of [w.pts[0], w.pts[w.pts.length - 1]]) nodes.add(key(p))
  for (const k of nodes) {
    const all = at.get(k) ?? [], entrance = entranceAt.get(k)
    const down = all.filter((j) => j.w.sunk && out.ways.has(j.w.el.id))
    /** The drives that come to the node on the surface, each run away from it. */
    const arms = all.filter((j) => !j.w.sunk && !j.w.dropped).flatMap((j) => [
      ...(j.i > 0 ? [{ w: j.w, line: j.w.pts.slice(0, j.i + 1).reverse().map(m), last: true }] : []),
      ...(j.i < j.w.pts.length - 1 ? [{ w: j.w, line: j.w.pts.slice(j.i).map(m), last: false }] : [])])
      .filter((a) => along(a.line) > 0.5)
    // A surface way that passes by the entrance is seen to below, with the lone ones.
    if (!arms.length) continue
    const node = all[0].w.pts[all[0].i], here = m(node)
    const dirOf = (line: P2[]): P2 => {
      const next = line.find((p) => Math.hypot(p.x - here.x, p.y - here.y) > 0.5)!, l = Math.hypot(here.x - next.x, here.y - next.y)
      return { x: (here.x - next.x) / l, y: (here.y - next.y) / l }
    }
    // The lanes in and out that meet at it come from the same side; one that goes by does not.
    const into = arms.map((a) => dirOf(a.line)), sum = into.reduce((s, d) => ({ x: s.x + d.x, y: s.y + d.y }), { x: 0, y: 0 }), len = Math.hypot(sum.x, sum.y)
    if (!down.length && arms.length > 1 && into.some((d) => d.x * sum.x + d.y * sum.y < 0.6 * len || len < 0.5)) continue
    // The way under it is a few metres long and comes up again: a passage.
    const passage = down.length > 0 && down.every((j) => along(j.w.pts.map(m)) < 12 && upAgain(j, k))
    done.add(k)
    const id = entrance ? `n${entrance.el.id}` : `w${arms[0].w.el.id}${arms[0].last ? 'b' : 'a'}`
    const held = holder(here)
    const found = arms.map((a) => {
      const line = a.line, length = along(line), dir = dirOf(line)
      // In a building, or at the wall of one: the descent is behind a door.
      let wall = facade(here, AT_FACADE_M, dir), back = 0
      if (!wall && held) {
        for (let i = 1; i < line.length && !wall && back < DRIVE_BACK_M; i++) {
          const p0 = line[i - 1], p1 = line[i], n = Math.max(1, Math.ceil(Math.hypot(p1.x - p0.x, p1.y - p0.y))), step = Math.hypot(p1.x - p0.x, p1.y - p0.y) / n
          for (let q = 1; q <= n && !wall; q++) {
            const p = { x: p0.x + (p1.x - p0.x) * q / n, y: p0.y + (p1.y - p0.y) * q / n }
            back += step
            if (!holder(p)) wall = facade(p, 1.6, { x: (p0.x - p1.x) / (step * n), y: (p0.y - p1.y) / (step * n) })
          }
        }
      }
      return { ...a, wall, length, dir, back }
    })
    // Untagged in the open, with nothing under it: what the tag stands for is a
    // car park under the ground or in decks, unless it is the gate of a yard.
    const kind = entrance?.t['parking']
    const goesDown = down.length > 0 || kind === 'underground' || (!kind && !!entrance && !ofYard(entrance, here))
    const one = found[0]
    // The drive stops short of the wall it points at: the door is there.
    if (!held && !down.length && !one.wall && entrance && !ofYard(entrance, here)) {
      const reach = goesDown && one.length >= RAMP_MIN_M ? AT_FACADE_M + 1 : WALL_AHEAD_M
      for (let s = 1; s <= reach && !one.wall; s += 0.5) one.wall = facade({ x: here.x + one.dir.x * s, y: here.y + one.dir.y * s }, 0.6, one.dir)
    }
    if (held || passage || found.some((a) => a.wall)) {
      let n = 0
      for (const a of found) if (a.wall) door(n++ ? `${id}-${n}` : id, a.wall, entrance?.t ?? a.w.t, oneway(a.w), Math.max(0, a.length - a.back))
      for (const j of down) {
        const c = out.ways.get(j.w.el.id)!
        c.door = [(c.door?.[0] ?? false) || j.i === 0, (c.door?.[1] ?? false) || j.i === j.w.pts.length - 1]
      }
      continue
    }
    if (!goesDown) continue
    const headroomM = (down[0] && out.ways.get(down[0].w.el.id)?.headroomM) ?? Math.max(2.1, (maxHeightM(entrance?.t ?? {}) ?? CAR_HEADROOM_M - 0.1) + 0.1)
    const open = isOpen(entrance?.t ?? one.w.t)
    for (const a of found) out.ways.set(a.w.el.id, { headroomM, ramp: true, ...(oneway(a.w) && !a.last ? { leaves: true } : {}) })
    if (open) for (const j of down) out.ways.get(j.w.el.id)!.open = true
    if (down.some((j) => !j.w.dropped)) continue
    // Nothing goes on that will be drawn: a stub of bore to end the ramp in.
    const j = down[0], path = j ? clip((j.i === 0 ? j.w.pts : [...j.w.pts].reverse()).map(m), STUB_M) : []
    const pts = path.length >= 2 ? path : [here, { x: here.x + (sum.x / len) * STUB_M, y: here.y + (sum.y / len) * STUB_M }]
    out.bores.push({ id: `${id}#ramp`, points: [node, ...pts.slice(1).map(ll)], oneway: oneway(one.w), headroomM, open })
  }
  /** Does the other end of a covered piece come out on the surface as well? */
  function upAgain(j: { w: Way; i: number }, from: string): boolean {
    const other = [j.w.pts[0], j.w.pts[j.w.pts.length - 1]].map(key).find((k) => k !== from)
    return !!other && (at.get(other) ?? []).some((o) => !o.w.sunk && !o.w.dropped)
  }
  // ── Tunnels that surface at a door with no drive mapped, and lone entrances ─
  for (const e of entrances) {
    const k = key(e.at)
    if (done.has(k)) continue
    const p = m(e.at), on = at.get(k) ?? []
    // On a way that goes on at the surface: the barrier of a yard, not a way down.
    const seg = on[0]
    let dir: P2 | undefined
    if (seg) {
      const q = m(seg.w.pts[Math.max(0, seg.i - 1)]), r = m(seg.w.pts[Math.min(seg.w.pts.length - 1, seg.i + 1)]), l = Math.hypot(r.x - q.x, r.y - q.y) || 1
      dir = { x: (r.x - q.x) / l, y: (r.y - q.y) / l }
    }
    // A way that only passes under a building there is not a way in.
    const wall = facade(p, seg ? AT_FACADE_M : 6, dir) ?? (seg && !dir ? null : facade(p, 1, undefined))
    if (wall) { door(`n${e.el.id}`, wall, e.t, seg ? oneway(seg.w) : false, 0); continue }
    // The way passes by, or there is none: the ramp is not on the map. Only its sign.
    if (e.t['parking'] !== 'underground' || holder(p) || on.some((j) => j.w.sunk || j.w.dropped) || pathOnly.has(k)) continue
    const n = seg ? { x: dir!.y, y: -dir!.x } : { x: 0, y: -1 }
    out.doors.push({ id: `n${e.el.id}`, at: ll(p), outDeg: ((Math.atan2(seg ? -dir!.x : n.x, seg ? -dir!.y : n.y) * 180) / Math.PI + 360) % 360, widthM: 3.4, heightM: 2.4, driveM: 0, open: isOpen(e.t), sign: true })
  }
  return out
}

/**
 * What of it the map did not have as a way or an object of its own: the bores a
 * ramp ends in, and the doors. Heights are `estimated`, like everything here.
 */
export function parkingAccessFeatures(p: ParkingAccess): OsmFeature[] {
  const height = { heightM: 0, minHeightM: 0, estimated: true }, plain = { roofShape: 'flat', roofHeightM: 0 } as const
  return [
    ...p.bores.map((b): OsmFeature => ({
      id: b.id, kind: 'road', ring: b.points, height, widthM: 4, functional: 'road',
      style: { ...plain, roadClass: 'vehicular', highway: 'service', oneway: b.oneway || undefined },
      vertical: { structure: 'tunnel', layer: -1, eleM: null, minHeightM: null, heightM: null, overWater: false, carPark: { headroomM: b.headroomM, ...(b.open ? { open: true } : {}) } },
    })),
    ...p.doors.map((d): OsmFeature => ({
      id: `${d.id}#door`, kind: 'furniture', point: d.at, height,
      style: { ...plain, furniture: 'garage_door', garageDoor: { outDeg: d.outDeg, widthM: d.widthM, heightM: d.heightM, open: d.open, ...(d.sign ? { form: 'sign' as const } : {}) } },
    })),
  ]
}

const along = (line: ReadonlyArray<P2>): number => line.reduce((s, p, i) => s + (i ? Math.hypot(p.x - line[i - 1].x, p.y - line[i - 1].y) : 0), 0)

function toRing(p: P2, ring: ReadonlyArray<P2>): number {
  let d = Infinity
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], dx = b.x - a.x, dy = b.y - a.y
    const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    d = Math.min(d, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return d
}

/** The first `len` metres of a line. */
function clip(line: P2[], len: number): P2[] {
  const out = [line[0]]
  let s = 0
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], d = Math.hypot(b.x - a.x, b.y - a.y)
    if (s + d >= len) { const t = (len - s) / d; out.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t }); return out }
    out.push(b)
    s += d
  }
  return out
}

function chain(parts: LL[][]): LL[] {
  const left = parts.filter((p) => p.length >= 2), out = [...(left.shift() ?? [])]
  while (left.length && out.length) {
    const end = key(out[out.length - 1]), i = left.findIndex((p) => key(p[0]) === end || key(p[p.length - 1]) === end)
    if (i < 0) break
    const p = left.splice(i, 1)[0]
    out.push(...(key(p[0]) === end ? p : [...p].reverse()).slice(1))
  }
  return out
}

function inside(p: P2, ring: ReadonlyArray<P2>): boolean {
  let hit = false
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = ring[i], b = ring[j]
    if ((a.y > p.y) !== (b.y > p.y) && p.x < ((b.x - a.x) * (p.y - a.y)) / (b.y - a.y) + a.x) hit = !hit
  }
  return hit
}

/** How far a bore goes straight on before it turns, and how much of a turn asks for it. */
const STRAIGHT_IN_M = 7
const TURN_COS = 0.8

/**
 * A bore that turns away at the very foot of its ramp goes straight on first.
 *
 * The mouth faces along the bore, and mappers join the two at one node: at a
 * right angle the wall stood beside the ramp and its end was open to the sky.
 * The metres added are under the ground, where the line is a guess anyway.
 * Changes the rings in place, of the bores alone.
 */
export function straightenMouths(features: ReadonlyArray<OsmFeature>): number {
  const parks = features.filter((f) => f.kind === 'road' && f.vertical?.carPark && f.ring && f.ring.length >= 2)
  const under = (f: OsmFeature): boolean => f.vertical!.structure === 'tunnel'
  const key = (p: LL): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`
  /** Which way each open ramp points where it ends, metres east and north. */
  const feet = new Map<string, P2>()
  const dirOf = (a: LL, b: LL): P2 => {
    const x = (b.lon - a.lon) * 111_320 * Math.cos((a.lat * Math.PI) / 180), y = (b.lat - a.lat) * 111_132, l = Math.hypot(x, y) || 1
    return { x: x / l, y: y / l }
  }
  for (const f of parks) if (!under(f)) {
    const r = f.ring!, n = r.length - 1
    feet.set(key(r[0]), dirOf(r[1], r[0]))
    feet.set(key(r[n]), dirOf(r[n - 1], r[n]))
  }
  let made = 0
  for (const f of parks) if (under(f)) for (const end of [0, 1]) {
    const r = end ? [...f.ring!].reverse() : [...f.ring!], d = feet.get(key(r[0]))
    if (!d) continue
    const b = dirOf(r[0], r[1])
    if (d.x * b.x + d.y * b.y > TURN_COS) continue
    const on = { lat: r[0].lat + (d.y * STRAIGHT_IN_M) / 111_132, lon: r[0].lon + (d.x * STRAIGHT_IN_M) / (111_320 * Math.cos((r[0].lat * Math.PI) / 180)) }
    const bent = [r[0], on, ...r.slice(1)]
    f.ring = end ? bent.reverse() : bent
    made++
  }
  return made
}
