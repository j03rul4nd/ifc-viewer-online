// ─── dam-mesh ─────────────────────────────────────────────────────────────────
// A dam as built: the crest with its road and parapets, the wall to the lake, and the
// downstream face in the lifts and blocks it was poured in (or the grass and the stone of an
// embankment). Its lines are dam-plan's.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { damSurfaceM, planDam, type DamPlan, type DamStation, type P } from './dam-plan'
import { ringTester } from './pond-carve'
import { variate } from './feature-variation'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
const CONCRETE: C = [0.56, 0.54, 0.49], KERB: C = [0.60, 0.59, 0.55], ROAD: C = [0.20, 0.20, 0.21], GRASS: C = [0.24, 0.30, 0.14], STONE: C = [0.40, 0.38, 0.35]

/** Every dam of the district, or none. `surveyM`: the elevation as measured, metres. */
export function dams(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P, surveyM: (x: number, y: number) => number): DamPlan[] {
  const mine = features.filter((f) => f.style.infra?.kind === 'dam' && f.ring)
  if (mine.length === 0) return []
  const water = features.filter((f) => f.kind === 'water' && f.ring && !f.waterCourse && !f.waterJoin && f.ring.length >= 3).map((f) => ({ on: ringTester(f.ring!.map(toLocal)), holes: (f.holes ?? []).map((h) => ringTester(h.map(toLocal))) }))
  const wet = (x: number, y: number): boolean => water.some((w) => w.on(x, y) && !w.holes.some((h) => h(x, y)))
  const out: DamPlan[] = []
  for (const f of mine) {
    const r = f.ring!.map(toLocal), closed = r.length > 4 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.1
    if (Math.min(...r.map((p) => Math.hypot(p.x, p.y))) > 1100) continue
    const plan = planDam(f.id, f.style.infra!, r, closed, { groundM: surveyM, wet })
    if (plan) out.push(plan)
  }
  return out
}

export function* damSteps(plans: ReadonlyArray<DamPlan>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  if (plans.length === 0) return null
  const L = localFrame(opts), Z = (m: number): number => L.frame.zAtElevationM(m) / L.mToN
  const pos: number[] = [], col: number[] = [], idx: number[] = []
  const put = (x: number, y: number, z: number, c: C, k: number): number => { pos.push(x, y, z); col.push(c[0] * k, c[1] * k, c[2] * k); return pos.length / 3 - 1 }
  for (const plan of plans) {
    const S = plan.stations, earth = plan.type === 'embankment', body = earth ? GRASS : CONCRETE
    if (S.some((s) => L.excluded({ x: s.x + s.nx * plan.widthM * 0.5, y: s.y + s.ny * plan.widthM * 0.5 }))) continue
    const W = plan.widthM, top = Z(plan.crestM), at = (s: DamStation, d: number): P => ({ x: s.x + s.nx * d, y: s.y + s.ny * d })
    const fall = Math.max(...S.map((s) => plan.crestM - s.footM))
    /** A strip along the whole crest between two cross positions: each an offset and a height. */
    const strip = (a: (s: DamStation, i: number) => readonly [number, number], b: (s: DamStation, i: number) => readonly [number, number], tone: C, shade = (_i: number): number => 1): void => {
      let was = -1
      S.forEach((s, i) => {
        const [d0, z0] = a(s, i), [d1, z1] = b(s, i), p = at(s, d0), q = at(s, d1), k = shade(i)
        const v = put(p.x, p.y, z0, tone, k); put(q.x, q.y, z1, tone, k)
        if (was >= 0) idx.push(was, v, was + 1, was + 1, v, v + 1)
        was = v
      })
    }
    // The face, course by course: each a poured lift, each block of it its own grey, streaked by water.
    const rows = Math.max(3, Math.min(56, Math.round(fall / (earth ? 6 : 3)))), blocks = 4
    for (let r = 0; r < rows; r++) {
      const d = (s: DamStation, k: number): number => W + (s.reachM - W) * Math.pow(k / rows, earth ? 1 : 1.15)
      const z = (s: DamStation, k: number): number => (k >= rows ? Z(s.footM) - 3 : Z(damSurfaceM(plan, s, d(s, k))))
      const shade = (i: number): number => {
        if (earth) return 0.88 + 0.24 * variate(`${plan.id}:${r}:${i}`, 1)
        const streak = 0.90 + 0.13 * variate(`${plan.id}:${Math.floor(i / 2)}`, 2) * (0.5 + (0.5 * r) / rows)
        return streak * (0.95 + 0.08 * variate(`${plan.id}:${Math.floor(i / blocks)}:${r >> 1}`, 3)) * (i % blocks === 0 ? 0.93 : 1) * (r % 2 ? 1 : 0.985)
      }
      strip((s) => [d(s, r), z(s, r)], (s) => [d(s, r + 1), z(s, r + 1)], earth && r >= rows - 1 ? STONE : body, shade)
      if (r % 12 === 11) yield
    }
    // The toe: a walk along the foot, where the face meets ground that was never cut for it.
    if (!earth && fall > 8) {
      const seat = S.map((s) => { const g = [1, 4, 8].map((d) => { const p = at(s, s.reachM + d); return L.groundM(p) }); return Math.max(Z(s.footM), ...g.filter(Number.isFinite)) + 0.7 })
      const toe = seat.map((_, i) => { let v = 0, n = 0; for (let k = Math.max(0, i - 2); k <= Math.min(seat.length - 1, i + 2); k++) { v += seat[k]; n++ } return Math.min(top - 1, Math.max(v / n, seat[i])) })
      const index = new Map(S.map((s, i) => [s, i])), y = (s: DamStation): number => toe[index.get(s)!]
      strip((s) => [s.reachM - 7, y(s)], (s) => [s.reachM + 7, y(s)], KERB); strip((s) => [s.reachM + 7, y(s)], (s) => [s.reachM + 7, y(s) - 12], CONCRETE, () => 0.9)
      strip((s) => [s.reachM + 6.7, y(s) + 1], (s) => [s.reachM + 7, y(s) + 1], KERB, () => 1.06); strip((s) => [s.reachM + 7, y(s) + 1], (s) => [s.reachM + 7, y(s)], KERB); strip((s) => [s.reachM + 6.7, y(s)], (s) => [s.reachM + 6.7, y(s) + 1], KERB, () => 0.95)
    }
    // To the lake: down past the water.
    const under = Z(plan.heldM) - 8
    if (earth) strip((s) => [-(top - under) * 2.2, under], () => [0, top], STONE, (i) => 0.85 + 0.3 * variate(`${plan.id}:u${i}`, 1))
    else strip(() => [0, under], () => [0, top], CONCRETE, (i) => (i % blocks === 0 ? 0.88 : 0.96))
    // The crest: walk, road, walk, between two parapets.
    const walk = Math.min(1.6, W * 0.18), wall = 0.35, high = earth ? 0.5 : 1.1, deck = top - 0.04, kerb = 0.12
    strip(() => [walk, deck], () => [W - walk, deck], W > 5 ? ROAD : KERB)
    for (const [a, b] of [[wall, walk], [W - walk, W - wall]] as const) strip(() => [a, deck + kerb], () => [b, deck + kerb], KERB)
    strip(() => [walk, deck + kerb], () => [walk, deck], KERB); strip(() => [W - walk, deck], () => [W - walk, deck + kerb], KERB)
    for (const o of [0, W - wall]) {
      strip(() => [o, top - 0.6], () => [o, top + high], KERB); strip(() => [o, top + high], () => [o + wall, top + high], KERB, () => 1.06); strip(() => [o + wall, top + high], () => [o + wall, top - 0.6], KERB)
    }
    // Its two ends, closed.
    for (const e of [S[0], S[S.length - 1]]) {
      const n = 10, dirt = body
      for (let k = 0; k < n; k++) {
        const d0 = (e.reachM * k) / n, d1 = (e.reachM * (k + 1)) / n, p = at(e, d0), q = at(e, d1), base = Z(Math.min(e.footM, plan.crestM - 4)) - 3
        const v = put(p.x, p.y, Z(damSurfaceM(plan, e, d0)), dirt, 0.9); put(q.x, q.y, Z(damSurfaceM(plan, e, d1)), dirt, 0.9); put(q.x, q.y, base, dirt, 0.8); put(p.x, p.y, base, dirt, 0.8)
        idx.push(v, v + 1, v + 2, v, v + 2, v + 3)
      }
    }
    yield
  }
  if (idx.length === 0) return null
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx)
  g.computeVertexNormals(); g.computeBoundingSphere()
  const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, metalness: 0, side: THREE.DoubleSide, name: 'osm-dam' }))
  mesh.name = 'osm-dam'
  mesh.renderOrder = 4
  const group = L.group('osm-dams')
  group.userData.estimated = 'The crest and the foot are read from the relief and the water; the profile between them is the usual one of its type.'
  group.userData.dams = plans.map((p) => ({ id: p.id, type: p.type, crestM: Math.round(p.crestM), fallM: Math.round(p.crestM - Math.min(...p.stations.map((s) => s.footM))), estimated: true }))
  group.add(mesh)
  return group
}
