// ─── pool-mesh ────────────────────────────────────────────────────────────────
// Swimming pools as built: water in a tiled basin, the coping, the deck, and what people use
// there. Two draws for all of them, and one for each kind of thing that stands round them.
// What a pool is and where things go is pool-plan's; the look of the water pool-shader's.

import * as THREE from 'three'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { applyGroundDepthNudge } from './ground-depth-nudge'
import { poolDeckMaterial, poolWaterMaterial, POOL_ORDER } from './pool-shader'
import { DECK_LIFT_M, WATER_DOWN_M, areaOf, outwards, planPool, poolLevelM, type P, type PoolPlan, type PoolUse, type Spot } from './pool-plan'
import { ringTester } from './pond-carve'
import { ShapeBuilder } from './port-shapes'
import { subdivideMesh, type Face } from './surface-tessellation'
import { isShanghai } from './shanghai-region'
import { variate } from './feature-variation'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
type ToLocal = (p: { lat: number; lon: number }) => P

export interface PlacedPool { plan: PoolPlan; levelM: number; /** Stands on a building: the height of that roof over its ground. */ onRoof?: boolean }

/** Pools are looked at from near. */
const REACH_M = 1200
const MOST = 260
const HOTEL_M = 70

interface Planned { plan: PoolPlan; /** The building it stands on. */ host?: { r: P[]; heightM: number } }
const known = new WeakMap<ReadonlyArray<OsmFeature>, { at: string; plans: Planned[] }>()

/** Every pool of the district with its height, metres of elevation as surveyed. */
export function pools(features: ReadonlyArray<OsmFeature>, toLocal: ToLocal, surveyM: (x: number, y: number) => number): PlacedPool[] {
  // The ground and the layer ask for the same ones.
  const o = toLocal({ lat: 0, lon: 0 }), at = `${o.x.toFixed(1)},${o.y.toFixed(1)}`
  let hit = known.get(features)
  if (!hit || hit.at !== at) known.set(features, hit = { at, plans: plansOf(features, toLocal) })
  const out: PlacedPool[] = []
  for (const { plan, host } of hit.plans) {
    const levelM = host ? Math.min(...host.r.map((p) => surveyM(p.x, p.y)).filter(Number.isFinite)) + host.heightM + 0.35 : poolLevelM(plan, surveyM)
    if (Number.isFinite(levelM)) out.push({ plan, levelM, onRoof: host ? true : undefined })
  }
  // One terrace for the pools of one garden, not steps of a hand between them.
  for (let i = 0; i < out.length; i++) for (let j = 0; j < i; j++) {
    const p = out[i].plan, q = out[j].plan
    if (out[i].onRoof || out[j].onRoof || Math.abs(out[i].levelM - out[j].levelM) > 0.35 || Math.hypot(p.ring[0].x - q.ring[0].x, p.ring[0].y - q.ring[0].y) > p.box.lengthM + p.box.widthM + q.box.lengthM + q.box.widthM + 12) continue
    if (p.outer.some((a) => q.outer.some((b) => Math.hypot(a.x - b.x, a.y - b.y) < 3))) out[i].levelM = out[j].levelM = Math.max(out[i].levelM, out[j].levelM)
  }
  return out
}

function plansOf(features: ReadonlyArray<OsmFeature>, toLocal: ToLocal): Planned[] {
  const mine = features.filter((f) => f.style.infra?.kind === 'pool' && f.ring && f.ring.length > 2).map((f) => ({ f, r: f.ring!.map(toLocal) }))
    .filter(({ r }) => Math.min(...r.map((p) => Math.hypot(p.x, p.y))) < REACH_M).slice(0, MOST)
  if (mine.length === 0) return []
  const boxed = (r: P[]) => { const xs = r.map((p) => p.x), ys = r.map((p) => p.y); return { r, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }
  const all = mine.map(({ r }) => ({ ...boxed(r), on: ringTester(r) }))
  const x0 = Math.min(...all.map((b) => b.x0)) - 90, x1 = Math.max(...all.map((b) => b.x1)) + 90, y0 = Math.min(...all.map((b) => b.y0)) - 90, y1 = Math.max(...all.map((b) => b.y1)) + 90
  const near = (b: { x0: number; x1: number; y0: number; y1: number }): boolean => b.x1 > x0 && b.x0 < x1 && b.y1 > y0 && b.y0 < y1
  const houses = features.filter((f) => f.kind === 'building' && f.ring && f.ring.length > 2).map((f) => ({ f, ...boxed(f.ring!.map(toLocal)) })).filter(near).map((b) => ({ ...b, on: ringTester(b.r) }))
  const ways = features.filter((f) => f.kind === 'road' && f.ring && f.ring.length > 1 && f.widthM && f.vertical?.structure !== 'tunnel').map((f) => ({ half: f.widthM! / 2 + (f.style.roadClass === 'vehicular' ? 0.8 : 0.1), ...boxed(f.ring!.map(toLocal)) })).filter(near)
  const out: Planned[] = []
  mine.forEach(({ f, r }, k) => {
    const b = all[k], reach = 8, by = (o: { x0: number; x1: number; y0: number; y1: number }, m: number): boolean => o.x1 > b.x0 - m && o.x0 < b.x1 + m && o.y1 > b.y0 - m && o.y0 < b.y1 + m
    const cx = r.reduce((a, p) => a + p.x, 0) / r.length, cy = r.reduce((a, p) => a + p.y, 0) / r.length, tags = f.style.infra!.pool!
    const under = houses.filter((h) => by(h, 0) && h.on(cx, cy) && !(f.id.startsWith(h.f.id)))
    // Under a roof, unless its own tags put it on top of it.
    const host = under.sort((p, q) => q.f.height.heightM - p.f.height.heightM)[0]
    if (host && !tags.roof) return
    const walls = houses.filter((h) => by(h, reach) && !(host && under.includes(h))), roads = host ? [] : ways.filter((w) => by(w, reach)), others = all.filter((o, i) => i !== k && by(o, reach))
    const taken = (x: number, y: number): boolean => (host ? !host.on(x, y) : false)
      || walls.some((h) => x >= h.x0 && x <= h.x1 && y >= h.y0 && y <= h.y1 && h.on(x, y))
      || others.some((o) => x >= o.x0 - 1.2 && x <= o.x1 + 1.2 && y >= o.y0 - 1.2 && y <= o.y1 + 1.2 && [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].some(([i, j]) => o.on(x + i * 1.2, y + j * 1.2)))
      || roads.some(({ r: line, half }) => line.some((q, i) => {
        if (i === 0) return false
        const a = line[i - 1], dx = q.x - a.x, dy = q.y - a.y, t = Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        const ex = x - a.x - dx * t, ey = y - a.y - dy * t
        return ex * ex + ey * ey < half * half
      }))
    const byHotel = houses.some((h) => by(h, HOTEL_M) && h.f.label === 'Hotel')
    const plan = planPool(f.id, tags, r, (f.holes ?? []).map((h) => h.map(toLocal)), { taken, byHotel })
    if (!plan) return
    out.push({ plan, ...(host ? { host: { r: host.r, heightM: host.f.height.heightM } } : {}) })
  })
  return out
}

/** Linear colours of the tiles, by use: what the water takes its own from. */
const TILE: Record<PoolUse, C> = {
  lap: [0.40, 0.60, 0.67], hotel: [0.33, 0.55, 0.61], shared: [0.36, 0.56, 0.63], private: [0.38, 0.56, 0.60], kids: [0.46, 0.63, 0.66], wave: [0.58, 0.64, 0.58], lazy: [0.36, 0.56, 0.61], spa: [0.44, 0.58, 0.62], basin: [0.27, 0.34, 0.33],
}
/** Floors, by use: pale tile, warm stone, wood. */
const FLOOR: Record<PoolUse, ReadonlyArray<C>> = {
  lap: [[0.56, 0.55, 0.52]], hotel: [[0.58, 0.50, 0.39], [0.62, 0.57, 0.48], [0.50, 0.36, 0.26]], shared: [[0.54, 0.49, 0.41], [0.47, 0.34, 0.25]], private: [[0.56, 0.51, 0.44], [0.30, 0.19, 0.115], [0.46, 0.33, 0.25]],
  kids: [[0.60, 0.53, 0.42]], wave: [[0.63, 0.55, 0.42]], lazy: [[0.57, 0.50, 0.40]], spa: [[0.52, 0.48, 0.42]], basin: [[0.46, 0.44, 0.41]],
}
/** The largest island that is one bed, m². */
const PLANTED_M2 = 120
const COPING: C = [0.70, 0.68, 0.63], BAND: C = [0.10, 0.27, 0.40]
const CLOTH: ReadonlyArray<C> = [[0.80, 0.77, 0.69], [0.86, 0.85, 0.82], [0.16, 0.30, 0.42], [0.62, 0.42, 0.20], [0.55, 0.60, 0.52]]

/** The floor round a pool as drawn, metres of the local frame: its water is WATER_DOWN_M under it. */
const topOf = (pool: PlacedPool, opts: StreetFurnitureOptions, L: ReturnType<typeof localFrame>): number =>
  opts.sampleGroundM ? L.frame.zAtElevationM(pool.levelM) / L.mToN : DECK_LIFT_M + 0.12

/** What stands beside a pool or ends in one asks how high its floor or its water is there. */
export function poolSurface(placed: ReadonlyArray<PlacedPool>, opts: StreetFurnitureOptions): (x: number, y: number) => { z: number; wet: boolean } | null {
  if (placed.length === 0) return () => null
  const L = localFrame(opts), all = placed.filter((p) => !p.onRoof).map((p) => {
    const xs = p.plan.outer.map((q) => q.x), ys = p.plan.outer.map((q) => q.y)
    return { top: topOf(p, opts, L), wet: ringTester(p.plan.ring), dry: p.plan.holes.map(ringTester), on: ringTester(p.plan.outer), x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) }
  })
  return (x, y) => {
    let deck: number | null = null
    for (const p of all) {
      if (x < p.x0 || x > p.x1 || y < p.y0 || y > p.y1) continue
      if (p.wet(x, y)) { if (!p.dry.some((on) => on(x, y))) return { z: p.top - WATER_DOWN_M, wet: true } } else if (p.on(x, y)) deck = Math.max(deck ?? -Infinity, p.top)
    }
    return deck === null ? null : { z: deck, wet: false }
  }
}

export function* poolSteps(placed: ReadonlyArray<PlacedPool>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  if (placed.length === 0) return null
  const L = localFrame(opts)
  const water = { pos: [] as number[], pool: [] as number[], edge: [] as number[], basin: [] as number[], tile: [] as number[], axis: [] as number[], idx: [] as number[] }
  const stone = { pos: [] as number[], nor: [] as number[], col: [] as number[], slab: [] as number[], idx: [] as number[] }
  const loungers: Array<Spot & { z: number; c: C }> = [], parasols: typeof loungers = [], ladders: typeof loungers = [], solid = new ShapeBuilder()
  const drawn: PlacedPool[] = []
  /** One pool; a plain function, which the engine compiles where a generator's own loop it does not. */
  const draw = (pool: PlacedPool): void => {
    const { plan } = pool, { box, use, ring } = plan
    if ([...ring, { x: box.o.x + (box.ux * box.lengthM - box.uy * box.widthM) / 2, y: box.o.y + (box.uy * box.lengthM + box.ux * box.widthM) / 2 }].some((p) => L.excluded(p))) return
    drawn.push(pool)
    const top = topOf(pool, opts, L), surface = top - WATER_DOWN_M
    const u = (p: P): number => (p.x - box.o.x) * box.ux + (p.y - box.o.y) * box.uy, v = (p: P): number => -(p.x - box.o.x) * box.uy + (p.y - box.o.y) * box.ux
    // ── The water ──
    const loops = [ring, ...plan.holes], flat = loops.flat()
    let faces: number[][] = []
    try { faces = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.y)), plan.holes.map((h) => h.map((p) => new THREE.Vector2(p.x, p.y)))) } catch { return }
    if (faces.length === 0) return
    const mesh = subdivideMesh(flat, faces as unknown as Face[], { maxEdgeM: Math.max(2.4, Math.sqrt(box.areaM2) / 5), maxPoints: 420 })
    const first = water.pos.length / 3, chop = use === 'wave' ? 2.4 : use === 'basin' ? 0.7 : 1, steps = (use === 'hotel' || use === 'shared' || use === 'private') && box.areaM2 > box.lengthM * box.widthM * 0.9 ? 1 : 0
    // A wide basin's triangles are too large to carry how far its wall is: there, as in a channel, the floor alone is followed.
    const floorOnly = use === 'lazy' || (plan.lanes === 0 && box.areaM2 > 420)
    for (const p of mesh.points) {
      let near = Infinity, nx = 0, ny = 0
      for (const r of loops) for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const dx = r[i].x - r[j].x, dy = r[i].y - r[j].y, t = Math.max(0, Math.min(1, ((p.x - r[j].x) * dx + (p.y - r[j].y) * dy) / (dx * dx + dy * dy || 1)))
        const ex = r[j].x + dx * t - p.x, ey = r[j].y + dy * t - p.y, d = ex * ex + ey * ey
        if (d >= near) continue
        const l = Math.sqrt(dx * dx + dy * dy) || 1
        near = d
        // Out of the water: right of a counter-clockwise ring, left of an island's.
        nx = (dy / l) * (r === ring ? 1 : -1); ny = (-dx / l) * (r === ring ? 1 : -1)
      }
      water.pos.push(p.x, p.y, surface)
      water.pool.push(u(p), v(p), Math.sqrt(near), chop); water.edge.push(nx * box.ux + ny * box.uy, -nx * box.uy + ny * box.ux, floorOnly ? -1 : plan.lanes, box.widthM)
      water.basin.push(box.lengthM, plan.shallowM, plan.deepM, steps); water.tile.push(...TILE[use]); water.axis.push(box.ux, box.uy)
    }
    for (const [a, b, c] of mesh.faces) {
      const A = mesh.points[a], B = mesh.points[b], D = mesh.points[c], up = (B.x - A.x) * (D.y - A.y) - (B.y - A.y) * (D.x - A.x) > 0
      water.idx.push(first + a, first + (up ? b : c), first + (up ? c : b))
    }
    // ── The edge and the floor round it ──
    const floors = FLOOR[use], floor = floors[Math.floor(variate(plan.id, 2) * floors.length)], wood = floor[0] < 0.35
    const slab: readonly [number, number] = wood ? [2.4, 0.14] : use === 'lap' ? [0.3, 0.3] : [0.6, 0.4]
    const strip = (a: ReadonlyArray<P>, za: number, b: ReadonlyArray<P>, zb: number, tone: C, up: boolean, size: readonly [number, number], shade = 1): void => {
      const at = stone.pos.length / 3, n = a.length
      let s = 0
      for (let i = 0; i <= n; i++) {
        const p = a[i % n], q = b[i % n], o = a[(i + n - 1) % n], w = a[(i + 1) % n], l = Math.hypot(w.x - o.x, w.y - o.y) || 1
        if (i > 0) s += Math.hypot(p.x - o.x, p.y - o.y)
        const side: P = { x: (w.y - o.y) / l, y: -(w.x - o.x) / l }
        for (const [k, z] of [[p, za], [q, zb]] as const) {
          stone.pos.push(k.x, k.y, z); stone.nor.push(up ? 0 : side.x, up ? 0 : side.y, up ? 1 : 0); stone.col.push(tone[0] * shade, tone[1] * shade, tone[2] * shade)
          if (up && size !== EDGE) stone.slab.push(u(k), v(k), size[0], size[1])
          else stone.slab.push(s, up ? (k === p ? 0.02 : 0.38) : z - top + 40, size[0], size[1])
        }
        if (i > 0) { const c = at + i * 2; stone.idx.push(c - 2, c - 1, c, c, c - 1, c + 1) }
      }
    }
    const beach = use === 'wave', wide = use === 'basin' ? 0.45 : use === 'private' ? 0.3 : 0.38, lip = use === 'basin' ? 0.34 : 0.035
    const n = outwards(ring), edge = ring.map((p, i) => ({ x: p.x + n[i].x * wide, y: p.y + n[i].y * wide }))
    const grown = plan.outer.map((p, i) => (Math.hypot(p.x - ring[i].x, p.y - ring[i].y) < wide + 0.05 ? edge[i] : p))
    const stoneTone: C = beach ? [0.66, 0.60, 0.49] : COPING
    strip(ring, top + lip, edge, top + lip, stoneTone, true, EDGE)
    strip(edge, top + lip, edge, top, stoneTone, false, EDGE, 0.86)
    strip(ring, surface - 0.02, ring, top - 0.02, use === 'basin' ? COPING : BAND, false, [0.15, 0.15], 0.9)
    strip(ring, top - 0.02, ring, top + lip, stoneTone, false, EDGE, 0.8)
    for (const h of plan.holes) {
      // An island: its edge inwards. A small one is planted; a large one is ground of its own, with
      // whatever the map has on it, and only its edge comes down to it.
      const m = outwards(h), inner = h.map((p, i) => ({ x: p.x - m[i].x * 0.35, y: p.y - m[i].y * 0.35 }))
      strip(h, surface - 0.02, h, top + lip, BAND, false, [0.15, 0.15], 0.9); strip(inner, top + lip, h, top + lip, stoneTone, true, EDGE)
      if (areaOf(h) > PLANTED_M2) { strip(inner, top + lip, inner, top - 3.2, stoneTone, false, EDGE, 0.86); continue }
      const at = stone.pos.length / 3
      for (const p of inner) { stone.pos.push(p.x, p.y, top + lip - 0.02); stone.nor.push(0, 0, 1); stone.col.push(0.12, 0.19, 0.065); stone.slab.push(u(p), v(p), 9, 9) }
      try { for (const f of THREE.ShapeUtils.triangulateShape(inner.map((p) => new THREE.Vector2(p.x, p.y)), [])) stone.idx.push(at + f[0], at + f[1], at + f[2]) } catch { /* the ground shows */ }
    }
    if (use !== 'basin') strip(edge, top, grown, top, floor, true, slab)
    strip(use === 'basin' ? edge : grown, top + (use === 'basin' ? 0.01 : 0), use === 'basin' ? edge : grown, top - (pool.onRoof ? 0.6 : 3.2), floor, false, [0.6, 0.3], 0.72)
    // ── What stands there ──
    const cloth = CLOTH[Math.floor(variate(plan.id, 7) * CLOTH.length)]
    const clear = (s: Spot): boolean => !L.excluded(s)
    for (const s of plan.loungers) if (clear(s)) loungers.push({ ...s, z: top, c: cloth })
    for (const s of plan.parasols) if (clear(s)) parasols.push({ ...s, z: top, c: cloth })
    for (const s of plan.ladders) if (clear(s)) ladders.push({ ...s, z: top + lip, c: [1, 1, 1] })
    for (const b of plan.blocks) startingBlock(solid, b, top)
    for (const c of plan.chairs) guardChair(solid, c, top)
  }
  for (const pool of placed) { draw(pool); yield }
  if (water.idx.length === 0) return null
  const g = new THREE.BufferGeometry(), f32 = (a: number[], n: number): THREE.Float32BufferAttribute => new THREE.Float32BufferAttribute(a, n)
  g.setAttribute('position', f32(water.pos, 3)); g.setAttribute('normal', f32(water.pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3))
  g.setAttribute('aPool', f32(water.pool, 4)); g.setAttribute('aEdge', f32(water.edge, 4)); g.setAttribute('aBasin', f32(water.basin, 4)); g.setAttribute('aTile', f32(water.tile, 3)); g.setAttribute('aAxis', f32(water.axis, 2)); g.setIndex(water.idx)
  const d = new THREE.BufferGeometry()
  d.setAttribute('position', f32(stone.pos, 3)); d.setAttribute('normal', f32(stone.nor, 3)); d.setAttribute('color', f32(stone.col, 3)); d.setAttribute('aSlab', f32(stone.slab, 4)); d.setIndex(stone.idx)
  const group = L.group('osm-pools')
  const add = (o: THREE.Mesh, name: string, order: number): void => { o.name = name; o.renderOrder = order; o.geometry.computeBoundingSphere(); group.add(o) }
  add(new THREE.Mesh(d, applyGroundDepthNudge(poolDeckMaterial())), 'osm-pool-deck', POOL_ORDER)
  add(new THREE.Mesh(g, applyGroundDepthNudge(poolWaterMaterial())), 'osm-pool-water', POOL_ORDER + 0.01)
  group.children.forEach((c) => { c.receiveShadow = true })
  yield
  const stood = (geo: THREE.BufferGeometry, at: typeof loungers, name: string, metal = 0): void => {
    if (at.length === 0) { geo.dispose(); return }
    const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: metal ? 0.25 : 0.85, metalness: metal, side: THREE.DoubleSide, name }), at.length)
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), one = new THREE.Vector3(1, 1, 1), c = new THREE.Color()
    at.forEach((p, i) => { mesh.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), one)); mesh.setColorAt(i, c.setRGB(...p.c)) })
    mesh.name = name; mesh.castShadow = true; mesh.computeBoundingSphere(); group.add(mesh)
  }
  stood(loungerShape(), loungers, 'osm-pool-lounger'); stood(parasolShape(), parasols, 'osm-pool-parasol'); stood(poolLadder(), ladders, 'osm-pool-ladder', 0.85)
  if (solid.pos.length) { const s = new THREE.Mesh(solid.geometry(), new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, side: THREE.DoubleSide, name: 'osm-pool-fittings' })); s.castShadow = true; add(s, 'osm-pool-fittings', 0) }
  group.userData.estimated = 'The outline and the use are the map\'s where it has them; depth, tiles, deck, ladders, loungers and parasols are the usual ones, not measured.'
  group.userData.pools = drawn.map(({ plan, onRoof }) => ({ id: plan.id, use: plan.use, lanes: plan.lanes, areaM2: Math.round(plan.box.areaM2), lengthM: +plan.box.lengthM.toFixed(1), widthM: +plan.box.widthM.toFixed(1), onRoof: onRoof === true, loungers: plan.loungers.length }))
  return group
}

/** The coping's own slabs run along the edge. */
const EDGE: readonly [number, number] = [0.6, 0.4]

const at2 = (s: Spot, x: number, y: number): readonly [number, number] => { const c = Math.cos(s.yaw), n = Math.sin(s.yaw); return [s.x + x * c - y * n, s.y + x * n + y * c] }

/** Feet towards +X (the water), its middle at the origin. The cloth is white: the instance colours it. */
export function loungerShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), W = 0.32, FRAME: C = [0.75, 0.75, 0.75], PAD: C = [1, 1, 1], UNDER: C = [0.6, 0.6, 0.6]
  const slab = (x0: number, z0: number, x1: number, z1: number, t: number, w: number, c: C): void => {
    b.quad([x0, -w, z0], [x1, -w, z1], [x1, w, z1], [x0, w, z0], c); b.quad([x0, w, z0 - t], [x1, w, z1 - t], [x1, -w, z1 - t], [x0, -w, z0 - t], UNDER)
    b.quad([x0, -w, z0 - t], [x1, -w, z1 - t], [x1, -w, z1], [x0, -w, z0], c); b.quad([x1, w, z1 - t], [x0, w, z0 - t], [x0, w, z0], [x1, w, z1], c)
    b.quad([x1, -w, z1 - t], [x1, w, z1 - t], [x1, w, z1], [x1, -w, z1], c); b.quad([x0, w, z0 - t], [x0, -w, z0 - t], [x0, -w, z0], [x0, w, z0], c)
  }
  slab(-0.3, 0.38, 0.98, 0.38, 0.07, W, PAD); slab(-0.88, 0.74, -0.3, 0.38, 0.07, W, PAD); b.quad([-0.34, -W - 0.02, 0.3], [0.96, -W - 0.02, 0.3], [0.96, W + 0.02, 0.3], [-0.34, W + 0.02, 0.3], FRAME)
  for (const x of [-0.55, 0.8]) for (const y of [-W, W - 0.05]) b.quad([x, y, 0], [x, y + 0.05, 0], [x, y + 0.05, 0.3], [x, y, 0.3], FRAME)
  return b.geometry()
}

export function parasolShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), POLE: C = [0.55, 0.5, 0.42], n = 8, R = 1.45, at = (i: number, r: number, z: number): C => [r * Math.cos((i / n) * 2 * Math.PI), r * Math.sin((i / n) * 2 * Math.PI), z]
  b.round(0, 0, [[0.28, 0], [0.26, 0.07]], 7, [0.42, 0.42, 0.40]); b.round(0, 0, [[0.028, 0.07], [0.028, 2.5]], 4, POLE)
  for (let i = 0; i < n; i++) {
    // Each panel its own light: a canopy is never one tone.
    const k = 0.92 + 0.08 * ((i * 5) % 3) / 2, c: C = [k, k, k], v: C = [k * 0.86, k * 0.86, k * 0.86]
    b.tri([0, 0, 2.62], at(i, R, 2.16), at(i + 1, R, 2.16), c); b.quad(at(i, R, 1.98), at(i + 1, R, 1.98), at(i + 1, R, 2.16), at(i, R, 2.16), v)
  }
  return b.geometry()
}

/** Two bent rails over the coping into the water on +X. */
export function poolLadder(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), S: C = [0.78, 0.80, 0.82]
  for (const y of [-0.25, 0.25]) {
    const line: C[] = [[-0.62, y, 0], [-0.6, y, 0.68], [-0.42, y, 0.86], [-0.1, y, 0.8], [0.1, y, 0.5], [0.1, y, -0.6]]
    for (let i = 1; i < line.length; i++) b.beam(line[i - 1], line[i], 0.045, S)
  }
  b.beam([0.1, -0.25, -0.2], [0.1, 0.25, -0.2], 0.06, S)
  return b.geometry()
}

function box(b: ShapeBuilder, s: Spot, x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, base: number, c: C): void {
  const k = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => at2(s, x, y))
  for (let i = 0; i < 4; i++) { const p = k[i], q = k[(i + 1) % 4], t = 0.82 + 0.06 * i; b.quad([p[0], p[1], base + z0], [q[0], q[1], base + z0], [q[0], q[1], base + z1], [p[0], p[1], base + z1], [c[0] * t, c[1] * t, c[2] * t]) }
  b.quad([k[0][0], k[0][1], base + z1], [k[1][0], k[1][1], base + z1], [k[2][0], k[2][1], base + z1], [k[3][0], k[3][1], base + z1], c)
}

/** +X to the water. */
function startingBlock(b: ShapeBuilder, s: Spot, z: number): void {
  box(b, s, -0.28, -0.12, 0, 0.12, 0.12, 0.52, z, [0.62, 0.63, 0.64]); box(b, s, -0.32, -0.26, 0.52, 0.3, 0.26, 0.6, z, [0.05, 0.16, 0.36])
}

function guardChair(b: ShapeBuilder, s: Spot, z: number): void {
  const W: C = [0.72, 0.71, 0.68], R: C = [0.55, 0.05, 0.04]
  for (const x of [-0.4, 0.4]) for (const y of [-0.35, 0.35]) box(b, s, x - 0.035, y - 0.035, 0, x + 0.035, y + 0.035, 1.6, z, W)
  for (const h of [0.4, 0.8, 1.2]) box(b, s, 0.37, -0.35, h, 0.43, 0.35, h + 0.05, z, W)
  box(b, s, -0.42, -0.4, 1.6, 0.42, 0.4, 1.68, z, W); box(b, s, -0.42, -0.4, 1.68, -0.34, 0.4, 2.35, z, R)
}
