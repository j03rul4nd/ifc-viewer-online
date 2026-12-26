// ─── dam-mesh ─────────────────────────────────────────────────────────────────
// A dam as built: the crest with its road and parapets, the wall to the lake, and the
// downstream face in the lifts and blocks it was poured in (or the grass and the stone of an
// embankment). Its lines are dam-plan's.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { resample, damSurfaceM, planDam, type DamPlan, type DamStation, type P } from './dam-plan'
import { ringTester } from './pond-carve'
import { variate } from './feature-variation'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
const CONCRETE: C = [0.56, 0.54, 0.49], KERB: C = [0.60, 0.59, 0.55], ROAD: C = [0.20, 0.20, 0.21], GRASS: C = [0.24, 0.30, 0.14], STONE: C = [0.40, 0.38, 0.35], STEEL: C = [0.13, 0.19, 0.22]
/** Between stations, metres (dam-plan). */
const STATION_M = 4

/** Every dam of the district, or none. `surveyM`: the elevation as measured, metres. */
export function dams(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P, surveyM: (x: number, y: number) => number): DamPlan[] {
  const mine = features.filter((f) => f.style.infra?.kind === 'dam' && f.ring)
  if (mine.length === 0) return []
  const water = features.filter((f) => f.kind === 'water' && f.ring && !f.waterCourse && !f.waterJoin && f.ring.length >= 3).map((f) => ({ on: ringTester(f.ring!.map(toLocal)), holes: (f.holes ?? []).map((h) => ringTester(h.map(toLocal))) }))
  const wet = (x: number, y: number): boolean => water.some((w) => w.on(x, y) && !w.holes.some((h) => h(x, y)))
  const roads = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length > 1 && f.widthM && f.style.roadClass === 'vehicular').map((f) => ({ widthM: f.widthM!, pts: resample(f.ring!.map(toLocal), 3) }))
  const out: DamPlan[] = []
  for (const f of mine) {
    const r = f.ring!.map(toLocal), on = ringTester(r), closed = r.length > 4 && Math.hypot(r[0].x - r[r.length - 1].x, r[0].y - r[r.length - 1].y) < 0.1
    if (Math.min(...r.map((p) => Math.hypot(p.x, p.y))) > 1100) continue
    let road: { pts: P[]; halfM: number } | undefined
    for (const w of roads) {
      // Along it and not merely across: thirty metres of its line in the outline, or by the crest's.
      const mine = w.pts.filter((p) => (closed ? on(p.x, p.y) : r.some((a, i) => { const b = r[i + 1]; if (!b) return false; const dx = b.x - a.x, dy = b.y - a.y, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(a.x + dx * t - p.x, a.y + dy * t - p.y) < 10 })))
      if (mine.length >= 10 && (!road || w.widthM / 2 > road.halfM)) road = { pts: mine, halfM: w.widthM / 2 }
    }
    const plan = planDam(f.id, f.style.infra!, r, closed, { groundM: surveyM, wet, ...(road ? { road } : {}) })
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
    const ribs = plan.type === 'buttress', back = 0.16
    const rows = Math.max(3, Math.min(56, Math.round(fall / (earth ? 6 : 3)))), blocks = 4
    for (let r = 0; r < rows; r++) {
      // Between buttresses the face is the thin deck they carry, far behind their edges.
      const d = (s: DamStation, k: number): number => W + (ribs ? (plan.crestM - s.footM) * back : s.reachM - W) * Math.pow(k / rows, earth || ribs ? 1 : 1.15)
      const z = (s: DamStation, k: number): number => (k >= rows ? Z(s.footM) - 3 : ribs ? Z(plan.crestM - ((plan.crestM - s.footM) * k) / rows) : Z(damSurfaceM(plan, s, d(s, k))))
      const shade = (i: number): number => {
        if (earth) return 0.88 + 0.24 * variate(`${plan.id}:${r}:${i}`, 1)
        const streak = 0.90 + 0.13 * variate(`${plan.id}:${Math.floor(i / 2)}`, 2) * (0.5 + (0.5 * r) / rows)
        return streak * (0.95 + 0.08 * variate(`${plan.id}:${Math.floor(i / blocks)}:${r >> 1}`, 3)) * (i % blocks === 0 ? 0.93 : 1) * (r % 2 ? 1 : 0.985)
      }
      strip((s) => [d(s, r), z(s, r)], (s) => [d(s, r + 1), z(s, r + 1)], earth && r >= rows - 1 ? STONE : body, shade)
      if (r % 12 === 11) yield
    }
    /** A place on the face between two stations: `d` from the crest's upstream edge, `up` over the surface there. */
    const on = (i: number, d: number, up = 0): [number, number, number] => {
      const a = S[Math.max(0, Math.min(S.length - 1, Math.floor(i)))], b = S[Math.max(0, Math.min(S.length - 1, Math.floor(i) + 1))], t = i - Math.floor(i), mix = (p: number, q: number): number => p + (q - p) * t
      const za = damSurfaceM(plan, a, Math.min(d, a.reachM)), zb = damSurfaceM(plan, b, Math.min(d, b.reachM))
      return [mix(a.x + a.nx * d, b.x + b.nx * d), mix(a.y + a.ny * d, b.y + b.ny * d), Z(mix(za, zb)) + up]
    }
    const quad = (a: readonly number[], b: readonly number[], c: readonly number[], d: readonly number[], tone: C, k = 1): void => { const v = put(a[0], a[1], a[2], tone, k); put(b[0], b[1], b[2], tone, k); put(c[0], c[1], c[2], tone, k); put(d[0], d[1], d[2], tone, k); idx.push(v, v + 1, v + 2, v, v + 2, v + 3) }
    /** A wall that stands out of the face, down it from `d0` to `d1` (shares of the reach), square to the crest. */
    const fin = (i: number, d0: number, d1: number, high: number, thick: number, tone: C, deep = 0.4): void => {
      const half = thick / STATION_M / 2, n = Math.max(2, Math.round((d1 - d0) * 12)), reach = S[Math.max(0, Math.min(S.length - 1, Math.round(i)))].reachM
      for (let k = 0; k < n; k++) {
        const p = d0 * reach + ((d1 - d0) * reach * k) / n, q = d0 * reach + ((d1 - d0) * reach * (k + 1)) / n
        const a = [on(i - half, p, high), on(i - half, q, high), on(i + half, q, high), on(i + half, p, high)], b = [on(i - half, p, -deep), on(i - half, q, -deep), on(i + half, q, -deep), on(i + half, p, -deep)]
        quad(a[0], a[1], a[2], a[3], tone, 1.05); quad(a[0], b[0], b[1], a[1], tone, 0.9); quad(a[3], a[2], b[2], b[3], tone, 0.86)
        if (k === n - 1) quad(a[1], b[1], b[2], a[2], tone, 0.95)
        if (k === 0) quad(a[0], a[3], b[3], b[0], tone, 0.95)
      }
    }
    if (ribs) for (let i = 1; i < S.length - 1; i += 2) {
      // One buttress: a triangle from the crest to its own foot, two and a half metres thick.
      const s = S[i], H = plan.crestM - s.footM
      if (H < 5) continue
      const half = 1.25 / STATION_M, n = 8, deck = (k: number): number => W + H * back * k - 0.3, edge = (k: number): number => W + (s.reachM - W) * k, zz = (k: number): number => Z(plan.crestM - H * k) - (k === 1 ? 2 : 0)
      const at3 = (o: number, d: number, k: number): number[] => { const p = on(i + o, d); return [p[0], p[1], zz(k)] }
      for (let k = 0; k < n; k++) {
        const a = k / n, b = (k + 1) / n
        for (const o of [-half, half]) quad(at3(o, deck(a), a), at3(o, edge(a), a), at3(o, edge(b), b), at3(o, deck(b), b), CONCRETE, o < 0 ? 0.92 : 0.84)
        quad(at3(-half, edge(a), a), at3(half, edge(a), a), at3(half, edge(b), b), at3(-half, edge(b), b), CONCRETE, 1.04)
      }
    }
    if (plan.spill) {
      // Gates between piers under the road, a smooth chute between two walls, and a lip that throws the water clear.
      const { from, to, bays } = plan.spill, each = (to - from) / bays, crestD = W / S[Math.round((from + to) / 2)].reachM
      for (const i of [from, to]) fin(i, crestD * 0.9, 1, 2.4, 0.9, KERB)
      for (let k = 1; k < bays; k++) fin(from + k * each, crestD * 0.9, Math.min(0.6, crestD + 0.2), 2.2, 1.7, KERB)
      const gate = Math.min(7, fall * 0.22)
      for (let k = 0; k < bays; k++) {
        const a = from + k * each + 0.22, b = from + (k + 1) * each - 0.22, out = W + 0.25
        const p = on(a, out), q = on(b, out)
        quad([p[0], p[1], top - 1], [q[0], q[1], top - 1], [...on(b, out + 0.9).slice(0, 2), top - 1 - gate], [...on(a, out + 0.9).slice(0, 2), top - 1 - gate], STEEL)
        for (let r = 1; r < 4; r++) { const z = top - 1 - (gate * r) / 4, o = out + 0.35 + (0.9 * r) / 4; quad([...on(a, o).slice(0, 2), z], [...on(b, o).slice(0, 2), z], [...on(b, o).slice(0, 2), z - 0.35], [...on(a, o).slice(0, 2), z - 0.35], STEEL, 0.7) }
      }
      for (let i = from; i < to; i++) {
        const reach = Math.max(S[i].reachM, S[i + 1].reachM), n = 10
        for (let k = 0; k < n; k++) { const a = W + 1.4 + (reach - W - 1.4) * (k / n), b = W + 1.4 + (reach - W - 1.4) * ((k + 1) / n), wet = 0.80 + 0.12 * variate(`${plan.id}:c${i}`, 4) - 0.1 * (k / n); quad(on(i, a, 0.18), on(i + 1, a, 0.18), on(i + 1, b, 0.18), on(i, b, 0.18), CONCRETE, wet) }
        const lip = on(i, reach, 0.18), lip2 = on(i + 1, reach, 0.18), o = on(i, reach + 5), o2 = on(i + 1, reach + 5)
        quad(lip, lip2, [o2[0], o2[1], lip2[2] + 1.8], [o[0], o[1], lip[2] + 1.8], CONCRETE, 0.86); quad([o[0], o[1], lip[2] + 1.8], [o2[0], o2[1], lip2[2] + 1.8], [o2[0], o2[1], lip2[2] - 6], [o[0], o[1], lip[2] - 6], CONCRETE, 0.78)
      }
    }
    // The toe: a walk along the foot, where the face meets the floor of the valley.
    if (!earth && fall > 8 && !ribs) {
      const y = S.map((s) => Z(s.footM) + 0.6), index = new Map(S.map((s, i) => [s, i])), h = (s: DamStation): number => y[index.get(s)!]
      strip((s) => [s.reachM - 1.5, h(s)], (s) => [s.reachM + 3, h(s)], KERB); strip((s) => [s.reachM + 3, h(s)], (s) => [s.reachM + 3, h(s) - 6], CONCRETE, () => 0.86)
    }
    // To the lake: down past the water.
    const under = Z(plan.heldM) - 8
    if (earth) strip((s) => [-(top - under) * 2.2, under], () => [0, top], STONE, (i) => 0.85 + 0.3 * variate(`${plan.id}:u${i}`, 1))
    else {
      // Bleached where the lake has been, dark where it has just left.
      const wet = Z(plan.heldM) + 0.35
      strip(() => [0, under], () => [0, wet], CONCRETE, () => 0.62); strip(() => [0, wet], () => [0, top], CONCRETE, (i) => (i % blocks === 0 ? 1.0 : 1.1))
    }
    // The crest: walk, road, walk, between two parapets.
    const walk = Math.min(1.6, W * 0.18), wall = 0.35, high = earth ? 0.5 : 1.1, deck = top - 0.04, kerb = 0.12
    strip(() => [walk, deck], () => [W - walk, deck], W > 5 ? ROAD : KERB)
    if (W > 6) strip(() => [W / 2 - 0.07, deck + 0.02], () => [W / 2 + 0.07, deck + 0.02], [0.62, 0.62, 0.6])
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
  group.userData.estimated = 'The crest and the foot are read from the relief and the water; the profile between them, the gates and the chute are the usual ones of its type.'
  group.userData.dams = plans.map((p) => ({ id: p.id, type: p.type, crestM: Math.round(p.crestM), fallM: Math.round(p.crestM - Math.min(...p.stations.map((s) => s.footM))), spillway: p.spill !== undefined, estimated: true }))
  group.add(mesh)
  return group
}
