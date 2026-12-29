// ─── model-ground-mesh ────────────────────────────────────────────────────────
// The street opened where a model comes up to it, and only there.
//
// Same means as the openings of the roads (road-structures, `lidMesh`): nothing
// of the ground is cut. The model is drawn first, then a lid over the opening
// that writes depth and no colour, and whatever the city lays there fails its
// depth test: relief, map, paving, kerbs, grass, all of them at once and with
// the relief on or off. What this adds is the edge: a lining from the pavement
// down to what the model has there, a kerb where nothing of the model holds the
// edge, and earth behind the model instead of the sky.
//
// Everything is in WORLD metres, y up, like the pit of the cut view.

import * as THREE from 'three'
import { insideRing, type ModelGround } from './model-ground'
import type { Pt } from './footprint/project-footprint'
import { GROUND_LID, INTERIOR_ORDER, LID_ORDER, lidMesh } from './road-structures'

/** Drawn after the inside of the openings and before the lid that closes over them. */
export const MODEL_ORDER = (INTERIOR_ORDER + LID_ORDER) / 2
/** Top of the paving the city lays on its ground, plus a hair (metro-entrance-mesh). */
export const PAVING_M = 0.33
const KERB_W_M = 0.22
/** The lining stands this far behind the edge, or it fights the model's own wall for the same plane. */
const BEHIND_M = 0.05
const STEP_M = 2

type V3 = [number, number, number]
type Tone = [number, number, number]
const LINING: Tone = [0.5, 0.49, 0.47]
const KERB: Tone = [0.56, 0.545, 0.515]
const EARTH: Tone = [0.12, 0.1, 0.085]
const HILL: Tone = [0.3, 0.27, 0.15]
/** The side of the map's ground where it ends at the ground of a file: earth, and no kerb on a hillside. */
const SOIL: Tone = [0.36, 0.27, 0.18]
/**
 * The hillside is drawn again round an opening: close by in small triangles just under itself, and
 * out to the other side of a valley in large ones, deeper, or they would come out through it.
 */
const HILL_AGAIN = [{ reach: 45, step: 2, under: 0.25 }, { reach: 450, step: 14, under: 4 }] as const
/** Corners, middles of the sides and the middle: a small triangle is wider than the wall of a tube, not than the tube. */
const SAMPLES = [[0, 0], [1, 0], [0, 1], [0.5, 0], [0, 0.5], [0.5, 0.5], [1 / 3, 1 / 3]] as const
/** No tube of a road is lower than this over its carriageway. */
const BORE_M = 5
/** Only where the ground falls by more than this under the model. */
const HILL_FALL_M = 2

class Soup {
  pos: number[] = []; col: number[] = []
  constructor(readonly o: V3) {}
  quad(a: V3, b: V3, c: V3, d: V3, ta: Tone, tc: Tone = ta): void {
    for (const [p, t] of [[a, ta], [b, ta], [c, tc], [a, ta], [c, tc], [d, tc]] as const) {
      this.pos.push(p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]); this.col.push(...t)
    }
  }
  triangle(a: V3, b: V3, c: V3, tone: Tone): void {
    for (const p of [a, b, c]) { this.pos.push(p[0] - this.o[0], p[1] - this.o[1], p[2] - this.o[2]); this.col.push(...tone) }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3))
    g.computeVertexNormals()
    return g
  }
}

/** Points along a closed ring, no two farther apart than a step, corners kept. */
export function walked(ring: ReadonlyArray<Pt>, step = STEP_M): Pt[] {
  const out: Pt[] = []
  ring.forEach((a, i) => {
    const b = ring[(i + 1) % ring.length], n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / step))
    for (let k = 0; k < n; k++) out.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  })
  return out
}

/** Triangles of a ring with holes, none longer than two steps: a lid has to follow the hill. */
export function lidTriangles(outer: ReadonlyArray<Pt>, holes: ReadonlyArray<ReadonlyArray<Pt>>, step = STEP_M): Pt[][] {
  const v = (r: ReadonlyArray<Pt>): THREE.Vector2[] => walked(r, step).map((p) => new THREE.Vector2(p.x, p.y))
  const o = v(outer), h = holes.map(v), all: Pt[] = [...o, ...h.flat()]
  let faces: number[][]
  try { faces = THREE.ShapeUtils.triangulateShape(o, h) } catch { return [] }
  let list = faces.map((q) => q.map((i) => all[i]))
  // Halved by length alone, so two triangles that share an edge halve it alike.
  for (let pass = 0; pass < 7; pass++) {
    let cut = false
    const next: Pt[][] = []
    for (const t of list) {
      const mid = [0, 1, 2].map((i) => {
        const a = t[i], b = t[(i + 1) % 3]
        return Math.hypot(a.x - b.x, a.y - b.y) > step * 2 ? { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 } : null
      })
      const n = mid.filter(Boolean).length
      if (n === 0) { next.push(t); continue }
      cut = true
      if (n === 3) { next.push([t[0], mid[0]!, mid[2]!], [mid[0]!, t[1], mid[1]!], [mid[2]!, mid[1]!, t[2]], [mid[0]!, mid[1]!, mid[2]!]); continue }
      const poly: Pt[] = []
      for (let i = 0; i < 3; i++) { poly.push(t[i]); if (mid[i]) poly.push(mid[i]!) }
      // Fanned from a middle, or a corner between two of them would make a sliver.
      const at = poly.indexOf(mid.find(Boolean)!)
      for (let i = 1; i + 1 < poly.length; i++) next.push([poly[at], poly[(at + i) % poly.length], poly[(at + i + 1) % poly.length]])
    }
    list = next
    if (!cut || list.length > 40_000) break
  }
  return list
}

export interface ModelGroundMeshes {
  object: THREE.Group
  triangles: number
}

/** The street as it is drawn: read off its own surfaces (drawn-top), else the usual paving. */
const LID_OVER_M = 0.03
/** A second lid, for who looks up from a room under the hillside: the ground crossed it as a band. */
const UNDER_LID_M = 0.12

/** `groundAt` is the relief, world Y; `laidAt` the top of what is laid on it there. */
export function buildModelGround(
  grounds: ReadonlyArray<ModelGround>, groundAt: (x: number, z: number) => number, lit: boolean,
  laidAt: (x: number, z: number) => number | null = (x, z) => groundAt(x, z) + PAVING_M,
): ModelGroundMeshes | null {
  const topAt = (x: number, z: number): number => Math.max(laidAt(x, z) ?? -Infinity, groundAt(x, z) + 0.04)
  const with_ = grounds.filter((g) => g.rings.length > 0)
  if (with_.length === 0) return null
  const p0 = with_[0].rings[0].outer[0], o: V3 = [Math.round(p0.x), Math.round(groundAt(p0.x, p0.y)), Math.round(p0.y)]
  const lid: number[] = [], under: number[] = [], edge = new Soup(o), earth = new Soup(o), hill = new Soup(o)
  const known = new Map<string, number>()
  /**
   * Over every step of a kerb within a triangle of it, or the step sticks up through the lid in
   * shards. Steps are measured from the relief there: taking the highest point near by, the lid
   * of a hillside hung a metre over it, and hid what is behind the hill as well as the hill.
   */
  const lidAt = (x: number, z: number, reach: number): number => {
    const key = `${x.toFixed(3)},${z.toFixed(3)}`
    let y = known.get(key)
    if (y !== undefined) return y
    const here = groundAt(x, z)
    let step = topAt(x, z) - here, round = 0
    for (let k = 0; k < 16; k++) {
      const l = k % 2 ? reach : reach / 2, dx = Math.cos(k * Math.PI / 8) * l, dz = Math.sin(k * Math.PI / 8) * l, there = groundAt(x + dx, z + dz)
      step = Math.max(step, topAt(x + dx, z + dz) - there)
      // Over a brow a flat triangle would cut under the ground.
      if (k < 8) round = Math.max(round, here - (there + groundAt(x - dx, z - dz)) / 2)
    }
    known.set(key, y = here + step + round + LID_OVER_M)
    return y
  }
  for (const g of with_) {
    let opens = false
    for (const r of g.rings) {
      opens ||= r.zone === 'open'
      // Fine enough to follow the paving under it; a whole block's floor need not be.
      const step = Math.min(STEP_M, Math.max(0.5, Math.sqrt(r.areaM2 / 500)))
      for (const t of lidTriangles(r.outer, r.holes, step < STEP_M ? step / 2 : step)) {
        const up = (t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[1].y - t[0].y) * (t[2].x - t[0].x) < 0
        const over = up ? t : [t[0], t[2], t[1]]
        for (const p of over) lid.push(p.x - o[0], lidAt(p.x, p.y, step * 1.1) - o[1], p.y - o[2])
        for (const p of [over[0], over[2], over[1]]) under.push(p.x - o[0], groundAt(p.x, p.y) - UNDER_LID_M - o[1], p.y - o[2])
      }
      for (const ring of [r.outer, ...r.holes]) edges(g, ring, (p) => insideRing(p, r.outer) && !r.holes.some((h) => insideRing(p, h)), g.earth ? groundAt : topAt, edge, r.by === 'ramp')
    }
    if (opens) surround(g, groundAt, earth)
    if (opens || g.earth) beyond(g, with_, groundAt, hill)
  }
  const group = new THREE.Group()
  group.name = 'model-ground'
  const add = (s: Soup, name: string, m: THREE.Material): void => {
    if (s.pos.length === 0) return
    m.userData.subsurfaceOwned = true
    const mesh = new THREE.Mesh(s.geometry(), m)
    mesh.name = name; mesh.position.set(...o); mesh.renderOrder = INTERIOR_ORDER; mesh.raycast = () => {}
    group.add(mesh)
  }
  const day = (): THREE.Material => lit ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0 }) : new THREE.MeshBasicMaterial({ vertexColors: true })
  add(edge, 'model-ground-edge', day())
  add(hill, 'model-ground-hill', day())
  add(earth, 'model-ground-earth', new THREE.MeshBasicMaterial({ vertexColors: true }))
  // The city's own openings are switched by their name; the model's go with its view instead.
  for (const [at, name] of [[lid, `${GROUND_LID}-model`], [under, `${GROUND_LID}-under`]] as const) {
    const cover = lidMesh(new Float32Array(at), { x: 0, y: 0 })
    if (!cover) continue
    cover.name = name; cover.position.set(...o); (cover.material as THREE.Material).userData.subsurfaceOwned = true
    group.add(cover)
  }
  return { object: group, triangles: (lid.length + under.length + edge.pos.length + earth.pos.length + hill.pos.length) / 9 }
}

/** The edge of one opening: its lining, and a kerb where nothing of the model holds it. */
function edges(
  g: ModelGround, ring: ReadonlyArray<Pt>, inside: (p: Pt) => boolean, topAt: (x: number, z: number) => number, out: Soup, road = false,
): void {
  const pts = walked(ring, 1), lining = g.earth ? SOIL : LINING, kerb = g.earth ? SOIL : KERB
  const dir = pts.map((a, i) => { const b = pts[(i + 1) % pts.length], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; return { x: (b.x - a.x) / l, y: (b.y - a.y) / l, l } })
  // Outwards, a hand's breadth, whichever way the ring runs.
  const probe = dir.findIndex((d) => d.l > 0.1)
  if (probe < 0) return
  const pm = { x: (pts[probe].x + pts[(probe + 1) % pts.length].x) / 2, y: (pts[probe].y + pts[(probe + 1) % pts.length].y) / 2 }
  const side = inside({ x: pm.x + dir[probe].y * 0.05, y: pm.y - dir[probe].x * 0.05 }) ? -0.06 : 0.06
  /** Paving at a corner, that far outside it on both its sides. */
  const beyond = (j: number, off: number): number => {
    const e = dir[(j + pts.length - 1) % pts.length], f = dir[j], q = pts[j], s = off * Math.sign(side)
    return topAt(q.x + (e.y + f.y) * s, q.y - (e.x + f.x) * s)
  }
  // The paving beside it is what the edge has to meet, not what is over the hole.
  const tops = pts.map((q, j) => {
    const map = beyond(j, 0.06)
    if (!g.earth) return map
    // No higher than the lower of the two grounds, nor than the hillside drawn again behind it: over either it was a strip on the grass.
    const e = dir[(j + pts.length - 1) % pts.length], f = dir[j], s = -0.15 * Math.sign(side)
    return Math.min(map, Math.max(map - HILL_AGAIN[0].under, g.surfaceAt(q.x + (e.y + f.y) * s, q.y - (e.x + f.x) * s) ?? -Infinity))
  })
  // A kerb is laid level across, clear of the paving under all of its width.
  const rim = pts.map((_, j) => Math.max(tops[j], beyond(j, KERB_W_M / 2), beyond(j, KERB_W_M)) + 0.05)
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length], d = dir[i]
    if (d.l < 0.02) continue
    // Towards the opening, whichever way the ring runs.
    let n = { x: -d.y, y: d.x }
    const m = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
    if (!inside({ x: m.x + n.x * 0.05, y: m.y + n.y * 0.05 })) n = { x: -n.x, y: -n.y }
    const ya = tops[i], yb = tops[(i + 1) % pts.length], street = (ya + yb) / 2 - PAVING_M
    const own = g.surfaceAt(m.x + n.x * 0.3, m.y + n.y * 0.3)
    let beside = g.surfaceAt(m.x - n.x * 0.35, m.y - n.y * 0.35), closed = false
    // Of a road the model draws the sides itself: a wall, or the front of its tunnel, a step farther off than a stair's.
    if (road) for (let q = -0.65; q < 2.7; q += 0.4) { const y = (g.peakAt ?? g.surfaceAt)(m.x - n.x * q, m.y - n.y * q); if (y !== null && y > (own !== null && q > 0 ? own + 1 : street - 1) && (!closed || y > beside!)) { beside = y; closed = true } }
    // The model holds the ground there: anything of ours would hang before its wall, or across its mouth.
    if (closed) continue
    const solid = (off: number): boolean => g.solidAt(m.x + n.x * off, m.y + n.y * off)
    const held = solid(0.12) || solid(0.3) || solid(-0.1) || solid(-0.25)
    // Down to what the model has beside the opening, its roof as a rule. Only where it has nothing is
    // there earth to hold, all the way down: a wall there anywhere else hangs across the hall.
    const deep = beside !== null ? Math.max(beside - 0.05, street - 1.5) : held ? street - 0.3 : own !== null ? own - 0.25 : g.minY
    const foot = Math.min(street - 0.15, deep)
    const A = (y: number): V3 => [a.x, y, a.y], B = (y: number): V3 => [b.x, y, b.y]
    const face = (p: V3, q: V3, r: V3, s: V3, to: Pt, tone: Tone, deep: Tone): void => {
      const front = (q[0] - p[0]) * (s[1] - p[1]) // sign of the normal's z part, below
      const nx = -(q[2] - p[2]) * (s[1] - p[1]), nz = front
      if (nx * to.x + nz * to.y > 0) out.quad(p, q, r, s, tone, deep); else out.quad(q, p, s, r, tone, deep)
    }
    const dark = 1 - 0.55 * Math.min(1, (street - foot) / 7)
    const L = (q: Pt, along: number, y: number): V3 => [q.x + d.x * along - n.x * BEHIND_M, y, q.y + d.y * along - n.y * BEHIND_M]
    face(L(a, -BEHIND_M, ya), L(b, BEHIND_M, yb), L(b, BEHIND_M, foot), L(a, -BEHIND_M, foot), n, lining, lining.map((v) => v * dark) as Tone)
    // From outside, on ground lower than the paving, the edge is a kerb.
    const back = { x: -n.x, y: -n.y }
    face(A(ya), B(yb), B(yb - PAVING_M - 0.3), A(ya - PAVING_M - 0.3), back, kerb, kerb)
    if (g.earth || held || own === null || own > street - 0.5) continue
    // A kerb round the drop, its corners closed by running a width past each end.
    const w = KERB_W_M
    const p = (q: Pt, along: number, off: number, y: number): V3 => [q.x + d.x * along - n.x * off, y, q.y + d.y * along - n.y * off]
    const ea = i === 0 || Math.abs(d.x * dir[(i + pts.length - 1) % pts.length].x + d.y * dir[(i + pts.length - 1) % pts.length].y) < 0.9 ? -w : 0
    const eb = Math.abs(d.x * dir[(i + 1) % pts.length].x + d.y * dir[(i + 1) % pts.length].y) < 0.9 ? w : 0
    const za = rim[i], zb = rim[(i + 1) % pts.length]
    const T: V3[] = [p(a, ea, 0, za), p(b, eb, 0, zb), p(b, eb, w, zb), p(a, ea, w, za)]
    const upward = (T[1][2] - T[0][2]) * (T[3][0] - T[0][0]) - (T[1][0] - T[0][0]) * (T[3][2] - T[0][2]) > 0
    if (upward) out.quad(T[0], T[1], T[2], T[3], KERB); else out.quad(T[1], T[0], T[3], T[2], KERB)
    face(p(a, ea, 0, za), p(b, eb, 0, zb), p(b, eb, 0, yb - 0.02), p(a, ea, 0, ya - 0.02), n, KERB, KERB)
    face(p(a, ea, w, za), p(b, eb, w, zb), p(b, eb, w, yb - PAVING_M - 0.3), p(a, ea, w, ya - PAVING_M - 0.3), back, KERB, KERB)
  }
}

/**
 * The hillside round an opening, once more. Where the model takes the top off a brow, one looks
 * through under the lid and out behind it: there the lid hides the ground as well, and the sky
 * showed. This is drawn before the lid, a little under the ground, so elsewhere it is not seen.
 * Not in what another file opens, nor within any tube: behind its front the hill climbs from the
 * cutting to over the vault, and drawn again it stood in the mouth of a tunnel as a heap of earth.
 */
function beyond(g: ModelGround, all: ReadonlyArray<ModelGround>, groundAt: (x: number, z: number) => number, out: Soup): void {
  const c = { x: (g.box[0].x + g.box[2].x) / 2, y: (g.box[0].y + g.box[2].y) / 2 }
  const near = g.box.map((p) => groundAt(p.x, p.y))
  if (!g.earth && Math.max(...near) - Math.min(...near) < HILL_FALL_M) return
  let holes = g.rings.map((r) => r.outer)
  const tubes = all.filter((o) => o.boreRoadAt)
  /** What the other files open, and draw the hill round themselves. */
  const others = all.filter((o) => o !== g).flatMap((o) => o.rings.filter((r) => r.zone === 'open')).map(({ outer }) => ({
    outer, x0: Math.min(...outer.map((p) => p.x)), x1: Math.max(...outer.map((p) => p.x)), z0: Math.min(...outer.map((p) => p.y)), z1: Math.max(...outer.map((p) => p.y)),
  }))
  const taken = (x: number, y: number, z: number): boolean => {
    for (const o of others) if (x > o.x0 && x < o.x1 && z > o.z0 && z < o.z1 && insideRing({ x, y: z }, o.outer)) return true
    for (const o of tubes) { const road = o.boreRoadAt!(x, z); if (road !== null && y < Math.max(road + BORE_M, o.peakAt?.(x, z) ?? -Infinity)) return true }
    return false
  }
  for (const { reach, step, under } of HILL_AGAIN) {
    const wide = g.box.map((p) => { const l = Math.hypot(p.x - c.x, p.y - c.y) || 1, k = 1 + reach / l; return { x: c.x + (p.x - c.x) * k, y: c.y + (p.y - c.y) * k } })
    for (const t of lidTriangles(wide, holes, step)) {
      const up = (t[1].x - t[0].x) * (t[2].y - t[0].y) - (t[1].y - t[0].y) * (t[2].x - t[0].x) < 0
      const [a, b, d] = (up ? t : [t[0], t[2], t[1]]).map((p): V3 => [p.x, groundAt(p.x, p.y) - under, p.y])
      if (SAMPLES.some(([s, q]) => taken(a[0] + (b[0] - a[0]) * s + (d[0] - a[0]) * q, a[1] + (b[1] - a[1]) * s + (d[1] - a[1]) * q, a[2] + (b[2] - a[2]) * s + (d[2] - a[2]) * q))) continue
      out.triangle(a, b, d, HILL)
    }
    holes = [wide]
  }
}

/** Earth round the model: what an opening shows where the model has nothing. Seen from inside only. */
function surround(g: ModelGround, groundAt: (x: number, z: number) => number, out: Soup): void {
  const c = { x: (g.box[0].x + g.box[2].x) / 2, y: (g.box[0].y + g.box[2].y) / 2 }
  const box = g.box.map((p) => { const l = Math.hypot(p.x - c.x, p.y - c.y) || 1; return { x: p.x + ((p.x - c.x) / l) * 1.5, y: p.y + ((p.y - c.y) / l) * 1.5 } })
  const floor = g.minY - 0.4
  const pts = walked(box, 4)
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i], b = pts[(i + 1) % pts.length]
    let ya = Math.max(floor, groundAt(a.x, a.y) - 0.3), yb = Math.max(floor, groundAt(b.x, b.y) - 0.3)
    // The bank of a river is a step, not a slope: earth laid from one to the other stood out of the water.
    if (Math.abs(ya - yb) > 1) ya = yb = Math.min(ya, yb)
    const p: V3 = [a.x, ya, a.y], q: V3 = [b.x, yb, b.y], r: V3 = [b.x, floor, b.y], s: V3 = [a.x, floor, a.y]
    const nx = (b.y - a.y), nz = -(b.x - a.x), inward = nx * (c.x - a.x) + nz * (c.y - a.y) > 0
    if (inward) out.quad(p, q, r, s, EARTH); else out.quad(q, p, s, r, EARTH)
  }
  const [a, b, d, e] = box.map((p): V3 => [p.x, floor, p.y])
  const up = (b[2] - a[2]) * (e[0] - a[0]) - (b[0] - a[0]) * (e[2] - a[2]) > 0
  if (up) out.quad(a, b, d, e, EARTH); else out.quad(b, a, e, d, EARTH)
}
