// ─── solar-field ──────────────────────────────────────────────────────────────
// A solar farm on the ground: tables of panels in rows, tilted at the noon sun of the
// latitude and as far apart as keeps one row out of the shadow of the next in winter, each
// table lying along the slope it stands on.
//
// The outline is the map's. Rows, tilt and height are the usual ones, and said to be so.
// `planSolar` is pure and tested; metres in a local plane.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

export interface P { x: number; y: number }
type C = readonly [number, number, number]

/** One table: two panels up, eight along. Metres. */
export const TABLE = { longM: 9.2, slopeM: 4.2, lowM: 0.75 }
/** Tables in all; a farm bigger than this gets longer ones, never a hole. */
const MOST = 9000

export function solarRow(lat: number): { tilt: number; pitchM: number } {
  const a = Math.abs(lat), tilt = (Math.min(36, Math.max(10, a * 0.72)) * Math.PI) / 180
  const sun = (Math.max(11, 66.5 - a) * Math.PI) / 180
  return { tilt, pitchM: Math.min(13, Math.max(5.2, TABLE.slopeM * (Math.cos(tilt) + Math.sin(tilt) / Math.tan(sun)))) }
}

const inRing = (r: ReadonlyArray<P>, x: number, y: number): boolean => {
  let hit = false
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) if ((r[i].y > y) !== (r[j].y > y) && x < ((r[j].x - r[i].x) * (y - r[i].y)) / (r[j].y - r[i].y) + r[i].x) hit = !hit
  return hit
}

/** The middle of each table, rows running east and west. `free`: nothing mapped stands or runs there. */
export function planSolar(rings: ReadonlyArray<ReadonlyArray<P>>, lat: number, free: (p: P) => boolean): { at: P[]; longM: number } {
  const { pitchM } = solarRow(lat)
  let area = 0
  for (const r of rings) { let a = 0; for (let i = 0, j = r.length - 1; i < r.length; j = i++) a += r[j].x * r[i].y - r[i].x * r[j].y; area += Math.abs(a) / 2 }
  const longM = TABLE.longM * Math.max(1, area / (pitchM * (TABLE.longM + 0.3)) / MOST), at: P[] = []
  for (const r of rings) {
    const xs = r.map((p) => p.x), ys = r.map((p) => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y1 = Math.max(...ys), h = TABLE.slopeM / 2, l = longM / 2
    for (let y = Math.min(...ys) + 1 + h; y < y1; y += pitchM) for (let x = x0 + 1 + l; x < x1; x += longM + 0.3) {
      if (![[-l, -h], [l, -h], [l, h], [-l, h]].every(([dx, dy]) => inRing(r, x + dx, y + dy))) continue
      if (free({ x, y }) && free({ x: x - l, y }) && free({ x: x + l, y })) at.push({ x, y })
    }
  }
  return { at, longM }
}

/** Along +X, its low edge on −Y; the ground under its middle at z = 0. */
function tableShape(tilt: number): THREE.BufferGeometry {
  const b = new ShapeBuilder(), L = TABLE.longM / 2, S = TABLE.slopeM, c = Math.cos(tilt), s = Math.sin(tilt)
  const CELL: C = [0.022, 0.035, 0.075], LINE: C = [0.42, 0.44, 0.46], BACK: C = [0.33, 0.34, 0.35], LEG: C = [0.42, 0.44, 0.45]
  const p = (x: number, v: number, up = 0): C => [x, -S * c / 2 + v * c - up * s, TABLE.lowM + v * s + up * c]
  b.quad(p(-L, 0), p(L, 0), p(L, S), p(-L, S), LINE); b.quad(p(-L, 0, -0.05), p(-L, S, -0.05), p(L, S, -0.05), p(L, 0, -0.05), BACK)
  b.quad(p(-L, 0, -0.05), p(L, 0, -0.05), p(L, 0), p(-L, 0), LINE); b.quad(p(L, S, -0.05), p(-L, S, -0.05), p(-L, S), p(L, S), LINE)
  const n = 8, w = (2 * L) / n
  for (let i = 0; i < n; i++) for (const k of [0, 1]) b.quad(p(-L + i * w + 0.03, (k * S) / 2 + 0.03, 0.006), p(-L + (i + 1) * w - 0.03, (k * S) / 2 + 0.03, 0.006), p(-L + (i + 1) * w - 0.03, ((k + 1) * S) / 2 - 0.03, 0.006), p(-L + i * w + 0.03, ((k + 1) * S) / 2 - 0.03, 0.006), CELL)
  for (const x of [-L * 0.66, 0, L * 0.66]) { const f = p(x, S * 0.24, -0.06), r = p(x, S * 0.76, -0.06); b.box(x - 0.05, f[1] - 0.05, -0.8, x + 0.05, f[1] + 0.05, f[2], LEG); b.box(x - 0.05, r[1] - 0.05, -0.8, x + 0.05, r[1] + 0.05, r[2], LEG) }
  return b.geometry()
}

export function* solarFieldSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const mine = features.filter((f) => f.style.infra?.kind === 'solar' && f.ring && f.ring.length > 2)
  if (mine.length === 0) return null
  const L = localFrame(opts), rings = mine.map((f) => f.ring!.map(L.toLocal)).filter((r) => Math.min(...r.map((p) => Math.hypot(p.x, p.y))) < 1600)
  // A plant and the fields inside it are one farm: only the parts of a plant that has them.
  const inner = rings.filter((r, i) => !rings.some((q, j) => j !== i && q.length > 2 && r.length > 2 && inRing(r, q.reduce((a, p) => a + p.x, 0) / q.length, q.reduce((a, p) => a + p.y, 0) / q.length) && !inRing(q, r[0].x, r[0].y)))
  const solid = features.filter((f) => (f.kind === 'building' || f.kind === 'water') && f.ring && f.ring.length > 2).map((f) => f.ring!.map(L.toLocal))
  const roads = features.filter((f) => f.kind === 'road' && f.ring).map((f) => ({ r: f.ring!.map(L.toLocal), w: (f.widthM ?? 4) / 2 + 2.6 }))
  const free = (p: P): boolean => !L.excluded(p) && !solid.some((r) => inRing(r, p.x, p.y)) && !roads.some(({ r, w }) => r.some((b, i) => {
    if (i === 0) return false
    const a = r[i - 1], dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
    return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) < w
  }))
  yield
  const plan = planSolar(inner, opts.anchorLat, free)
  if (plan.at.length === 0) return null
  yield
  const { tilt } = solarRow(opts.anchorLat), south = opts.anchorLat >= 0
  const mesh = new THREE.InstancedMesh(tableShape(tilt), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.32, metalness: 0.25, side: THREE.DoubleSide, name: 'osm-solar' }), plan.at.length)
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), south ? 0 : Math.PI), roll = new THREE.Quaternion(), y = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(plan.longM / TABLE.longM, 1, 1)
  let n = 0
  for (const p of plan.at) {
    const l = plan.longM / 2, a = L.groundM({ x: p.x - l, y: p.y }), b = L.groundM({ x: p.x + l, y: p.y }), z = L.groundM(p)
    if (![a, b, z].every(Number.isFinite)) continue
    mesh.setMatrixAt(n++, m.compose(new THREE.Vector3(p.x, p.y, Math.max(z, (a + b) / 2)), q.copy(roll.setFromAxisAngle(y, -Math.atan2(b - a, 2 * l))).multiply(turn), one))
    if (n % 1500 === 0) yield
  }
  mesh.count = n
  mesh.name = 'osm-furniture-solar'
  mesh.computeBoundingSphere()
  const group = L.group('osm-solar')
  group.userData.estimated = 'The outline is the map\'s; rows, tilt and height are the usual ones of the latitude, not measured.'
  group.add(mesh)
  return group
}
