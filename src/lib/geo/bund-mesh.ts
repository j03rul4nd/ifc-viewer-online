// ─── bund-mesh ────────────────────────────────────────────────────────────────
// The low earth dykes round the tanks of a farm, that would hold their oil if one of them
// burst. The map calls them embankments, as it calls the side of a raised railway: one is a
// bund when it runs round or beside storage tanks. A trapezium of grass with a path on top,
// ramped down where a road goes over it. Its height is the usual one, never measured.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { wallLine } from './wall-plan'
import { variate } from './feature-variation'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type V = { x: number; y: number }
type C = readonly [number, number, number]
export const BUND = { highM: 1.8, crestM: 1.4, slope: 1.7 }
/** A dyke further than this from every tank is somebody else's. */
const BESIDE_M = 75
const GRASS: C = [0.225, 0.27, 0.13], CREST: C = [0.40, 0.37, 0.30]

export function* bundSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const dykes = features.filter((f) => f.style.infra?.kind === 'bund' && f.ring)
  if (dykes.length === 0) return null
  const L = localFrame(opts), centre = (r: V[]): V => ({ x: r.reduce((a, p) => a + p.x, 0) / r.length, y: r.reduce((a, p) => a + p.y, 0) / r.length })
  const tanks = features.filter((f) => f.kind === 'building' && /^(tank|gas-tank)$/.test(f.style.monument ?? '') && f.ring).map((f) => { const r = f.ring!.map(L.toLocal), c = centre(r); return { ...c, r: Math.hypot(r[0].x - c.x, r[0].y - c.y) } })
  if (tanks.length === 0) return null
  const roads = features.filter((f) => f.kind === 'road' && f.ring).map((f) => { const r = f.ring!.map(L.toLocal); return { r, w: (f.widthM ?? 4) / 2, x0: Math.min(...r.map((p) => p.x)) - 9, x1: Math.max(...r.map((p) => p.x)) + 9, y0: Math.min(...r.map((p) => p.y)) - 9, y1: Math.max(...r.map((p) => p.y)) + 9 } })
  const roadM = (p: V): number => {
    let best = Infinity
    for (const { r, w, x0, x1, y0, y1 } of roads) if (p.x > x0 && p.x < x1 && p.y > y0 && p.y < y1) for (let i = 1; i < r.length; i++) {
      const a = r[i - 1], b = r[i]
      if (Math.min(a.x, b.x) - 9 > p.x || Math.max(a.x, b.x) + 9 < p.x || Math.min(a.y, b.y) - 9 > p.y || Math.max(a.y, b.y) + 9 < p.y) continue
      const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
      best = Math.min(best, Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t) - w)
    }
    return best
  }
  yield
  const pos: number[] = [], col: number[] = [], idx: number[] = [], ids: string[] = []
  for (const f of dykes) {
    const pts = wallLine(f.ring!.map(L.toLocal), 5)
    if (pts.length < 2 || Math.min(...pts.map((p) => Math.hypot(p.x, p.y))) > 1500) continue
    if (!pts.some((p) => tanks.some((t) => Math.hypot(t.x - p.x, t.y - p.y) < t.r + BESIDE_M))) continue
    const closed = Math.hypot(pts[0].x - pts[pts.length - 1].x, pts[0].y - pts[pts.length - 1].y) < 0.2, base = pos.length / 3
    pts.forEach((p, i) => {
      // Down to the road where one goes over, and at a loose end.
      const end = closed ? 9 : Math.min(p.s, pts[pts.length - 1].s - p.s) / BUND.slope + 0.2, over = (roadM(p) + 0.5) / 2.4
      const h = L.excluded(p) ? 0 : BUND.highM * Math.max(0, Math.min(1, end, over)), half = BUND.crestM / 2, foot = half + h * BUND.slope
      const profile: ReadonlyArray<readonly [number, number, C]> = [[-foot - 0.5, -0.5, GRASS], [-half, h, GRASS], [-half + 0.1, h + 0.02, CREST], [half - 0.1, h + 0.02, CREST], [half, h, GRASS], [foot + 0.5, -0.5, GRASS]]
      const mid = L.groundM(p)
      profile.forEach(([d, z, tone], k) => {
        const x = p.x + p.nx * d, y = p.y + p.ny * d, g = k === 0 || k === 5 ? L.groundM({ x, y }) : mid, v = 0.85 + 0.3 * variate(`${f.id}:${i}:${k > 2 ? 1 : 0}`, 1)
        // With nothing of it left it goes under the ground, not along it.
        pos.push(x, y, g + (h < 0.1 && z > 0 ? -0.3 : z)); col.push(tone[0] * v, tone[1] * v, tone[2] * v)
        if (i > 0 && k > 0) { const a = base + (i - 1) * 6 + k - 1, b = base + i * 6 + k - 1; idx.push(a, a + 1, b, a + 1, b + 1, b) }
      })
    })
    ids.push(f.id)
    yield
  }
  if (idx.length === 0 || pos.some((v) => !Number.isFinite(v))) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  g.computeVertexNormals(); g.computeBoundingSphere()
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.97, metalness: 0, side: THREE.DoubleSide, name: 'osm-bund' }))
  mesh.name = 'osm-bunds'
  const group = L.group('osm-bunds')
  group.userData.estimated = 'The line is the map\'s; the height of the dyke is the usual one round a tank farm, not measured.'
  group.userData.bunds = ids
  group.add(mesh)
  return group
}
