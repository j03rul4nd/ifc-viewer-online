// ─── industrial-works ─────────────────────────────────────────────────────────
// What the map has as a point beside a works or on a hill, and used to be nothing: chimneys,
// masts, tanks, silos and water towers; and the pipelines that run over the ground.
//
// A point has a place and no size. Untagged sizes are the usual ones of the kind and
// `userData.works` says so for each.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import { cage, strut } from './power-towers'
import { WireBuilder } from './power-wire'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { copies, metalPaint, smoothRound, type Placed } from './infra-kit'
import { estimatedMonumentHeightM, monumentGeometry, MONUMENT_TONES } from './monument-shapes'
import { resample } from './dam-plan'
import { variate } from './feature-variation'
import type { Infra } from './infra-tags'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
type V = { x: number; y: number }
const STEEL: C = [0.47, 0.48, 0.49], DULL: C = [0.36, 0.37, 0.38], PAD: C = [0.50, 0.49, 0.46], RED: C = [0.50, 0.08, 0.06], WHITE: C = [0.76, 0.76, 0.75], DARK: C = [0.08, 0.08, 0.085], DISH: C = [0.70, 0.71, 0.71]

export interface WorkSize { heightM: number; /** Across, metres. */ wideM: number; estimated: boolean }

/** The size of a chimney or a mast, from its tags or the usual one of the kind. */
export function workSize(w: Pick<Infra, 'kind' | 'heightM' | 'widthM' | 'mast'>): WorkSize {
  const heightM = w.heightM ?? (w.kind === 'chimney' ? 32 : w.mast === 'guyed' ? 70 : w.mast === 'lattice' ? 38 : 24)
  const wideM = w.widthM ?? (w.kind === 'chimney' ? Math.max(1, Math.min(9, heightM * 0.062)) : w.mast === 'guyed' ? 1.1 : w.mast === 'lattice' ? heightM * 0.13 : 0.5 + heightM * 0.012)
  return { heightM, wideM, estimated: w.heightM === undefined }
}

/** A tube between heights, its bands red and white when it is painted for aircraft. */
function shaft(b: ShapeBuilder, r: (t: number) => number, H: number, sides: number, tone: C, banded: boolean): void {
  const n = banded ? 7 : 3
  for (let i = 0; i < n; i++) { const a = i / n, e = (i + 1) / n; b.round(0, 0, [[r(a), i ? H * a : -2], [r(e), H * e]], sides, banded ? (i % 2 ? WHITE : RED) : tone, DARK) }
}

/** A steel stack: its tube, a flange at every section, platforms with rails, and the caged ladder. */
function stackShape(s: WorkSize, banded: boolean): THREE.BufferGeometry {
  const b = new ShapeBuilder(), H = s.heightM, r0 = s.wideM / 2, r = (t: number): number => r0 * (H > 55 ? 1.35 - 0.45 * t : 1), sides = r0 > 1.6 ? 24 : 16
  shaft(b, r, H, sides, STEEL, banded)
  const body = smoothRound(b.geometry(), 50), p = new ShapeBuilder()
  p.round(0, 0, [[r(0) * 1.5 + 0.4, -2], [r(0) * 1.5 + 0.4, 0.4]], sides, PAD)
  for (let z = 6; z < H - 2; z += 6) p.round(0, 0, [[r(z / H), z - 0.06], [r(z / H) + 0.07, z - 0.05], [r(z / H) + 0.07, z + 0.05], [r(z / H), z + 0.06]], sides, DULL)
  for (const z of H > 24 ? [H * 0.5, H - 2.2] : [H - 2.2]) {
    const a = r(z / H), o = a + 0.95, q = (k: number, i: number, h: number): C => [k * Math.cos((i / sides) * 2 * Math.PI), k * Math.sin((i / sides) * 2 * Math.PI), h]
    for (let i = 0; i < sides; i++) {
      p.quad(q(a, i, z), q(o, i, z), q(o, i + 1, z), q(a, i + 1, z), DULL)
      for (const h of [0.55, 1.05]) p.quad(q(o, i, z + h), q(o, i + 1, z + h), q(o, i + 1, z + h + 0.06), q(o, i, z + h + 0.06), DULL)
      if (i % 2 === 0) { strut(p, q(o, i, z), q(o, i, z + 1.1), 0.06, DULL); strut(p, q(a, i, z - 0.8), q(o, i, z), 0.07, DULL) }
    }
  }
  const lx = r(0) + 0.35
  for (const y of [-0.24, 0.24]) strut(p, [lx, y, 0.4], [r(1) + 0.35, y, H - 1.2], 0.06, DULL)
  for (let z = 3; z < H - 2; z += 1.6) { const x = r(z / H) + 0.35; for (const k of [[0, 0.36, 0.62, 0.36], [0.62, 0.36, 0.62, -0.36], [0.62, -0.36, 0, -0.36]] as const) strut(p, [x + k[0], k[1], z], [x + k[2], k[3], z], 0.05, DULL) }
  return joined([body, p.geometry()])
}

function joined(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry()
  for (const name of ['position', 'normal', 'color']) {
    const all = parts.map((p) => p.getAttribute(name).array as Float32Array), out = new Float32Array(all.reduce((n, a) => n + a.length, 0))
    let at = 0
    for (const a of all) { out.set(a, at); at += a.length }
    g.setAttribute(name, new THREE.BufferAttribute(out, 3))
  }
  for (const p of parts) p.dispose()
  g.computeBoundingSphere()
  return g
}

/** Three sector antennas round a head, and a dish or two under them. Nobody's equipment. */
function antennas(b: ShapeBuilder, r: number, H: number, dishes: number): void {
  for (let i = 0; i < 6; i++) {
    const a = (Math.floor(i / 2) / 3) * 2 * Math.PI + (i % 2 ? 0.34 : -0.34), x = Math.cos(a) * (r + 0.75), y = Math.sin(a) * (r + 0.75)
    b.beam([x, y, H - 2.6], [x, y, H - 0.5], 0.28, DISH); strut(b, [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5, H - 1.5], [x, y, H - 1.5], 0.08, STEEL)
  }
  for (let i = 0; i < dishes; i++) {
    const a = 1.1 + i * 2.3, z = H * (0.80 - i * 0.09), R = 0.75, c = Math.cos(a), s = Math.sin(a), at = (k: number, j: number, d: number): C => { const q = (j / 12) * 2 * Math.PI, u = Math.cos(q) * k; return [c * d - s * u, s * d + c * u, z + Math.sin(q) * k] }
    const near = r + 0.5
    for (let j = 0; j < 12; j++) { b.quad(at(R, j, near + 0.42), at(R, j + 1, near + 0.42), at(R, j + 1, near), at(R, j, near), DISH); b.tri([c * (near + 0.5), s * (near + 0.5), z], at(R, j, near + 0.42), at(R, j + 1, near + 0.42), DISH); b.tri([c * near, s * near, z], at(R, j + 1, near), at(R, j, near), DULL) }
    strut(b, [0, 0, z], [c * near, s * near, z], 0.14, STEEL)
  }
}

function mastShape(kind: 'lattice' | 'guyed' | 'tube', s: WorkSize, banded: boolean): THREE.BufferGeometry {
  const b = new ShapeBuilder(), H = s.heightM, w = s.wideM / 2
  if (kind === 'tube') {
    shaft(b, (t) => w * (1 - 0.45 * t), H, 12, STEEL, banded)
    b.round(0, 0, [[w * 2 + 0.3, -1.5], [w * 2 + 0.3, 0.3]], 12, PAD)
    antennas(b, w * 0.55, H, 1)
  } else if (kind === 'guyed') {
    cage(b, () => w, 0, H, 0.12, 0.06, banded ? RED : STEEL)
    b.box(-1.2, -1.2, -1, 1.2, 1.2, 0.4, PAD); strut(b, [0, 0, H], [0, 0, H + H * 0.05], 0.1, STEEL)
    antennas(b, w, H * 0.96, 2)
  } else {
    const half = (z: number): number => Math.max(0.45, w * (1 - 0.86 * Math.min(1, Math.max(0, z) / (H * 0.82))))
    const n = banded ? 7 : 1
    for (let i = 0; i < n; i++) cage(b, half, (H * i) / n, (H * (i + 1)) / n, 0.1 + H * 0.0022, 0.05 + H * 0.0012, banded ? (i % 2 ? WHITE : RED) : STEEL)
    for (const x of [-1, 1]) for (const y of [-1, 1]) b.box(x * w - 0.6, y * w - 0.6, -2.5, x * w + 0.6, y * w + 0.6, 0.35, PAD)
    strut(b, [0, 0, H], [0, 0, H * 1.07], 0.09, STEEL)
    antennas(b, 0.45, H, 3)
  }
  return b.geometry()
}

const CIRCLE = (r: number, n = 24): Array<readonly [number, number]> => Array.from({ length: n }, (_, i) => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI)] as const)

/** The drum or the tower a building outline would have given, round a point. */
function drumShape(kind: 'tank' | 'silo' | 'water_tower', wideM: number | undefined, heightM: number | undefined): { geometry: THREE.BufferGeometry; heightM: number } {
  const shape = kind === 'water_tower' ? 'watertower' : kind, ring = CIRCLE((wideM ?? (kind === 'silo' ? 5 : kind === 'tank' ? 8 : 9)) / 2), H = heightM ?? estimatedMonumentHeightM(shape, ring)
  const soup = monumentGeometry(shape, ring, H), tone = MONUMENT_TONES[shape], g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(soup.positions, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(soup.normals, 3))
  g.setAttribute('color', new THREE.Float32BufferAttribute(soup.shades.flatMap((k) => tone.map((v) => v * k)), 3))
  g.computeBoundingSphere()
  return { geometry: g, heightM: H }
}

const sleeper = (): THREE.BufferGeometry => new ShapeBuilder().box(-0.22, -0.5, -1, 0.22, 0.5, 0, PAD).box(-0.12, -0.42, 0, 0.12, 0.42, 0.12, DULL).geometry()

export function* industrialWorkSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const points = features.filter((f) => f.point && /^(chimney|mast|tank|silo|water_tower)$/.test(f.style.infra?.kind ?? '')), pipes = features.filter((f) => f.style.infra?.kind === 'pipeline' && f.ring)
  if (points.length + pipes.length === 0) return null
  const L = localFrame(opts), group = L.group('osm-industrial'), paint = metalPaint('osm-industrial', 0.6, 0.12), works: unknown[] = []
  const shapes = new Map<string, { make: () => THREE.BufferGeometry; at: Placed[] }>(), stays = new WireBuilder()
  for (const f of points) {
    const w = f.style.infra!, p = L.toLocal(f.point!), z = L.groundM(p)
    if (L.excluded(p) || !Number.isFinite(z) || Math.hypot(p.x, p.y) > 2000) continue
    let key: string, make: () => THREE.BufferGeometry, tall: number
    if (w.kind === 'chimney' || w.kind === 'mast') {
      const mast = w.mast ?? 'tube', s = workSize({ ...w, mast })
      tall = s.heightM
      key = `${w.kind}:${mast}:${tall.toFixed(1)}:${s.wideM.toFixed(1)}:${!!w.banded}`; make = () => (w.kind === 'chimney' ? stackShape(s, !!w.banded) : mastShape(mast, s, !!w.banded))
      if (w.kind === 'mast' && mast === 'guyed') for (let i = 0; i < 3; i++) for (const h of [0.45, 0.72, 0.95]) {
        const a = (i / 3) * 2 * Math.PI + variate(f.id, 1) * 6, d = tall * (h > 0.6 ? 0.55 : 0.32), q = { x: p.x + Math.cos(a) * d, y: p.y + Math.sin(a) * d }, foot = L.groundM(q)
        stays.add(Array.from({ length: 7 }, (_, k) => { const t = k / 6; return [p.x + (q.x - p.x) * t, p.y + (q.y - p.y) * t, z + tall * h + (foot - z - tall * h) * t - 4 * tall * 0.01 * t * (1 - t)] as const }), 0.04, [0.2, 0.2, 0.21])
      }
    } else {
      const kind = w.kind as 'tank' | 'silo' | 'water_tower', d = drumShape(kind, w.widthM, w.heightM)
      tall = d.heightM; key = `${kind}:${w.widthM}:${w.heightM}`; make = () => d.geometry
    }
    const was = shapes.get(key), at: Placed = { ...p, z, yaw: variate(f.id, 2) * Math.PI * 2, id: f.id }
    if (was) was.at.push(at); else shapes.set(key, { make, at: [at] })
    works.push({ id: f.id, kind: w.kind, heightM: Math.round(tall * 10) / 10, estimated: w.heightM === undefined })
    yield
  }
  let n = 0
  for (const s of shapes.values()) { const m = copies(`works-${n++}`, s.make(), s.at, paint); if (m) group.add(m) }
  const stay = stays.mesh('osm-power-wires')
  if (stay) group.add(stay)
  yield
  if (pipes.length > 0) {
    const roads = features.filter((f) => f.kind === 'road' && f.ring).map((f) => ({ r: f.ring!.map(L.toLocal), w: (f.widthM ?? 5) / 2 + 0.8 }))
    const crossed = (p: V): boolean => roads.some(({ r, w }) => r.some((b, i) => {
      if (i === 0) return false
      const a = r[i - 1]
      if (Math.min(a.x, b.x) - w > p.x || Math.max(a.x, b.x) + w < p.x || Math.min(a.y, b.y) - w > p.y || Math.max(a.y, b.y) + w < p.y) return false
      const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < w
    }))
    const pos: number[] = [], nor: number[] = [], col: number[] = [], blocks: Placed[] = []
    for (const f of pipes) {
      const pts = resample(f.ring!.map(L.toLocal), 5), r = Math.min(1.2, Math.max(0.12, (f.style.infra!.widthM ?? 0.7) / 2)), tone: C = variate(f.id, 3) > 0.5 ? [0.60, 0.61, 0.60] : [0.50, 0.52, 0.53]
      // Under the road it goes in a sleeve: into the ground on one side and out on the other.
      const open = pts.map((p) => Math.hypot(p.x, p.y) < 1600 && !crossed(p) && !L.excluded(p)), z = pts.map((p, i) => L.groundM(p) + (open[i] ? r + 0.62 : -r - 0.5))
      if (z.some((v) => !Number.isFinite(v))) continue
      const norm = pts.map((_, i) => { const a = pts[Math.max(0, i - 1)], q = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(q.x - a.x, q.y - a.y) || 1; return { x: -(q.y - a.y) / l, y: (q.x - a.x) / l } })
      const put = (i: number, j: number): void => {
        const a = (j / 10) * 2 * Math.PI, c = Math.cos(a), n = Math.sin(a)
        pos.push(pts[i].x + norm[i].x * c * r, pts[i].y + norm[i].y * c * r, z[i] + n * r); nor.push(norm[i].x * c, norm[i].y * c, n); col.push(...tone)
      }
      for (let i = 1; i < pts.length; i++) {
        if (!open[i - 1] && !open[i]) continue
        for (let j = 0; j < 10; j++) for (const [q, k] of [[i - 1, j + 1], [i - 1, j], [i, j], [i - 1, j + 1], [i, j], [i, j + 1]]) put(q, k)
        if (open[i] && i % 2 === 0) blocks.push({ ...pts[i], z: z[i] - r - 0.12, yaw: Math.atan2(-norm[i].x, norm[i].y), sx: 1, sy: Math.max(0.6, r * 2.2), sz: 1 })
      }
      yield
    }
    if (pos.length > 0) {
      const g = new THREE.BufferGeometry()
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
      g.computeBoundingSphere()
      const mesh = new THREE.Mesh(g, paint)
      mesh.name = 'osm-pipelines'; group.add(mesh)
    }
    const m = copies('pipe-sleepers', sleeper(), blocks, paint)
    if (m) group.add(m)
  }
  if (group.children.length === 0) return null
  group.userData.estimated = 'Points of the map have no size: without a tag it is the usual one of the kind, not measured.'
  group.userData.works = works
  return group
}
