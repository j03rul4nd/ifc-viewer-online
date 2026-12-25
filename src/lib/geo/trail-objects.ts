// ─── trail-objects ────────────────────────────────────────────────────────────
// What stands beside a mountain path: a post with boards where paths meet, low stakes with
// the route's colour along a named route, and the small wooden bridge of a way mapped as
// one. The path itself is painted (trail-shader) and has no triangles.
//
// That paths meet, their names and that there is a bridge are mapped. Where a post stands
// beside them and the shape of the bridge are INVENTED, typical of their kind.

import * as THREE from 'three'
import type { LonLat } from '../ski/ski-data'
import type { SignText } from '../ski/ski-signs'
import type { PlanPoint as Pt } from './ski-context-field'
import type { Trail, TrailSet } from './trail-data'
import { trailLook } from './trail-field'

export interface SignArm { heading: number; name: string | null }
export interface Signpost { x: number; z: number; arms: SignArm[] }
export interface Stake { x: number; z: number; color: string }

/** Two posts are never closer than this, metres. */
const POST_APART_M = 90
const STAKE_EVERY_M = 120
const POST_M = 2.4

/** The point `m` metres along a line, and which way it runs there. */
function along(pts: readonly Pt[], m: number): { x: number; z: number; ux: number; uz: number } {
  let left = m
  for (let k = 1; k < pts.length; k++) {
    const a = pts[k - 1], b = pts[k], len = Math.hypot(b.x - a.x, b.z - a.z)
    if (len > 0 && (left <= len || k === pts.length - 1)) {
      const t = Math.min(1, left / len)
      return { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, ux: (b.x - a.x) / len, uz: (b.z - a.z) / len }
    }
    left -= len
  }
  return { x: pts[0].x, z: pts[0].z, ux: 1, uz: 0 }
}

const nameOf = (t: Trail, set: TrailSet): string | null => (t.route !== null ? set.routes[t.route]?.name ?? null : null) ?? t.name

/** Where three or more ways part, nearest first; beside the ways and never on one. */
export function signposts(set: TrailSet, line: (l: readonly LonLat[]) => Pt[], cap: number): Signpost[] {
  const at = new Map<string, { p: Pt; arms: SignArm[] }>()
  for (const t of set.trails) {
    if (t.bridge) continue
    const pts = line(t.line), name = nameOf(t, set)
    pts.forEach((p, i) => {
      const [lon, lat] = t.line[i], k = `${lon.toFixed(7)},${lat.toFixed(7)}`
      let j = at.get(k)
      if (!j) at.set(k, (j = { p, arms: [] }))
      // Which way it goes, some twelve metres on: the first metre of a path says little.
      if (i + 1 < pts.length) { const q = along(pts.slice(i), 12); j.arms.push({ heading: Math.atan2(q.x - p.x, q.z - p.z), name }) }
      if (i > 0) { const q = along(pts.slice(0, i + 1).reverse(), 12); j.arms.push({ heading: Math.atan2(q.x - p.x, q.z - p.z), name }) }
    })
  }
  const out: Signpost[] = []
  const found = [...at.values()].filter((j) => j.arms.length >= 3)
    // Where a name can be read first, then what is near.
    .sort((a, b) => Number(b.arms.some((q) => q.name)) - Number(a.arms.some((q) => q.name)) || Math.hypot(a.p.x, a.p.z) - Math.hypot(b.p.x, b.p.z))
  for (const { p, arms } of found) {
    if (out.length >= cap) break
    if (out.some((o) => Math.hypot(o.x - p.x, o.z - p.z) < POST_APART_M)) continue
    // In the widest gap between two arms.
    const sorted = arms.map((a) => a.heading).sort((a, b) => a - b)
    let gap = -1, mid = 0
    sorted.forEach((h, i) => {
      const next = i + 1 < sorted.length ? sorted[i + 1] : sorted[0] + Math.PI * 2
      if (next - h > gap) { gap = next - h; mid = h + (next - h) / 2 }
    })
    out.push({ x: p.x + Math.sin(mid) * 2.4, z: p.z + Math.cos(mid) * 2.4, arms: arms.slice(0, 4) })
  }
  return out
}

/** Stakes beside the routes that have a colour of their own to show, one side then the other. */
export function routeStakes(set: TrailSet, line: (l: readonly LonLat[]) => Pt[], cap: number): Stake[] {
  const out: Stake[] = []
  for (const t of set.trails) {
    const look = trailLook(t, set.routes)
    if (!look.line || t.bridge) continue
    const pts = line(t.line)
    let total = 0
    for (let k = 1; k < pts.length; k++) total += Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z)
    let side = 1
    for (let m = STAKE_EVERY_M / 2; m < total; m += STAKE_EVERY_M, side = -side) {
      const q = along(pts, m), off = (look.halfM + 0.7) * side
      out.push({ x: q.x - q.uz * off, z: q.z + q.ux * off, color: look.line })
    }
  }
  return out.sort((a, b) => a.x * a.x + a.z * a.z - b.x * b.x - b.z * b.z).slice(0, cap)
}

/** Deck, two beams, posts and hand rails of a footbridge: a flat list of boxes along its line, as triangles. */
export function footbridge(pts: readonly Pt[], widthM: number, groundAt: (x: number, z: number) => number | null): Float32Array | null {
  const cum = [0]
  for (let k = 1; k < pts.length; k++) cum.push(cum[k - 1] + Math.hypot(pts[k].x - pts[k - 1].x, pts[k].z - pts[k - 1].z))
  const total = cum[cum.length - 1]
  if (total < 1.5 || total > 160) return null
  const a = pts[0], b = pts[pts.length - 1], ya = groundAt(a.x, a.z), yb = groundAt(b.x, b.z)
  if (ya === null || yb === null) return null
  const pos: number[] = [], half = Math.min(2.2, Math.max(0.6, widthM / 2 + 0.15))
  // From bank to bank; the camber is a plank's own.
  const high = (m: number): number => ya + (yb - ya) * (m / total) + 0.22 + 0.12 * Math.sin((Math.PI * m) / total)
  const box = (m0: number, m1: number, side0: number, side1: number, up0: number, up1: number): void => {
    const p = along(pts, m0), q = along(pts, m1), c: number[][] = []
    for (const [e, m] of [[p, m0], [q, m1]] as const) for (const s of [side0, side1]) for (const u of [up0, up1]) c.push([e.x - e.uz * s, high(m) + u, e.z + e.ux * s])
    for (const [i, j, k, l] of [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [1, 5, 7, 3], [0, 2, 6, 4]]) for (const v of [i, j, k, i, k, l]) pos.push(...c[v])
  }
  const plank = Math.max(0.3, total / 60)
  for (let m = 0; m + plank * 0.5 < total; m += plank) box(m, Math.min(total, m + plank * 0.88), -half, half, -0.06, 0)
  const bay = Math.max(1.6, total / 24)
  for (let m = 0; m < total - 0.05; m += bay) {
    const n = Math.min(total, m + bay)
    for (const s of [-1, 1]) {
      const e0 = s * (half - 0.06), e1 = s * (half + 0.04)
      box(m, n, Math.min(e0, e1) - 0.05, Math.max(e0, e1) + 0.05, -0.34, -0.06)
      box(m, n, Math.min(e0, e1), Math.max(e0, e1), 0.98, 1.06)
      box(m, n, Math.min(e0, e1), Math.max(e0, e1), 0.50, 0.56)
      box(m, Math.min(total, m + 0.10), Math.min(e0, e1), Math.max(e0, e1), -0.06, 1.0)
    }
  }
  return new Float32Array(pos)
}

export interface TrailObjects { group: THREE.Group; signs: SignText[]; triangles: number; dispose(): void }

export function buildTrailObjects(set: TrailSet, line: (l: readonly LonLat[]) => Pt[], groundAt: (x: number, z: number) => number | null, scale: number): TrailObjects | null {
  const posts = signposts(set, line, Math.round(60 * scale)), stakes = routeStakes(set, line, Math.round(260 * scale))
  const decks = set.trails.filter((t) => t.bridge).slice(0, 60).map((t) => footbridge(line(t.line), t.widthM, groundAt)).filter((d): d is Float32Array => d !== null)
  if (posts.length + stakes.length + decks.length === 0) return null
  const group = new THREE.Group(), keep: Array<{ dispose(): void }> = [], signs: SignText[] = []
  group.name = 'trail-objects'
  let triangles = 0
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), s3 = new THREE.Vector3()
  const wood = new THREE.MeshLambertMaterial({ color: '#7d6348' }) // theme-allow-color: 3D scene material
  keep.push(wood)
  const add = (name: string, geo: THREE.BufferGeometry, mat: THREE.Material, n: number, set1: (m: THREE.InstancedMesh) => void): void => {
    if (n === 0) { geo.dispose(); return }
    const m = new THREE.InstancedMesh(geo, mat, n)
    m.name = name
    set1(m); m.computeBoundingSphere(); group.add(m); keep.push(geo, m)
    triangles += n * ((geo.index ? geo.index.count : geo.attributes.position.count) / 3)
  }
  // The board: a plank with one end cut to a point, 1 long and 1 high, from the post outwards.
  const tip = new THREE.Shape([[-0.12, -0.5], [0.86, -0.5], [1, 0], [0.86, 0.5], [-0.12, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)))
  const boards = posts.flatMap((p) => {
    const y = groundAt(p.x, p.z)
    return y === null ? [] : p.arms.map((a, i) => ({ ...a, x: p.x, z: p.z, y: y + POST_M - 0.22 - i * 0.27 }))
  })
  const lengthOf = (name: string | null): number => (name ? Math.min(2.1, 0.45 + [...name].slice(0, 34).reduce((n, c) => n + (c.charCodeAt(0) > 0x2e7f ? 0.112 : 0.066), 0)) : 0.75)
  add('trail-posts', new THREE.CylinderGeometry(0.055, 0.065, POST_M + 0.7, 7).translate(0, (POST_M - 0.7) / 2, 0), wood, posts.length, (m) => posts.forEach((p, i) => m.setMatrixAt(i, m4.makeTranslation(p.x, groundAt(p.x, p.z) ?? 0, p.z))))
  add('trail-boards', new THREE.ExtrudeGeometry(tip, { depth: 0.035, bevelEnabled: false }).translate(0, 0, 0.055), wood, boards.length, (m) => boards.forEach((b, i) => {
    // The plank's own +x along the way it points to.
    const long = lengthOf(b.name)
    m.setMatrixAt(i, m4.compose(at.set(b.x, b.y, b.z), q.setFromAxisAngle(up, b.heading - Math.PI / 2), s3.set(long, 0.2, 1)))
    if (!b.name) return
    for (const back of [false, true]) {
      // Read from either side, just off the plank.
      const text = new THREE.Matrix4().compose(at.set(b.x, b.y, b.z), q, one).multiply(new THREE.Matrix4().makeTranslation(long * 0.4, 0, back ? 0.05 : 0.096))
      if (back) text.multiply(new THREE.Matrix4().makeRotationY(Math.PI))
      signs.push({ text: b.name, at: text, h: 0.155, wood: true })
    }
  }))
  const pale = new THREE.MeshLambertMaterial({ color: '#ffffff' }) // theme-allow-color: tinted per stake
  keep.push(pale)
  const c = new THREE.Color()
  add('trail-stakes', new THREE.CylinderGeometry(0.04, 0.045, 1.7, 6).translate(0, 0.45, 0), wood, stakes.length, (m) => stakes.forEach((p, i) => m.setMatrixAt(i, m4.makeTranslation(p.x, groundAt(p.x, p.z) ?? 0, p.z))))
  add('trail-marks', new THREE.CylinderGeometry(0.052, 0.052, 0.24, 6).translate(0, 1.12, 0), pale, stakes.length, (m) => stakes.forEach((p, i) => { m.setMatrixAt(i, m4.makeTranslation(p.x, groundAt(p.x, p.z) ?? 0, p.z)); m.setColorAt(i, c.set(p.color)) }))
  if (decks.length > 0) {
    const all = new Float32Array(decks.reduce((n, d) => n + d.length, 0))
    let o = 0
    for (const d of decks) { all.set(d, o); o += d.length }
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(all, 3)); geo.computeVertexNormals()
    const plank = new THREE.MeshLambertMaterial({ color: '#8a7258', side: THREE.DoubleSide }), mesh = new THREE.Mesh(geo, plank) // theme-allow-color: 3D scene material
    mesh.name = 'trail-bridges'; group.add(mesh); keep.push(geo, plank)
    triangles += all.length / 9
  }
  return { group, signs, triangles, dispose() { group.removeFromParent(); for (const k of keep) k.dispose(); group.clear() } }
}
