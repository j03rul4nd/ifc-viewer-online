// ─── power-lines ──────────────────────────────────────────────────────────────
// An overhead line as it hangs: a support at every point of the line, turned to it, and the
// conductors from arm to arm as the curve a cable takes under its own weight.
//
// What is data: where each support stands, which ones a line joins, and whatever the map says
// of voltage, number of wires, design and height. What is not: heights nobody tagged, how far
// apart the wires are, and how much they sag, always. All of that is the usual one of the
// voltage, raised where the wires would otherwise touch the ground or a roof, as the
// engineer who built the real one had to. `userData.estimated` says so: a clearance read off
// this is never a measured one.
//
// `planPowerLines` is pure and tested; `powerLineSteps` makes the meshes.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { OsmFeature } from './osm-features'
import type { Infra, TowerBody, TowerDesign } from './infra-tags'
import { insulatorShape, lineClass, supportOf, supportShape, usualDesign, type Hold, type LineClass, type Support } from './power-towers'
import { WireBuilder } from './power-wire'
import { guessedSpans, streetDirectionSteps } from './power-poles'
import { ShapeBuilder } from './port-shapes'
import { copies } from './infra-kit'
import { variate } from './feature-variation'
import type { Steps } from './steps'

type V = { x: number; y: number }
type P = [number, number, number]

/** Lines are drawn this far from the site: they come whole, for many kilometres. */
export const LINE_REACH_M = 1500
/** A bend past this is held by a strain tower. */
const STRAIN_BEND = Math.cos((14 * Math.PI) / 180)
/** An untagged support may be raised this much over the usual one of its class. */
const MOST_RAISED = 1.6

export interface PlannedSupport {
  id: string
  x: number; y: number
  groundZ: number
  /** Heading of its +X axis: along the line. */
  yaw: number
  /** The class shape is stretched by this to its height. */
  stretch: number
  heightM: number
  /** False only when the map gives the height. */
  estimated: boolean
  strain: boolean
  shape: Support
  cls: LineClass
  key: string
}

export interface PlannedWire { line: P[]; w: number }
export interface PlannedString { at: P; dir: P; lengthM: number }

export interface PowerPlan { supports: PlannedSupport[]; wires: PlannedWire[]; strings: PlannedString[]; spans: number }

export interface PowerGround {
  /** Scene height of the ground, metres. */
  groundZ: (x: number, y: number) => number
  /** Height of whatever is built at a place over the ground, or 0. */
  roofM?: (x: number, y: number) => number
  excluded?: (p: V) => boolean
  /** Inside a substation: the line ends on a gantry, not on a tower. */
  inYard?: (p: V) => boolean
  /** The street's direction, for a support no line reaches. */
  along?: (p: V) => V | null
}

interface Vertex {
  key: string; id: string; p: V; infra?: Infra; dirs: V[]; ends: number
  kv?: number; cables: number; minor: boolean; portal: boolean; planned?: PlannedSupport
}

const keyOf = (p: { lat: number; lon: number }): string => `${p.lat.toFixed(7)},${p.lon.toFixed(7)}`

/** A gantry's own class: low, and wide enough for the three phases. */
const gantryClass = (c: LineClass): LineClass => ({ ...c, heightM: c.heightM > 35 ? 17 : c.heightM > 26 ? 12 : 9, armM: c.armM * 0.62, gapM: 1.2 })

/** Where every support, wire and string goes. `where` picks the usual design of the country. */
export function planPowerLines(
  features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => V, g: PowerGround, where: { lat: number; lon: number },
): PowerPlan {
  const known = new Map<string, OsmFeature>()
  for (const f of features) if (f.point && (f.style.infra?.kind === 'support' || f.style.infra?.kind === 'portal')) known.set(keyOf(f.point), f)
  const at = new Map<string, Vertex>()
  const spans = new Map<string, { a: Vertex; b: Vertex; cables: number; kv?: number; minor: boolean }>()
  const vertex = (q: { lat: number; lon: number }): Vertex => {
    const key = keyOf(q)
    let v = at.get(key)
    if (!v) {
      const f = known.get(key), infra = f?.style.infra, p = toLocal(q)
      v = { key, id: f?.id ?? `line@${key}`, p, infra, dirs: [], ends: 0, cables: 0, minor: true, portal: infra?.kind === 'portal' || (g.inYard?.(p) ?? false), kv: infra?.kv }
      at.set(key, v)
    }
    return v
  }
  for (const f of features) {
    const line = f.style.infra
    if (line?.kind !== 'line' || !f.ring || f.ring.length < 2) continue
    const vs = f.ring.map(vertex)
    vs[0].ends++; vs[vs.length - 1].ends++
    for (let i = 1; i < vs.length; i++) {
      const a = vs[i - 1], b = vs[i]
      if (a === b || Math.min(Math.hypot(a.p.x, a.p.y), Math.hypot(b.p.x, b.p.y)) > LINE_REACH_M) continue
      const k = a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`, was = spans.get(k)
      // Two lines drawn on the same towers are two circuits of one.
      if (was) { was.cables = Math.min(12, was.cables + (line.cables ?? 3)); was.kv = Math.max(was.kv ?? 0, line.kv ?? 0) || undefined }
      else spans.set(k, { a, b, cables: line.cables ?? 0, kv: line.kv, minor: !!line.minor })
    }
  }
  for (const f of known.values()) {
    if (at.has(keyOf(f.point!)) || f.style.infra!.kind !== 'support') continue
    const v = vertex(f.point!)
    if (Math.hypot(v.p.x, v.p.y) < LINE_REACH_M) v.dirs.push(g.along?.(v.p) ?? { x: 1, y: 0 })
  }
  for (const s of spans.values()) {
    const l = Math.hypot(s.b.p.x - s.a.p.x, s.b.p.y - s.a.p.y) || 1, d = { x: (s.b.p.x - s.a.p.x) / l, y: (s.b.p.y - s.a.p.y) / l }
    s.a.dirs.push(d); s.b.dirs.push({ x: -d.x, y: -d.y })
    for (const v of [s.a, s.b]) { v.kv = Math.max(v.kv ?? 0, s.kv ?? 0) || undefined; v.cables = Math.max(v.cables, s.cables); if (!s.minor) v.minor = false }
  }

  const supports: PlannedSupport[] = []
  for (const v of at.values()) {
    if (v.dirs.length === 0 || g.excluded?.(v.p)) continue
    // Along the line: the axis nearest to all its directions, taken without their sign.
    let sx = 0, sy = 0
    for (const d of v.dirs) { sx += d.x * d.x - d.y * d.y; sy += 2 * d.x * d.y }
    const pole = v.infra?.minor || (v.minor && !v.infra)
    let yaw = Math.hypot(sx, sy) > 0.05 ? Math.atan2(sy, sx) / 2 : Math.atan2(v.dirs[0].y, v.dirs[0].x)
    // A corner stands across the angle it holds, not along one of its sides.
    if (v.dirs.length === 2 && v.dirs[0].x * v.dirs[1].x + v.dirs[0].y * v.dirs[1].y < 0) {
      yaw = Math.atan2(v.dirs[1].y - v.dirs[0].y, v.dirs[1].x - v.dirs[0].x)
    }
    const straight = v.dirs.length === 2 && v.dirs[0].x * v.dirs[1].x + v.dirs[0].y * v.dirs[1].y < -STRAIN_BEND
    const strain = !!v.infra?.strain || v.portal || !straight
    const cables = v.cables || (v.minor ? 3 : 0)
    let cls = lineClass(v.kv, pole && (v.kv ?? 20) < 45)
    if (pole && (v.kv ?? 0) >= 45) cls = { ...cls, heightM: cls.heightM * 0.72, armM: cls.armM * 0.7 }
    let design: TowerDesign, body: TowerBody
    if (v.portal) { cls = gantryClass(cls); design = 'h-frame'; body = v.infra?.body ?? 'lattice' }
    else {
      design = v.infra?.design ?? (pole && (v.kv ?? 20) < 45 ? 'pole' : usualDesign(cables || undefined, v.kv, where.lat, where.lon))
      if (design === 'pole' && cables > 3) design = 'one-level'
      // Six wires do not fit on a tower for three, whatever its tag.
      if (cables > 3 && (design === 'triangle' || design === 'delta')) design = 'barrel'
      body = v.infra?.body ?? (pole ? (poleMaterial(where)) : 'lattice')
      if (body === 'lattice' && design === 'pole') body = 'tube'
    }
    const shape = supportOf(design, body, cls, cables)
    const tagged = v.infra?.heightM
    const stretch = tagged ? Math.min(2.2, Math.max(0.45, tagged / cls.heightM)) : 0.95 + 0.1 * variate(v.id, 3)
    v.planned = {
      id: v.id, x: v.p.x, y: v.p.y, groundZ: g.groundZ(v.p.x, v.p.y), yaw, stretch, heightM: cls.heightM * stretch, estimated: !tagged, strain, shape, cls,
      key: `${design}:${body}:${cls.heightM.toFixed(1)}:${cls.armM.toFixed(1)}:${shape.holds.length}`,
    }
    supports.push(v.planned)
  }

  /** Where a hold of a support is, in the scene, for a wire that leaves towards `d`. */
  const place = (s: PlannedSupport, h: Hold, d: V, down: number): P => {
    const c = Math.cos(s.yaw), n = Math.sin(s.yaw), y = c * d.x + n * d.y >= 0 ? h.y : -h.y
    return [s.x - n * y, s.y + c * y, s.groundZ + h.z * s.stretch - down]
  }
  const list = [...spans.values()].filter((s) => s.a.planned && s.b.planned).map((s) => {
    const A = s.a.planned!, B = s.b.planned!, L = Math.hypot(B.x - A.x, B.y - A.y), cls = A.cls.catenaryM > B.cls.catenaryM ? A.cls : B.cls
    const n = Math.max(2, Math.min(24, Math.round(L / 18)))
    const free: number[] = []
    for (let i = 1; i < n; i++) { const t = i / n, x = A.x + (B.x - A.x) * t, y = A.y + (B.y - A.y) * t, roof = g.roofM?.(x, y) ?? 0; free.push(g.groundZ(x, y) + (roof > 0 ? roof + cls.clearRoofM : cls.clearGroundM)) }
    return { A, B, L, cls, n, free, sag: Math.min(L * 0.09, (L * L) / (8 * cls.catenaryM)), d: { x: (B.x - A.x) / (L || 1), y: (B.y - A.y) / (L || 1) } }
  })
  // The wires clear what is under them: pulled tighter first, then on taller supports.
  const lowest = (s: PlannedSupport): number => Math.min(...s.shape.holds.map((h) => h.z)) * s.stretch - (s.strain ? 0 : s.cls.stringM)
  for (let pass = 0; pass < 3; pass++) for (const s of list) {
    const short = (): number => {
      const a = s.A.groundZ + lowest(s.A), b = s.B.groundZ + lowest(s.B)
      let most = 0
      s.free.forEach((f, i) => { const t = (i + 1) / s.n; most = Math.max(most, f - (a + (b - a) * t - 4 * s.sag * t * (1 - t))) })
      return most
    }
    let need = short()
    if (need <= 0) continue
    s.sag = Math.max(s.sag * 0.62, s.sag - need)
    need = short()
    if (need <= 0) continue
    for (const e of [s.A, s.B]) if (e.estimated) { e.stretch = Math.min(MOST_RAISED, e.stretch + need / e.cls.heightM); e.heightM = e.cls.heightM * e.stretch }
  }

  const wires: PlannedWire[] = [], strings: PlannedString[] = []
  const hang = (p: P, q: P, sag: number, n: number): P[] => Array.from({ length: n + 1 }, (_, i) => {
    const t = i / n
    return [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, p[2] + (q[2] - p[2]) * t - 4 * sag * t * (1 - t)] as P
  })
  /** Ends of the strings held on each side of a strain support, to be joined by a loop under the arm. */
  const loops = new Map<string, P>()
  for (const s of list) {
    const count = Math.max(1, Math.min(s.A.shape.holds.length, s.B.shape.holds.length))
    const steps = Math.max(4, Math.min(18, Math.round(s.L / 16)))
    // Both ends name their wires in the same order when one side of the line is one side of the list.
    const order = (e: PlannedSupport): Hold[] => {
      const c = Math.cos(e.yaw) * s.d.x + Math.sin(e.yaw) * s.d.y >= 0 ? 1 : -1
      return [...e.shape.holds].sort((p, q) => (Math.sign(p.y) - Math.sign(q.y)) * c || q.z - p.z || (p.y - q.y) * c)
    }
    const from = order(s.A), to = order(s.B)
    for (let i = 0; i < count; i++) {
      const ends: P[] = []
      for (const [e, h, sgn] of [[s.A, from[i], 1], [s.B, to[i], -1]] as const) {
        const len = e.cls.stringM, arm = place(e, h, s.d, 0)
        if (!e.strain) { ends.push([arm[0], arm[1], arm[2] - len]); continue }
        // Held in line with the wire: the string leans down as the wire leaves it.
        const fall = Math.min(0.5, (4 * s.sag) / Math.max(1, s.L)), end: P = [arm[0] + s.d.x * sgn * len, arm[1] + s.d.y * sgn * len, arm[2] - len * fall]
        strings.push({ at: arm, dir: [s.d.x * sgn, s.d.y * sgn, -fall], lengthM: len })
        const k = `${e.id}:${e.shape.holds.indexOf(h)}`, was = loops.get(k)
        if (was) { wires.push({ line: hang(was, end, Math.min(2.4, len * 0.9 + 0.25), 6), w: s.cls.wireM }); loops.delete(k) } else loops.set(k, end)
        ends.push(end)
      }
      wires.push({ line: hang(ends[0], ends[1], s.sag, steps), w: s.cls.wireM })
    }
    const peaks = Math.min(s.A.shape.peaks.length, s.B.shape.peaks.length)
    const top = (e: PlannedSupport, i: number): P => {
      const c = Math.cos(e.yaw) * s.d.x + Math.sin(e.yaw) * s.d.y >= 0 ? 1 : -1, sorted = [...e.shape.peaks].sort((p, q) => (p.y - q.y) * c)
      return place(e, sorted[i], s.d, 0)
    }
    for (let i = 0; i < peaks; i++) wires.push({ line: hang(top(s.A, i), top(s.B, i), s.sag * 0.8, steps), w: s.cls.wireM * 0.55 })
  }
  for (const s of supports) if (!s.strain && s.shape.design !== 'pole') for (const h of s.shape.holds) {
    strings.push({ at: place(s, h, { x: Math.cos(s.yaw), y: Math.sin(s.yaw) }, 0), dir: [0, 0, -1], lengthM: s.cls.stringM })
  }
  return { supports, wires, strings, spans: list.length }
}

/** Untreated timber in the north and in North America, concrete in the rest. */
function poleMaterial(w: { lat: number; lon: number }): TowerBody {
  return (w.lon < -30 && w.lat > 14) || w.lat > 47 || w.lat < -30 ? 'wood' : 'concrete'
}

/** Height over the ground of what is built, by position: for the wires that pass over it. */
export function roofsUnder(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => V): (x: number, y: number) => number {
  const all = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length >= 3).map((f) => {
    const r = f.ring!.map(toLocal)
    return { r, h: f.height.heightM, x0: Math.min(...r.map((p) => p.x)), x1: Math.max(...r.map((p) => p.x)), y0: Math.min(...r.map((p) => p.y)), y1: Math.max(...r.map((p) => p.y)) }
  })
  return (x, y) => {
    let h = 0
    for (const b of all) {
      if (x < b.x0 || x > b.x1 || y < b.y0 || y > b.y1 || b.h <= h) continue
      let hit = false
      for (let i = 0, j = b.r.length - 1; i < b.r.length; j = i++) if ((b.r[i].y > y) !== (b.r[j].y > y) && x < ((b.r[j].x - b.r[i].x) * (y - b.r[i].y)) / (b.r[j].y - b.r[i].y) + b.r[i].x) hit = !hit
      if (hit) h = b.h
    }
    return h
  }
}

export const ESTIMATED_LINE = 'Heights without a tag, the distance between wires and how far they hang are the usual ones of the voltage, not measured: no clearance can be read from them.'

export function* powerLineSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, inYard?: (p: V) => boolean): Steps<THREE.Group | null> {
  const mapped = features.filter((f) => f.style.infra && /^(line|support|portal)$/.test(f.style.infra.kind))
  if (mapped.length === 0) return null
  const L = localFrame(opts), along = yield* streetDirectionSteps(features, L.toLocal)
  yield
  const guessed = guessedSpans(mapped, L.toLocal, along), mine = [...mapped, ...guessed]
  const plan = planPowerLines(mine, L.toLocal, { groundZ: (x, y) => { const z = L.groundM({ x, y }); return Number.isFinite(z) ? z : 0 }, roofM: roofsUnder(features, L.toLocal), excluded: L.excluded, inYard, along }, { lat: opts.anchorLat, lon: opts.anchorLon ?? 0 })
  if (plan.supports.length === 0) return null
  yield
  const group = L.group('osm-power-lines')
  group.userData.estimated = ESTIMATED_LINE
  group.userData.guessedSpans = guessed.map((f) => f.id)
  group.userData.supports = plan.supports.map((s) => ({ id: s.id, heightM: Math.round(s.heightM * 10) / 10, estimated: s.estimated }))
  const kinds = new Map<string, PlannedSupport[]>()
  for (const s of plan.supports) { const l = kinds.get(s.key); if (l) l.push(s); else kinds.set(s.key, [s]) }
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), v = new THREE.Vector3(), k = new THREE.Vector3()
  const steel = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.62, metalness: 0.25, side: THREE.DoubleSide, name: 'osm-power-steel' })
  let n = 0
  for (const of of kinds.values()) {
    const mesh = new THREE.InstancedMesh(supportShape(of[0].shape, of[0].cls), steel, of.length)
    mesh.name = `osm-furniture-power-${n++}`
    of.forEach((s, i) => mesh.setMatrixAt(i, m.compose(v.set(s.x, s.y, s.groundZ), q.setFromAxisAngle(up, s.yaw), k.set(1, 1, s.stretch))))
    mesh.userData.infraIds = of.map((s) => s.id)
    mesh.computeBoundingSphere()
    group.add(mesh)
    yield
  }
  // The transformers on the poles, two thirds of the way up, on the side away from the arm.
  const cans = new Set(mapped.filter((f) => f.style.infra!.can).map((f) => f.id)), hung = plan.supports.filter((s) => cans.has(s.id) && s.shape.design === 'pole')
  const can = copies('power-cans', new ShapeBuilder().box(-0.1, -0.55, 0.1, 0.1, 0.55, 0.2, [0.42, 0.44, 0.45], true).round(0.45, -0.36, [[0.29, 0], [0.31, 0.06], [0.31, 0.85], [0.2, 0.97]], 10, [0.42, 0.44, 0.44]).round(0.45, 0.36, [[0.29, 0], [0.31, 0.06], [0.31, 0.85], [0.2, 0.97]], 10, [0.42, 0.44, 0.44]).geometry(), hung.map((s) => ({ x: s.x, y: s.y, z: s.groundZ + s.heightM * 0.68, yaw: s.yaw })), steel)
  if (can) group.add(can)
  if (plan.strings.length > 0) {
    const mesh = new THREE.InstancedMesh(insulatorShape(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0, name: 'osm-insulator' }), plan.strings.length)
    mesh.name = 'osm-furniture-insulators'
    const down = new THREE.Vector3(0, 0, -1)
    plan.strings.forEach((s, i) => { const w = Math.min(1.9, 0.9 + s.lengthM * 0.22); mesh.setMatrixAt(i, m.compose(v.set(...s.at), q.setFromUnitVectors(down, new THREE.Vector3(...s.dir).normalize()), k.set(w, w, s.lengthM))) })
    mesh.computeBoundingSphere()
    group.add(mesh)
  }
  yield
  const wires = new WireBuilder()
  for (const w of plan.wires) wires.add(w.line, w.w, [0.13, 0.135, 0.14])
  const mesh = wires.mesh('osm-power-wires')
  if (mesh) group.add(mesh)
  return group
}
