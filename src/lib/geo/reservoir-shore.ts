// ─── reservoir-shore ──────────────────────────────────────────────────────────
// The bare band round a reservoir.
//
// A lake has grass down to its water. A reservoir goes up and down by metres in a year, and
// nothing grows where it has been: a pale belt of stone and dry mud follows its shore at one
// height all round, broad where the bank is flat and thin where it is steep. It is what tells
// one from the other on any photograph. How low the water stands today nobody says: the belt
// is a usual one, over the shore as mapped.
//
// `bandAlong` is pure: metres in a local plane.

import * as THREE from 'three'
import { variate } from './feature-variation'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { ringTester } from './pond-carve'
import type { OsmFeature } from './osm-features'

export interface P { x: number; y: number }

/** Over the water, metres; and the furthest it reaches on flat ground. */
export const BAND_M = 4, BAND_WIDEST_M = 17
const STEP_M = 7, REACH_M = 1500
/** A drinking-water tank or a pond is no reservoir in a valley. */
const LEAST_M2 = 20_000

function toOutline(x: number, y: number, r: ReadonlyArray<P>): number {
  let best = Infinity
  for (let i = 1; i < r.length; i++) { const a = r[i - 1], dx = r[i].x - a.x, dy = r[i].y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1))); best = Math.min(best, Math.hypot(a.x + dx * t - x, a.y + dy * t - y)) }
  return best
}

export interface BandPoint { p: P; /** Away from the water, unit. */ n: P; wideM: number }

/** Runs of the shore of one ring; the land on the outer side (`island`: on the inner). Null points break a run. */
export function bandAlong(
  ring: ReadonlyArray<P>, island: boolean, levelM: number, groundM: (x: number, y: number) => number, bare: (x: number, y: number) => boolean,
): BandPoint[][] {
  let turn = 0
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) turn += ring[j].x * ring[i].y - ring[i].x * ring[j].y
  const side = (turn > 0 ? 1 : -1) * (island ? -1 : 1), pts: P[] = []
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], l = Math.hypot(b.x - a.x, b.y - a.y), n = Math.max(1, Math.round(l / STEP_M))
    if (l > 0.3) for (let k = 0; k < n; k++) pts.push({ x: a.x + ((b.x - a.x) * k) / n, y: a.y + ((b.y - a.y) * k) / n })
  }
  if (pts.length < 6) return []
  const runs: BandPoint[][] = [[]], n = pts.length
  for (let i = 0; i <= n; i++) {
    const p = pts[i % n], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], l = Math.hypot(b.x - a.x, b.y - a.y) || 1, out = { x: ((b.y - a.y) / l) * side, y: (-(b.x - a.x) / l) * side }
    if (Math.hypot(p.x, p.y) > REACH_M || !bare(p.x + out.x * 3, p.y + out.y * 3)) { if (runs[runs.length - 1].length) runs.push([]); continue }
    let wide = 1.5
    while (wide < BAND_WIDEST_M && !(groundM(p.x + out.x * wide, p.y + out.y * wide) > levelM + BAND_M)) wide += 1.5
    runs[runs.length - 1].push({ p, n: out, wideM: Math.min(BAND_WIDEST_M, wide) })
  }
  return runs.filter((r) => r.length > 1).map((r) => r.map((q, i) => ({ ...q, wideM: (r[Math.max(0, i - 1)].wideM + q.wideM * 2 + r[Math.min(r.length - 1, i + 1)].wideM) / 4 })))
}

export function buildReservoirShores(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, levelOf: (ring: ReadonlyArray<{ lat: number; lon: number }>) => number): THREE.Group | null {
  if (!opts.sampleGroundM) return null
  const mine = features.filter((f) => f.kind === 'water' && f.style.waterBody === 'reservoir' && f.ring && f.ring.length > 5 && !f.waterCourse && !f.waterJoin)
  if (mine.length === 0) return null
  const L = localFrame(opts), dams = features.filter((f) => f.style.infra?.kind === 'dam' && f.ring).map((f) => f.ring!.map(L.toLocal))
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  for (const f of mine) {
    const outer = f.ring!.map(L.toLocal)
    let area = 0
    for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) area += outer[j].x * outer[i].y - outer[i].x * outer[j].y
    if (Math.abs(area) / 2 < LEAST_M2) continue
    const on = ringTester(outer), level = levelOf(f.ring!), base = L.frame.zAtElevationM(level) / L.mToN
    const bare = (x: number, y: number): boolean => !L.excluded({ x, y }) && !dams.some((r) => toOutline(x, y, r) < 16)
    const rings: Array<[P[], boolean]> = [[outer, false], ...(f.holes ?? []).map((h): [P[], boolean] => [h.map(L.toLocal), true])]
    for (const [ring, island] of rings) for (const run of bandAlong(ring, island, base, (x, y) => L.groundM({ x, y }), (x, y) => bare(x, y) && (island || !on(x, y)))) {
      const ACROSS = [-0.06, 0.3, 0.7, 1.08], first = pos.length / 3
      run.forEach(({ p, n, wideM }, i) => ACROSS.forEach((a, k) => {
        const x = p.x + n.x * wideM * a, y = p.y + n.y * wideM * a, g = L.groundM({ x, y }), shade = 0.86 + 0.26 * variate(`${f.id}:${i}:${k}`, 1)
        pos.push(x, y, Math.max(base + 0.02, g) + 0.1)
        // Damp and dark at the water, bleached above, gone into the grass at the top.
        const tone = k === 0 ? [0.27, 0.24, 0.19] : k === 1 ? [0.45, 0.41, 0.33] : [0.52, 0.48, 0.39]
        col.push(tone[0] * shade, tone[1] * shade, tone[2] * shade, k === 3 ? 0 : k === 2 ? 0.75 + 0.25 * variate(`${f.id}:${i}`, 2) : 1)
        if (i > 0 && k > 0) { const v = first + i * 4 + k; idx.push(v - 5, v - 4, v - 1, v - 1, v - 4, v) }
      }))
    }
  }
  if (idx.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx)
  g.computeVertexNormals(); g.computeBoundingSphere()
  // Either way round the shore was drawn, the light is on its upper side.
  const n = g.getAttribute('normal')
  for (let i = 0; i < n.count; i++) if (n.getZ(i) < 0) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i))
  const mesh = new THREE.Mesh(g, applyGroundDepthNudge(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95, metalness: 0, transparent: true, depthWrite: false, side: THREE.DoubleSide, name: 'osm-reservoir-shore', polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 })))
  mesh.name = 'osm-reservoir-shore'
  // Over the lawns and the woods, under the water.
  mesh.renderOrder = 2.6
  const group = L.group('osm-reservoir-shores')
  group.userData.estimated = 'The shore is the map\'s; how far the water has gone down from it is a usual figure, not today\'s.'
  group.add(mesh)
  return group
}
