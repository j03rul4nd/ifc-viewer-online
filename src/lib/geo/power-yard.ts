// ─── power-yard ───────────────────────────────────────────────────────────────
// An open substation: busbars on their insulators, the bays that hang from them (switch,
// breaker, current transformer, each three times over), the gantries where the lines come
// down, the transformers.
//
// The map has the outline, the voltage, sometimes each transformer, and never the bays. What
// is drawn is the usual double busbar of the voltage, laid along the yard, only where there is
// room between what IS mapped: buildings, roads, transformers. `userData.estimated` says so.
//
// `planYard` is pure and tested; metres in a local plane.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import { cage, strut } from './power-towers'
import { WireBuilder } from './power-wire'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { copies, metalPaint, type Placed } from './infra-kit'
import { variate } from './feature-variation'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

export interface P { x: number; y: number }
type C = readonly [number, number, number]

/** The usual yard of a voltage, metres. */
export interface YardClass { phaseM: number; bayM: number; depthM: number; busM: number; gantryM: number; /** Size of its apparatus against that of 220 kV. */ k: number }

export function yardClass(kv: number): YardClass {
  if (kv >= 330) return { phaseM: 5.5, bayM: 21, depthM: 62, busM: 9.4, gantryM: 21, k: 1.5 }
  if (kv >= 200) return { phaseM: 3.8, bayM: 14.5, depthM: 42, busM: 6.2, gantryM: 14.5, k: 1 }
  if (kv >= 100) return { phaseM: 2.5, bayM: 9.5, depthM: 29, busM: 5, gantryM: 11, k: 0.78 }
  if (kv >= 45) return { phaseM: 1.7, bayM: 6.8, depthM: 20, busM: 4.2, gantryM: 8.5, k: 0.62 }
  return { phaseM: 1.1, bayM: 4.4, depthM: 13, busM: 3.4, gantryM: 6, k: 0.48 }
}

export interface YardPlan {
  cls: YardClass
  /** Direction of the busbars. */
  yaw: number
  /** Apparatus, three to a bay; its +X looks out from the busbar. */
  switches: Array<P & { yaw: number }>
  breakers: Array<P & { yaw: number }>
  sensors: Array<P & { yaw: number }>
  gantries: Array<P & { yaw: number }>
  /** Insulators under the busbars. */
  posts: P[]
  tubes: Array<{ a: P; b: P }>
  /** From the gantry down through the apparatus to the bar, by plan position and height over the ground there. */
  drops: Array<Array<P & { h: number }>>
  transformers: Array<P & { yaw: number; guess: boolean }>
  masts: P[]
}

const inRing = (r: ReadonlyArray<P>, p: P): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > p.y) !== (r[j].y > p.y) && p.x < ((r[j].x - r[i].x) * (p.y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}
const edgeM = (r: ReadonlyArray<P>, p: P): number => {
  let best = Infinity
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const a = r[j], dx = r[i].x - a.x, dy = r[i].y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t))
  }
  return best
}

/** `blocked`: is there something mapped within this many metres of a place? `known`: transformers of the map. */
export function planYard(id: string, ring: ReadonlyArray<P>, kv: number | undefined, known: ReadonlyArray<P>, blocked: (p: P, clearM: number) => boolean): YardPlan | null {
  let area = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) area += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  area = Math.abs(area) / 2
  if (area < 120) return null
  // The tightest box round the outline gives the way everything is laid.
  let box = { a: 0, u0: 0, u1: 0, v0: 0, v1: 0, size: Infinity }
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const a = Math.atan2(ring[i].y - ring[j].y, ring[i].x - ring[j].x), c = Math.cos(a), s = Math.sin(a), us = ring.map((p) => p.x * c + p.y * s), vs = ring.map((p) => p.y * c - p.x * s)
    const b = { a, u0: Math.min(...us), u1: Math.max(...us), v0: Math.min(...vs), v1: Math.max(...vs), size: 0 }
    b.size = (b.u1 - b.u0) * (b.v1 - b.v0)
    if (b.size < box.size - 0.5) box = b
  }
  if (box.u1 - box.u0 < box.v1 - box.v0) box = { ...box, a: box.a + Math.PI / 2, u0: box.v0, u1: box.v1, v0: -box.u1, v1: -box.u0 }
  const c = Math.cos(box.a), s = Math.sin(box.a), at = (u: number, v: number): P => ({ x: u * c - v * s, y: u * s + v * c })
  const kvs = kv ?? (area > 6000 ? 132 : area > 1500 ? 66 : 20)
  // A yard its own voltage does not fit in feeds the next one down.
  let cls = yardClass(kvs)
  const wide = box.v1 - box.v0 - 6
  for (const v of [220, 132, 66, 20]) if (cls.depthM > wide && v < kvs) cls = yardClass(v)
  const out: YardPlan = { cls, yaw: box.a, switches: [], breakers: [], sensors: [], gantries: [], posts: [], tubes: [], drops: [], transformers: known.map((p) => ({ ...p, yaw: box.a, guess: false })), masts: [] }
  const size = 9 * cls.k
  const free = (p: P, clear: number): boolean => inRing(ring, p) && edgeM(ring, p) > clear + 1.5 && !blocked(p, clear) && !out.transformers.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < size * 0.75 + clear)
  if (known.length === 0) {
    // The usual two, at the end of the yard where nothing stands.
    for (const f of [0.3, 0.7]) for (const v of [box.v1 - size, box.v0 + size]) {
      const p = at(box.u0 + (box.u1 - box.u0) * f, v)
      if (out.transformers.length < (area > 2500 ? 2 : 1) && free(p, size * 0.6)) { out.transformers.push({ ...p, yaw: box.a, guess: true }); break }
    }
  }
  const strip = known.length === 0 && wide > cls.depthM + size * 1.6 ? size * 1.7 : 0
  const rows = Math.min(4, Math.floor((wide - strip) / cls.depthM))
  if (rows < 1) return out.transformers.length ? out : null
  const lane = (wide - strip) / rows
  for (let r = 0; r < rows; r++) {
    const mid = box.v0 + 3 + lane * (r + 0.5), first = box.u0 + 4 + cls.bayM / 2, bays = Math.max(0, Math.floor((box.u1 - box.u0 - 8) / cls.bayM)), shift = (box.u1 - box.u0 - 8 - bays * cls.bayM) / 2
    for (const side of [-1, 1]) {
      const bus = [0, 1, 2].map((j) => mid + side * (cls.depthM * 0.075 + j * cls.phaseM * 0.72)), step = cls.depthM * 0.5, face = box.a + (side * Math.PI) / 2
      const V = { gate: mid + side * (step * 0.60), breaker: mid + side * (step * 0.74), sensor: mid + side * (step * 0.86), gantry: mid + side * (step * 0.96) }
      let run: number[] = []
      const close = (): void => {
        if (run.length > 1) for (const v of bus) {
          out.tubes.push({ a: at(run[0] - cls.bayM * 0.5, v), b: at(run[run.length - 1] + cls.bayM * 0.5, v) })
          for (const u of [run[0] - cls.bayM * 0.5, ...run.map((q) => q + cls.bayM * 0.5)]) out.posts.push(at(u, v))
        }
        run = []
      }
      for (let i = 0; i < bays; i++) {
        const u = first + shift + i * cls.bayM
        if (![u - cls.bayM * 0.5, u, u + cls.bayM * 0.5].every((q) => free(at(q, bus[0]), 1) && free(at(q, bus[2]), 1))) { close(); continue }
        run.push(u)
        // Every yard keeps a bay or two for later.
        if (variate(`${id}:${r}:${side}:${i}`, 1) < 0.14) continue
        if (![V.gate, V.breaker, V.sensor, V.gantry].every((v) => [-1, 0, 1].every((j) => free(at(u + j * cls.phaseM, v), 0.8)))) continue
        out.gantries.push({ ...at(u, V.gantry), yaw: face })
        ;[-1, 0, 1].forEach((j, k) => {
          const q = u + j * cls.phaseM
          out.switches.push({ ...at(q, V.gate), yaw: face }); out.breakers.push({ ...at(q, V.breaker), yaw: face }); out.sensors.push({ ...at(q, V.sensor), yaw: face })
          const t = 5.9 * cls.k
          out.drops.push([{ ...at(q, V.gantry), h: cls.gantryM - 1.5 * cls.k }, { ...at(q, V.sensor), h: 5.55 * cls.k }, { ...at(q, V.breaker), h: t }, { ...at(q, V.gate), h: 5.2 * cls.k }, { ...at(q, bus[k]), h: cls.busM }])
        })
      }
      close()
    }
    for (const u of [box.u0 + 5, box.u1 - 5]) { const p = at(u, mid); if (free(p, 0.6)) out.masts.push(p) }
  }
  return out
}

const STEEL: C = [0.44, 0.46, 0.47], PORCELAIN: C = [0.15, 0.095, 0.075], GREY: C = [0.42, 0.44, 0.44], CAP: C = [0.50, 0.52, 0.53], PAD: C = [0.50, 0.49, 0.46], TANK: C = [0.36, 0.41, 0.40], FIN: C = [0.30, 0.35, 0.34]

/** A ribbed column of porcelain. */
function column(b: ShapeBuilder, x: number, y: number, r: number, z0: number, z1: number, ribs = 5, sides = 7): void {
  const rings: Array<[number, number]> = []
  for (let i = 0; i < ribs; i++) { const z = z0 + ((z1 - z0) * i) / ribs, d = (z1 - z0) / ribs; rings.push([r, z + d * 0.18], [r * 0.6, z + d * 0.95]) }
  b.round(x, y, [[r * 0.6, z0], ...rings], sides, PORCELAIN, CAP)
}
/** What an apparatus stands on: a post on its footing, 2.5 m high. */
function leg(b: ShapeBuilder, x: number, y: number, z = 2.5): void {
  b.box(x - 0.4, y - 0.4, -1.2, x + 0.4, y + 0.4, 0.12, PAD); b.box(x - 0.13, y - 0.13, 0.1, x + 0.13, y + 0.13, z, STEEL); b.box(x - 0.24, y - 0.24, z - 0.08, x + 0.24, y + 0.24, z, STEEL, true)
}
const switchShape = (): THREE.BufferGeometry => {
  const b = new ShapeBuilder()
  for (const x of [-1.1, 1.1]) { leg(b, x, 0); column(b, x, 0, 0.15, 2.6, 4.9) }
  return b.box(-1.3, -0.16, 2.45, 1.3, 0.16, 2.62, STEEL, true).beam([-1.35, 0, 5.02], [1.35, 0, 5.02], 0.1, CAP).geometry()
}
const breakerShape = (): THREE.BufferGeometry => {
  const b = new ShapeBuilder()
  leg(b, 0, 0); b.box(-0.35, 0.14, 0.9, 0.35, 0.65, 2.0, GREY, true); column(b, 0, 0, 0.17, 2.5, 5.0)
  b.box(-0.22, -0.2, 5.0, 0.22, 0.2, 5.45, CAP, true)
  for (const k of [-1, 1]) b.beam([k * 0.2, 0, 5.25], [k * 1.15, 0, 5.78], 0.26, PORCELAIN).beam([k * 1.15, 0, 5.78], [k * 1.32, 0, 5.87], 0.32, CAP)
  return b.geometry()
}
const sensorShape = (): THREE.BufferGeometry => {
  const b = new ShapeBuilder()
  leg(b, 0, 0); b.box(-0.3, -0.3, 2.5, 0.3, 0.3, 2.95, GREY); column(b, 0, 0, 0.2, 2.95, 4.75)
  b.round(0, 0, [[0.2, 4.75], [0.4, 4.85], [0.4, 5.35], [0.22, 5.5]], 8, CAP)
  return b.geometry()
}
/** For a bar at `h`: a frame of steel, then the insulator. */
const postShape = (h: number, k: number): THREE.BufferGeometry => { const b = new ShapeBuilder(), z = h - 2.3 * k; leg(b, 0, 0, z); column(b, 0, 0, 0.15 * Math.max(0.7, k), z, h - 0.06); return b.geometry() }
/** The beam along Y with a leg at each end; the lines come in along X. */
function gantryShape(c: YardClass): THREE.BufferGeometry {
  const b = new ShapeBuilder(), H = c.gantryM, y = c.bayM * 0.47, w = 0.24 + 0.012 * H, bar = 0.07 + 0.002 * H, z = H - w * 2
  for (const k of [-1, 1]) {
    b.box(-0.6, k * y - 0.6, -1.5, 0.6, k * y + 0.6, 0.2, PAD)
    cage(b, (q) => w * (1.35 - (0.35 * Math.max(0, q)) / H), 0, H, bar * 1.5, bar * 0.8, STEEL, 0, k * y)
    b.beam([0, k * y, H], [0, k * y, H * 1.13], 0.07, STEEL)
  }
  for (const x of [-w, w]) for (const q of [z - w, z + w]) strut(b, [x, -y, q], [x, y, q], bar * 1.4, STEEL)
  const n = Math.max(4, Math.round((2 * y) / (w * 3)))
  for (let i = 0; i < n; i++) {
    const a = -y + (2 * y * i) / n, e = -y + (2 * y * (i + 1)) / n, up = i % 2 ? 1 : -1
    for (const x of [-w, w]) strut(b, [x, a, z - w * up], [x, e, z + w * up], bar * 0.8, STEEL)
    for (const q of [z - w, z + w]) strut(b, [-w * up, a, q], [w * up, e, q], bar * 0.8, STEEL)
  }
  return b.geometry()
}
/** Tank, its fins, the oil drum above and the six bushings, in the pit that would hold its oil. Long side on X. */
export function transformerShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), L = 3.3, W = 1.35, H = 3.6
  b.box(-5.6, -4, -1.6, 5.6, 4, 0.12, PAD); b.box(-5.6, -4, 0.12, 5.6, -3.8, 0.4, PAD); b.box(-5.6, 3.8, 0.12, 5.6, 4, 0.4, PAD); b.box(-5.6, -3.8, 0.12, -5.4, 3.8, 0.4, PAD); b.box(5.4, -3.8, 0.12, 5.6, 3.8, 0.4, PAD)
  b.box(-L, -W, 0.55, L, W, H, TANK, true); b.box(-L - 0.12, -W - 0.12, H, L + 0.12, W + 0.12, H + 0.14, TANK, true)
  for (const y of [-0.8, 0.8]) b.box(-L, y - 0.18, 0.12, L, y + 0.18, 0.55, STEEL)
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) b.box(i * 0.95 - 0.05, s * W - 0.08, 0.6, i * 0.95 + 0.05, s * W + 0.08, H, FIN)
  // Radiators hung on both long sides, in three banks each, with their fans.
  for (const s of [-1, 1]) for (const x of [-2.2, 0, 2.2]) {
    for (let i = 0; i < 6; i++) { const q = x - 0.8 + i * 0.32; b.box(q, s > 0 ? W + 0.35 : -W - 1.5, 1.0, q + 0.12, s > 0 ? W + 1.5 : -W - 0.35, 3.4, FIN, true) }
    for (const z of [1.15, 3.2]) b.beam([x, s * W, z], [x, s * (W + 1.5), z], 0.16, TANK)
  }
  // Conservator across one end, on its frame.
  b.beam([-L + 0.2, -0.9, H], [-L + 0.2, -0.9, H + 1.5], 0.12, STEEL).beam([-L + 0.2, 0.9, H], [-L + 0.2, 0.9, H + 1.5], 0.12, STEEL)
  for (let i = 0; i < 10; i++) { const p = (j: number, y: number): C => [-L + 0.2 + 0.48 * Math.cos((j / 10) * 2 * Math.PI), y, H + 1.7 + 0.48 * Math.sin((j / 10) * 2 * Math.PI)]; b.quad(p(i + 1, -1.7), p(i, -1.7), p(i, 1.7), p(i + 1, 1.7), TANK); b.tri([-L + 0.2, 1.7, H + 1.7], p(i + 1, 1.7), p(i, 1.7), TANK); b.tri([-L + 0.2, -1.7, H + 1.7], p(i, -1.7), p(i + 1, -1.7), TANK) }
  for (const x of [-1.5, 0.4, 2.3]) {
    b.round(x, 0.75, [[0.3, H + 0.1], [0.26, H + 0.6]], 8, TANK); column(b, x, 0.75, 0.2, H + 0.6, H + 2.9, 7)
    b.round(x, -0.8, [[0.2, H + 0.1], [0.2, H + 0.35]], 8, TANK); column(b, x, -0.8, 0.14, H + 0.35, H + 1.5, 4)
  }
  b.box(L + 0.1, -0.7, 1, L + 0.5, 0.5, 2.6, GREY, true)
  return b.geometry()
}
const mastShape = (): THREE.BufferGeometry => new ShapeBuilder().round(0, 0, [[0.012, -0.05], [0.010, 0.5], [0.004, 0.86], [0.002, 1]], 7, STEEL).geometry()

export const ESTIMATED_YARD = 'The map has the outline of the substation, its voltage and at most its transformers: bays, busbars and heights are the usual ones of the voltage, not measured.'

export function* powerYardSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const mine = features.filter((f) => f.style.infra?.kind === 'substation' && f.ring && f.ring.length > 2)
  const units = features.filter((f) => f.style.infra?.kind === 'transformer')
  if (mine.length + units.length === 0) return null
  const L = localFrame(opts), Z = (p: P): number => { const z = L.groundM(p); return Number.isFinite(z) ? z : 0 }
  const place = (f: OsmFeature): P => { if (f.point) return L.toLocal(f.point); const r = f.ring!.map(L.toLocal); return { x: r.reduce((a, p) => a + p.x, 0) / r.length, y: r.reduce((a, p) => a + p.y, 0) / r.length } }
  const known = units.map((f) => ({ ...place(f), id: f.id, kv: f.style.infra!.kv }))
  const group = L.group('osm-substations'), paint = metalPaint('osm-power-yard', 0.55, 0.12), wires = new WireBuilder()
  group.userData.estimated = ESTIMATED_YARD
  const tubes: Placed[] = [], transformers: Placed[] = [], masts: Placed[] = [], used = new Set<string>()
  const sets = new Map<YardClass['busM'], { cls: YardClass; s: Placed[]; b: Placed[]; c: Placed[]; g: Placed[]; p: Placed[] }>()
  const solid = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length > 2).map((f) => f.ring!.map(L.toLocal))
  const roads = features.filter((f) => (f.kind === 'road' || f.kind === 'rail') && f.ring).map((f) => ({ r: f.ring!.map(L.toLocal), w: (f.widthM ?? 4) / 2 }))
  for (const f of mine) {
    yield
    const ring = f.ring!.map(L.toLocal), x0 = Math.min(...ring.map((p) => p.x)), x1 = Math.max(...ring.map((p) => p.x)), y0 = Math.min(...ring.map((p) => p.y)), y1 = Math.max(...ring.map((p) => p.y))
    if (Math.hypot((x0 + x1) / 2, (y0 + y1) / 2) > 1500) continue
    const meets = (r: ReadonlyArray<P>): boolean => Math.max(...r.map((p) => p.x)) > x0 && Math.min(...r.map((p) => p.x)) < x1 && Math.max(...r.map((p) => p.y)) > y0 && Math.min(...r.map((p) => p.y)) < y1
    const near = solid.filter(meets), ways = roads.filter((w) => meets(w.r))
    const plan = planYard(f.id, ring, f.style.infra!.kv, known.filter((p) => inRing(ring, p)), (p, clear) => L.excluded(p) || near.some((r) => inRing(r, p) || edgeM(r, p) < clear + 0.6) || ways.some((w) => w.r.some((b, i) => i > 0 && edgeM([w.r[i - 1], b], p) < w.w + clear)))
    if (!plan) continue
    for (const k of known) if (inRing(ring, k)) used.add(k.id)
    const c = plan.cls, k = c.k
    let set = sets.get(c.busM)
    if (!set) sets.set(c.busM, set = { cls: c, s: [], b: [], c: [], g: [], p: [] })
    for (const [list, to] of [[plan.switches, set.s], [plan.breakers, set.b], [plan.sensors, set.c]] as const) for (const p of list) to.push({ ...p, z: Z(p), sx: k })
    for (const p of plan.gantries) set.g.push({ ...p, z: Z(p) })
    // The bars are level: each run at the height its highest ground asks for, its posts as long as that needs.
    for (const t of plan.tubes) {
      const l = Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y), yaw = Math.atan2(t.b.y - t.a.y, t.b.x - t.a.x), za = Z(t.a) + c.busM, zb = Z(t.b) + c.busM
      tubes.push({ ...t.a, z: 0, yaw, sx: l, sy: 0.07 * Math.max(0.8, k), sz: 1, id: `${za}|${zb}` })
    }
    for (const p of plan.posts) set.p.push({ ...p, z: Z(p) })
    for (const d of plan.drops) for (let i = 1; i < d.length; i++) {
      const a = d[i - 1], b = d[i], za = Z(a) + a.h, zb = Z(b) + b.h
      const sag = i === 1 ? 0.4 * k : 0.12 * k
      wires.add([0, 0.25, 0.5, 0.75, 1].map((t) => [a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, za + (zb - za) * t - 4 * sag * t * (1 - t)] as const), 0.035, [0.14, 0.145, 0.15])
    }
    for (const t of plan.transformers) transformers.push({ x: t.x, y: t.y, z: Z(t), yaw: t.yaw, sx: k })
    for (const p of plan.masts) masts.push({ ...p, z: Z(p), sx: c.gantryM * 1.55 })
  }
  // Transformers of the map out of any yard: beside a power house.
  for (const u of known) if (!used.has(u.id) && !L.excluded(u) && Math.hypot(u.x, u.y) < 1500 && !solid.some((r) => inRing(r, u))) {
    let best = Infinity, yaw = 0
    for (const r of solid) for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const d = edgeM([r[j], r[i]], u); if (d < best) { best = d; yaw = Math.atan2(r[i].y - r[j].y, r[i].x - r[j].x) } }
    transformers.push({ x: u.x, y: u.y, z: Z(u), yaw, sx: u.kv ? yardClass(u.kv).k : 0.62 })
  }
  yield
  const add = (o: THREE.Object3D | null): void => { if (o) group.add(o) }
  for (const { cls, s, b, c, g, p } of sets.values()) {
    add(copies('yard-switches', switchShape(), s, paint)); add(copies('yard-breakers', breakerShape(), b, paint)); add(copies('yard-sensors', sensorShape(), c, paint))
    add(copies('yard-gantries', gantryShape(cls), g, paint)); add(copies('yard-posts', postShape(cls.busM, cls.k), p, paint))
    yield
  }
  if (tubes.length > 0) {
    const mesh = new THREE.InstancedMesh(new ShapeBuilder().beam([0, 0, 0], [1, 0, 0], 1, [0.56, 0.58, 0.59]).geometry(), paint, tubes.length), m = new THREE.Matrix4(), x = new THREE.Vector3(1, 0, 0), q = new THREE.Quaternion()
    mesh.name = 'osm-furniture-yard-bars'
    tubes.forEach((t, i) => { const [za, zb] = t.id!.split('|').map(Number), d = new THREE.Vector3(Math.cos(t.yaw!) * t.sx!, Math.sin(t.yaw!) * t.sx!, zb - za), l = d.length(); mesh.setMatrixAt(i, m.compose(new THREE.Vector3(t.x, t.y, za), q.setFromUnitVectors(x, d.normalize()), new THREE.Vector3(l, t.sy! * 2, t.sy! * 2))) })
    mesh.computeBoundingSphere(); add(mesh)
  }
  add(copies('yard-transformers', transformerShape(), transformers, paint)); add(copies('yard-masts', mastShape(), masts, paint)); add(wires.mesh('osm-power-wires'))
  return group.children.length ? group : null
}

/** Is a place inside a mapped yard? Lines end there on a gantry. */
export function yardTester(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P): (p: P) => boolean {
  const rings = features.filter((f) => f.style.infra?.kind === 'substation' && f.ring && f.ring.length > 2).map((f) => f.ring!.map(toLocal))
  return (p) => rings.some((r) => inRing(r, p))
}
