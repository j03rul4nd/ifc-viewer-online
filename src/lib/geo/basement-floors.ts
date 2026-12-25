// ─── basement-floors ──────────────────────────────────────────────────────────
// The floors under the ground that the map knows of, for the x-ray and cut views:
// `building:levels:underground` as slabs under their building, and the ways of
// the car park among them, at the depth their ramps really reach.
//
// How MANY floors is data. How deep they lie is not: a storey each, from an
// ordinary first basement down. `userData.approximate` says so.

import * as THREE from 'three'
import type { LatLonPoint, OsmFeature } from './osm-features'
import type { GroundFrame } from './ground-frame'
import type { SolvedProfile } from './vertical-network'
import { latLonToNormalized } from './geo-math'

/** Floor to floor, metres: a shop's basement is higher than a car park's. */
export const BASEMENT_STOREY_M = { shop: 4.5, plain: 3.1 }
const SHOP: readonly [number, number, number] = [0.80, 0.66, 0.42]
const PLAIN: readonly [number, number, number] = [0.52, 0.60, 0.70]
const DRIVE: readonly [number, number, number] = [0.30, 0.44, 0.62]

export interface BasementOptions {
  frame: GroundFrame
  /** True where an IFC model stands: the model is the truth there. */
  skip?: (nx: number, ny: number) => boolean
  vertical?: ReadonlyMap<string, SolvedProfile> | null
}

/** Depth of each floor's slab under the street, metres. */
export function basementDepths(levels: number, shops: boolean): number[] {
  const first = shops ? BASEMENT_STOREY_M.shop : BASEMENT_STOREY_M.plain
  // Under a shopping centre the first floor down is shops too; below that, cars.
  return Array.from({ length: Math.max(0, Math.min(9, Math.round(levels))) }, (_, i) => 0.4 + first + i * BASEMENT_STOREY_M.plain)
}

export function buildBasementFloors(features: ReadonlyArray<OsmFeature>, opts: BasementOptions): THREE.Group | null {
  const { frame } = opts, m = frame.mToN
  const floors = features.filter((f) => f.kind === 'building' && f.style.undergroundLevels && f.ring && f.ring.length >= 4)
  const drives = features.filter((f) => f.vertical?.carPark && f.vertical.structure === 'tunnel' && f.ring && f.ring.length >= 2)
  if (!floors.length && !drives.length) return null
  const at = (p: LatLonPoint): THREE.Vector2 => { const n = latLonToNormalized(p.lat, p.lon); return new THREE.Vector2(n.nx, n.ny) }
  const o = at((floors[0] ?? drives[0]).ring![0]), pos: number[] = [], col: number[] = [], edge: number[] = [], tint: number[] = []
  const put = (p: { x: number; y: number }, z: number, c: readonly number[]): void => { pos.push(p.x - o.x, p.y - o.y, z); col.push(c[0], c[1], c[2]) }
  for (const f of floors) {
    const open = (r: ReadonlyArray<LatLonPoint>): THREE.Vector2[] => { const q = r.map(at); if (q[0].distanceTo(q[q.length - 1]) < 0.01 * m) q.pop(); return q }
    const ring = open(f.ring!), holes = (f.holes ?? []).map(open)
    if (ring.length < 3 || (opts.skip && ring.some((p) => opts.skip!(p.x, p.y)))) continue
    if (THREE.ShapeUtils.isClockWise(ring)) ring.reverse()
    const metric = (r: THREE.Vector2[]): THREE.Vector2[] => r.map((p) => new THREE.Vector2((p.x - o.x) / m, (p.y - o.y) / m))
    const all = [...ring, ...holes.flat()], faces = THREE.ShapeUtils.triangulateShape(metric(ring), holes.map(metric))
    const street = Math.min(...ring.map((p) => frame.groundZ(p.x, p.y)))
    const shops = !!f.style.mall || f.style.use === 'retail'
    const depths = basementDepths(f.style.undergroundLevels!, shops), deepest = depths[depths.length - 1]
    depths.forEach((d, k) => {
      const z = street - d * m, c = shops && k === 0 ? SHOP : PLAIN
      for (const t of faces) for (const i of t) put(all[i], z, c)
      for (const r of [ring, ...holes]) for (let i = 0; i < r.length; i++) {
        const a = r[i], b = r[(i + 1) % r.length]
        edge.push(a.x - o.x, a.y - o.y, z, b.x - o.x, b.y - o.y, z); tint.push(...c, ...c)
        // The corners down to the last floor hold the slabs together to the eye.
        if (k === 0) { edge.push(a.x - o.x, a.y - o.y, street, a.x - o.x, a.y - o.y, street - deepest * m); tint.push(...c, ...c) }
      }
    })
  }
  for (const f of drives) {
    const p = opts.vertical?.get(f.id), half = ((f.widthM ?? 4) / 2) * m
    const line = p ? p.points.map((q, i) => ({ x: q.x, y: q.y, z: frame.zAtElevationM(p.groundM[i]) + (p.elevationM[i] - p.groundM[i]) * m }))
      : f.ring!.map(at).map((q) => ({ x: q.x, y: q.y, z: frame.groundZ(q.x, q.y) - (f.vertical!.carPark!.headroomM + 1) * m }))
    for (let i = 1; i < line.length; i++) {
      const a = line[i - 1], b = line[i], l = Math.hypot(b.x - a.x, b.y - a.y)
      if (l < 1e-13 || opts.skip?.((a.x + b.x) / 2, (a.y + b.y) / 2)) continue
      const n = { x: (-(b.y - a.y) / l) * half, y: ((b.x - a.x) / l) * half }
      const c = [{ x: a.x - n.x, y: a.y - n.y, z: a.z }, { x: b.x - n.x, y: b.y - n.y, z: b.z }, { x: b.x + n.x, y: b.y + n.y, z: b.z }, { x: a.x + n.x, y: a.y + n.y, z: a.z }]
      for (const k of [0, 1, 2, 0, 2, 3]) put(c[k], c[k].z, DRIVE)
      for (const [s, t] of [[0, 1], [3, 2]]) {
        const h = f.vertical!.carPark!.headroomM * m
        for (const up of [0, h]) { edge.push(c[s].x - o.x, c[s].y - o.y, c[s].z + up, c[t].x - o.x, c[t].y - o.y, c[t].z + up); tint.push(...DRIVE, ...DRIVE) }
      }
    }
  }
  if (!pos.length) return null
  const group = new THREE.Group()
  group.name = 'osm-basements'
  group.position.set(o.x, o.y, 0)
  group.userData.approximate = true
  group.userData.confidence = 'estimated'
  const own = <M extends THREE.Material>(mat: M): M => { mat.userData.subsurfaceOwned = true; return mat }
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(col, 3))
  geometry.computeBoundingSphere()
  const slab = new THREE.Mesh(geometry, own(new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.4, side: THREE.DoubleSide, depthWrite: false })))
  slab.name = 'osm-basement-slabs'
  slab.renderOrder = 6.1
  const lines = new THREE.BufferGeometry()
  lines.setAttribute('position', new THREE.Float32BufferAttribute(edge, 3))
  lines.setAttribute('color', new THREE.Float32BufferAttribute(tint, 3))
  lines.computeBoundingSphere()
  const rim = new THREE.LineSegments(lines, own(new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.95 })))
  rim.name = 'osm-basement-edges'
  rim.renderOrder = 6.2
  group.add(slab, rim)
  return group
}
