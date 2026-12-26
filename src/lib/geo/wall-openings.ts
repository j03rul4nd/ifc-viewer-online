// ─── wall-openings ────────────────────────────────────────────────────────────
// REAL HOLES IN THE WALLS: where a car park or a mapped shop opens in a facade.
//
// The walls of a district are one merged mesh whose windows are painted by its
// shader, and what stood in them was painted as well: a garage was a picture of
// a garage, flat from the side. Here the wall is cut round the opening, and the
// layer that owns it (parking-entrance-mesh, shop-fronts) builds what is behind:
// jambs, sill and lintel with a thickness, and the room.
//
// Both ask here for the same numbers, so that a hole and what fills it meet.
//
// PURE: metres in, metres out.

import type { OsmFeature } from './osm-features'

interface LL { lat: number; lon: number }
interface P2 { x: number; y: number }

export interface WallOpening {
  id: string
  /** On the wall, metres from the scene's origin. */
  at: P2
  /** Unit vector out of the wall. */
  n: P2
  halfM: number
  /** Sill and lintel, metres of the scene. */
  z0: number; z1: number
  /** A shop: it takes the place of the painted bay it is nearest to, as wide and high as that is. */
  fits?: boolean
  /** Stands against the wall and cuts nothing: a loading dock. */
  stands?: boolean
  /** Of one that was fitted: where the ground floor ends, metres of the scene. */
  floorM?: number
}

/** The painted bays of a wall, for what has to fit them: see facade-shader. */
export interface Bays { bayM: number; u0: number; footM: number; floorM: number }

/** A hole in one stretch of wall: metres along it, metres up. */
export interface Hole { id: string; u0: number; u1: number; z0: number; z1: number; /** Absent when the building cut it for itself. */ of?: WallOpening }

/** The pavement over the ground, metres: what a sill lies on. */
export const PAVEMENT_M = 0.3
/** A wall this far from where the map says the opening is, is still its wall, metres. */
const ON_WALL_M = 0.4
/** Least wall kept at the corner of a building, metres. */
const CORNER_M = 0.12
const CELL_M = 40

/** The sill of an opening: on the pavement before it, on a slope on its upper side. */
export function sillM(at: P2, n: P2, halfM: number, groundM: (p: P2) => number): number {
  let z = -Infinity
  for (const k of [-1, 0, 1]) z = Math.max(z, groundM({ x: at.x + n.x * 0.6 - n.y * halfM * k, y: at.y + n.y * 0.6 + n.x * halfM * k }))
  return z + PAVEMENT_M - 0.02
}

export function outOf(deg: number): P2 {
  const a = (deg * Math.PI) / 180
  return { x: Math.sin(a), y: Math.cos(a) }
}

/** The most shops of a scene that are built, those nearest to its middle. */
export const MOST_SHOPS = 180

/** The openings that go through a wall: not a roofed way in that stands by itself, nor a sign. */
export function wallOpenings(features: ReadonlyArray<OsmFeature>, toLocal: (p: LL) => P2, groundM: (p: P2) => number, focus?: P2 | null): WallOpening[] {
  const out: WallOpening[] = []
  let far = Infinity
  if (focus) {
    // A quarter with a thousand shops: the nearest are built, the rest stay painted.
    const d = features.filter((f) => f.style.shopFront && f.point).map((f) => { const p = toLocal(f.point!); return Math.hypot(p.x - focus.x, p.y - focus.y) }).sort((a, b) => a - b)
    far = d.length > MOST_SHOPS ? d[MOST_SHOPS] : Infinity
  }
  for (const f of features) {
    if (!f.point) continue
    const d = f.style.garageDoor ?? f.style.shopFront
    const form = f.style.garageDoor?.form ?? 'door'
    if (!d || (form !== 'door' && form !== 'dock')) continue
    const at = toLocal(f.point), n = outOf(d.outDeg)
    if (focus && f.style.shopFront && Math.hypot(at.x - focus.x, at.y - focus.y) >= far) continue
    const halfM = d.widthM / 2, z0 = sillM(at, n, halfM, groundM)
    out.push({ id: f.id, at, n, halfM, z0, z1: z0 + d.heightM, ...(f.style.shopFront ? { fits: true } : {}), ...(form === 'dock' ? { stands: true } : {}) })
  }
  return out
}

/** Which of them lie in the wall from `a` to `b`, whose outside is `n`. */
export function openingFinder(list: ReadonlyArray<WallOpening>): (a: P2, b: P2, n: P2, topM: number, bays?: Bays) => Hole[] {
  // One hole each: two walls in a line, or the walls of two houses, are both "the wall it lies in".
  const grid = new Map<string, WallOpening[]>(), used = new Set<string>()
  for (const o of list) {
    if (o.stands) continue
    const k = `${Math.floor(o.at.x / CELL_M)}:${Math.floor(o.at.y / CELL_M)}`, had = grid.get(k)
    if (had) had.push(o); else grid.set(k, [o])
  }
  return (a, b, n, topM, bays) => {
    if (!grid.size) return []
    const len = Math.hypot(b.x - a.x, b.y - a.y)
    if (len < 1.4) return []
    const u = { x: (b.x - a.x) / len, y: (b.y - a.y) / len }, out: Hole[] = [], fits: Array<{ o: WallOpening; s: number }> = []
    const x0 = Math.floor((Math.min(a.x, b.x) - 1) / CELL_M), x1 = Math.floor((Math.max(a.x, b.x) + 1) / CELL_M)
    const y0 = Math.floor((Math.min(a.y, b.y) - 1) / CELL_M), y1 = Math.floor((Math.max(a.y, b.y) + 1) / CELL_M)
    for (let x = x0; x <= x1; x++) for (let y = y0; y <= y1; y++) for (const o of grid.get(`${x}:${y}`) ?? []) {
      const dx = o.at.x - a.x, dy = o.at.y - a.y, s = dx * u.x + dy * u.y
      if (Math.abs(dx * u.y - dy * u.x) > ON_WALL_M || o.n.x * n.x + o.n.y * n.y < 0.96 || used.has(o.id)) continue
      if (o.fits) { if (s > 0 && s < len) fits.push({ o, s }); continue }
      if (s - o.halfM < CORNER_M || s + o.halfM > len - CORNER_M || o.z1 > topM - 0.3) continue
      out.push({ id: o.id, u0: s - o.halfM, u1: s + o.halfM, z0: o.z0, z1: o.z1, of: o })
    }
    // The shops after them, each in the bay before it or the next one that is free.
    if (fits.length && bays && bays.bayM > 2.4 && bays.floorM - bays.footM > 2.9) {
      const half = Math.min(bays.bayM / 2 - 0.26, 2.3), count = Math.ceil((bays.u0 + len) / bays.bayM)
      const free = (c: number): boolean => c - half > CORNER_M && c + half < len - CORNER_M && !out.some((h) => c - half < h.u1 + 0.2 && c + half > h.u0 - 0.2)
      for (const { o, s } of fits.sort((p, q) => p.s - q.s)) {
        const at = (j: number): number => (j + 0.5) * bays.bayM - bays.u0, j0 = Math.max(0, Math.min(count - 1, Math.round((s + bays.u0) / bays.bayM - 0.5)))
        const j = [j0, j0 + 1, j0 - 1].sort((p, q) => Math.abs(at(p) - s) - Math.abs(at(q) - s)).find((k) => free(at(k)))
        if (j === undefined) continue
        const c = at(j), z0 = Math.max(o.z0, bays.footM - 0.4), z1 = Math.min(z0 + 3.5, bays.floorM - (bays.floorM - bays.footM > 3.6 ? 0.95 : 0.5))
        if (z1 - z0 < 2.05 || z1 > topM - 0.3) continue
        out.push({ id: o.id, u0: c - half, u1: c + half, z0, z1, of: { ...o, at: { x: a.x + u.x * c, y: a.y + u.y * c }, n, halfM: half, z0, z1, floorM: bays.floorM } })
      }
    }
    out.sort((p, q) => p.u0 - q.u0)
    const kept = out.filter((h, i) => i === 0 || h.u0 > out[i - 1].u1 + 0.05)
    for (const h of kept) used.add(h.id)
    return kept
  }
}

/**
 * The painted bays a wall gives up to its holes, along it: a hole through half a
 * painted window left the other half standing, with its awning over the hole.
 * Metres from the start of the wall, joined where they meet; past its ends where the
 * bay goes on in the next piece of the same wall.
 */
export function bareBays(holes: ReadonlyArray<Hole>, bays: Pick<Bays, 'bayM' | 'u0'>): Array<[number, number]> {
  const out: Array<[number, number]> = []
  if (!(bays.bayM > 0)) return out
  for (const h of holes) {
    const from = Math.floor((bays.u0 + h.u0) / bays.bayM) * bays.bayM - bays.u0, to = Math.ceil((bays.u0 + h.u1) / bays.bayM) * bays.bayM - bays.u0
    const a = Math.min(from, h.u0), b = Math.max(to, h.u1), last = out[out.length - 1]
    if (last && a <= last[1] + 0.01) last[1] = Math.max(last[1], b)
    else out.push([a, b])
  }
  return out
}

export interface RingWall { at: P2; blind: boolean; u0: number; topM: number; bays?: Bays }

/**
 * The holes of a ring of walls and the bays they take, wall by wall. One face is
 * often several walls in a line, and a bay half in one and half in the next.
 */
export function ringOpenings(ring: ReadonlyArray<RingWall>, find: ReturnType<typeof openingFinder>): Array<{ holes: Hole[]; bare: Array<[number, number]> }> {
  const n = ring.length, len = ring.map((w, i) => Math.hypot(ring[(i + 1) % n].at.x - w.at.x, ring[(i + 1) % n].at.y - w.at.y))
  const out = ring.map((w, i): { holes: Hole[]; bare: Array<[number, number]> } => {
    const q = ring[(i + 1) % n].at
    return { holes: w.blind || len[i] === 0 ? [] : find(w.at, q, { x: (q.y - w.at.y) / len[i], y: -(q.x - w.at.x) / len[i] }, w.topM, w.bays), bare: [] }
  })
  const lay = (i: number, from: number, to: number): void => { const a = Math.max(0, from), b = Math.min(len[i], to); if (b - a > 1e-3) out[i].bare.push([a, b]) }
  out.forEach(({ holes }, i) => {
    if (!holes.length) return
    for (const [from, to] of bareBays(holes, ring[i].bays ?? { bayM: 0, u0: 0 })) {
      lay(i, from, to)
      const before = (i + n - 1) % n, after = (i + 1) % n
      if (from < 0 && Math.abs(ring[before].u0 + len[before] - ring[i].u0) < 0.01) lay(before, len[before] + from, len[before])
      if (to > len[i] && Math.abs(ring[i].u0 + len[i] - ring[after].u0) < 0.01) lay(after, 0, to - len[i])
    }
  })
  for (const o of out) o.bare.sort((a, b) => a[0] - b[0])
  return out
}

/** A rectangle of a wall: along it, up it, and 1 where the ground floor is bare wall. */
export type WallPiece = [u0: number, u1: number, z0: number, z1: number, bare: 0 | 1]

/** One rectangle of wall less its holes. The wall over them all stays one piece. */
export function wallPieces(lenM: number, z0: number, z1: number, holes: ReadonlyArray<Hole>, bare: ReadonlyArray<readonly [number, number]> = [], floorM = -Infinity): WallPiece[] {
  if (!holes.length && !bare.length) return [[0, lenM, z0, z1, 0]]
  const head = Math.min(z1, Math.max(floorM, ...holes.map((h) => h.z1))), out: WallPiece[] = [[0, lenM, head, z1, 0]]
  const cuts = [...new Set([0, lenM, ...bare.flat(), ...holes.flatMap((h) => [h.u0, h.u1])])].sort((a, b) => a - b)
  for (let i = 1; i < cuts.length; i++) {
    const a = cuts[i - 1], b = cuts[i], m = (a + b) / 2
    if (b - a < 1e-4) continue
    const plain = bare.some(([p, q]) => m > p && m < q) ? 1 : 0, h = holes.find((o) => m > o.u0 && m < o.u1)
    if (!h) { out.push([a, b, z0, head, plain]); continue }
    if (h.z0 > z0) out.push([a, b, z0, h.z0, plain])
    if (h.z1 < head) out.push([a, b, h.z1, head, plain])
  }
  return out.filter((r) => r[3] - r[2] > 1e-4)
}
