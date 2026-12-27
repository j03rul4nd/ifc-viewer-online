// ─── wall-mesh ────────────────────────────────────────────────────────────────
// Walls, fences, hedges and railings, standing on the ground they are mapped on: a body as
// thick as the thing is, its coping, its posts, and the faces wall-material draws.
//
// A retaining wall goes from the ground in front of it to the ground behind it, so its height
// is the site's; everything else is as high as its tag, or the usual one of its kind, and
// `userData.walls` says which.

import * as THREE from 'three'
import { localFrame, type FurnitureLayer, type StreetFurnitureOptions } from './street-furniture'
import { READ_AT_M, readHeld, wallLine, wallSpec, type HeldWall, type P, type WallPoint } from './wall-plan'
import { WALL, createWallMaterial, type WallPattern } from './wall-material'
import { latLonToNormalized, metresToNormalized } from './geo-math'
import { runSliced, type SliceOptions } from './render-scheduler'
import { runToEnd, type Steps } from './steps'
import type { OsmFeature } from './osm-features'
import { cutGaps } from './gates'

type C = readonly [number, number, number]

/** A park's lawn-edge railing: the knee-high hoops round the Ciutadella's lawns. */
const LAWN_FENCE_M = 0.75
/** Below grade: a wall on a slope shows no gap under it. */
const FOOT_M = 0.35
/** Posts that are solid; past this the shader's own have to do. The nearest first. */
const MOST_POSTS = 3200
/** Drawn as one panel with holes in it, not as a body with two faces. */
const OPEN: ReadonlySet<WallPattern> = new Set<WallPattern>(['railing', 'chain', 'rails', 'band'])

/** A yard full of live parts is never open: where its fence is not mapped, the usual one. */
const yardFence = (f: OsmFeature): boolean => f.style.infra?.kind === 'substation' && !f.style.infra.fenced && !!f.ring && f.ring.length > 2

/** Retaining walls and the levels the relief has on both sides of them, for heldGround. */
export function heldWalls(features: ReadonlyArray<OsmFeature>, groundM: (nx: number, ny: number) => number, anchorLat: number, anchorLon: number): HeldWall[] {
  const o = latLonToNormalized(anchorLat, anchorLon), k = metresToNormalized(anchorLat), out: HeldWall[] = []
  for (const f of features) {
    if (f.kind !== 'barrier' || f.style.barrier !== 'retaining_wall' || !f.ring) continue
    const pts = wallLine(f.ring.map((p) => { const n = latLonToNormalized(p.lat, p.lon); return { x: (n.nx - o.nx) / k, y: (n.ny - o.ny) / k } }), 4)
    if (pts.length < 2 || Math.hypot(pts[0].x, pts[0].y) > 1400) continue
    const held = readHeld(pts, (x, y) => groundM(o.nx + x * k, o.ny + y * k), READ_AT_M)
    if (held) out.push(held)
  }
  return out
}

export function* wallLayerSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<FurnitureLayer | null> {
  // The walls of a town are city-wall-mesh's.
  const wanted = features.filter((f) => (f.kind === 'barrier' && f.ring && f.ring.length >= 2 && !f.style.rampart) || yardFence(f))
  if (wanted.length === 0) return null
  const L = localFrame(opts), ground = (x: number, y: number): number => L.groundM({ x, y })
  const pos: number[] = [], nor: number[] = [], col: number[] = [], wall: number[] = [], level: number[] = []
  const posts: Array<{ x: number; y: number; z: number; w: number; h: number; yaw: number; tone: C; far: number }> = []
  const info: Array<{ id: string; heightM: number; estimated: boolean }> = []

  const quad = (v: ReadonlyArray<readonly [number, number, number, number, number]>, n: C, c: C, pattern: number, h: number): void => {
    for (const i of [0, 1, 2, 0, 2, 3]) { const [x, y, z, u, w] = v[i]; pos.push(x, y, z); nor.push(...n); col.push(...c); wall.push(u, w, pattern, h); level.push(z) }
  }
  const parks = features.filter((f) => f.kind === 'green' && f.style.cover === 'park' && f.ring && f.ring.length >= 3).map((f) => {
    const r = f.ring!.map(L.toLocal)
    return { r, x0: Math.min(...r.map((p) => p.x)), x1: Math.max(...r.map((p) => p.x)), y0: Math.min(...r.map((p) => p.y)), y1: Math.max(...r.map((p) => p.y)) }
  })
  /** Metres from the edge of the park a point is in, or null outside them all. */
  const inPark = (p: P): number | null => {
    let best: number | null = null
    for (const { r, x0, x1, y0, y1 } of parks) {
      if (p.x < x0 || p.x > x1 || p.y < y0 || p.y > y1) continue
      let hit = false, edge = Infinity
      for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
        const a = r[i], b = r[j], dx = b.x - a.x, dy = b.y - a.y
        if ((a.y > p.y) !== (b.y > p.y) && p.x < (dx * (p.y - a.y)) / dy + a.x) hit = !hit
        const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)))
        edge = Math.min(edge, Math.hypot(p.x - a.x - t * dx, p.y - a.y - t * dy))
      }
      if (hit && (best === null || edge < best)) best = edge
    }
    return best
  }

  let count = 0
  const known = new Set<string>()
  /** A fence in the runs its gates leave of it. */
  const runs = function* (): Generator<{ f: OsmFeature; raw: P[]; yard: boolean }> {
    for (const f of wanted) {
      const raw = f.ring!.map(L.toLocal), yard = f.kind !== 'barrier'
      if (yard) raw.push(raw[0])
      for (const run of f.style.gates && !yard ? cutGaps(raw, f.style.gates.map((g) => ({ ...L.toLocal(g.at), wideM: g.wideM }))) : [raw]) yield { f, raw: run, yard }
    }
  }
  for (const { f, raw, yard } of runs()) {
    yield
    const pts = wallLine(raw, 4)
    if (pts.length < 2) continue
    // An untagged fence in a park is a lawn edge; on the park's own boundary it is the perimeter railing.
    let usual: number | undefined
    if (!yard && f.style.barrier === 'fence' && f.style.barrierHeightM === undefined) {
      const edge = inPark(raw[raw.length >> 1])
      if (edge !== null) usual = edge < 4 ? 2 : LAWN_FENCE_M
    }
    const spec = wallSpec(yard ? { barrier: 'fence', fenceType: 'chain_link' } : f.style, f.id, yard ? 2.4 : usual)
    const g = pts.map((p) => ground(p.x, p.y)), t = spec.thickM / 2, open = OPEN.has(spec.pattern)
    let base = g, top = g.map((z) => z + spec.heightM), estimated = spec.estimated
    if (f.style.barrier === 'retaining_wall') {
      // From the ground as it lies in front to the ground as it lies behind.
      const held = readHeld(pts, ground, 2.4, 1)
      if (held) {
        base = held.lo.map((z, i) => Math.min(z, g[i]))
        // Built level or in long slopes: the bumps of the relief behind it are not its coping.
        const even = (v: number[], half: number): number[] => v.map((_, i) => { let s = 0, n = 0; for (let k = Math.max(0, i - half); k <= Math.min(v.length - 1, i + half); k++) { s += v[k]; n++ } return s / n })
        const line = even(even(held.hi, 5), 3).map((z, i) => Math.max(z, held.hi[i] - 0.1))
        top = even(line, 2).map((z, i) => Math.max(z + 0.22, held.hi[i] + 0.05, base[i] + (spec.estimated ? 0.6 : spec.heightM)))
        estimated = true
      }
    }
    if (top.some((z) => !Number.isFinite(z))) continue
    const cope = spec.coping, tone = spec.tone, pat = WALL[spec.pattern]
    const at = (p: WallPoint, k: number): P => ({ x: p.x + p.nx * k, y: p.y + p.ny * k })
    let drew = false, before = false, carry = 0
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], ends = [a, b].every((p) => !L.excluded(p) && !L.onBridge(p))
      if (!ends) { before = false; continue }
      drew = true
      const l = Math.hypot(b.x - a.x, b.y - a.y) || 1, dx = (b.x - a.x) / l, dy = (b.y - a.y) / l
      const za = base[i - 1] - FOOT_M, zb = base[i] - FOOT_M, ha = top[i - 1], hb = top[i], h = Math.max(ha - base[i - 1], hb - base[i])
      // Metres up are counted down from the top: rails and boards follow it where the foot does not.
      const face = (p: P, q: P, n: C, back: boolean): void => {
        const v = [[p.x, p.y, za, a.s, h - (ha - za)], [q.x, q.y, zb, b.s, h - (hb - zb)], [q.x, q.y, hb, b.s, h], [p.x, p.y, ha, a.s, h]] as const
        quad(back ? [v[1], v[0], v[3], v[2]] : v, n, tone, pat, h)
      }
      if (open) face(a, b, [-dy, dx, 0], true)
      else {
        const [la, lb, ra, rb] = [at(a, t), at(b, t), at(a, -t), at(b, -t)]
        face(la, lb, [-dy, dx, 0], true); face(ra, rb, [dy, -dx, 0], false)
        const flat = cope ? WALL.plain : pat === WALL.leaves ? pat : WALL.plain, up: C = [0, 0, 1], c = cope?.tone ?? (tone.map((v) => v * 1.08) as unknown as C)
        const out = t + (cope?.overM ?? 0), z0 = cope ? cope.deepM : 0, [La, Lb, Ra, Rb] = [at(a, out), at(b, out), at(a, -out), at(b, -out)]
        quad([[Ra.x, Ra.y, ha + z0, a.s, 0], [Rb.x, Rb.y, hb + z0, b.s, 0], [Lb.x, Lb.y, hb + z0, b.s, spec.thickM], [La.x, La.y, ha + z0, a.s, spec.thickM]], up, c, flat, 1)
        if (cope) {
          quad([[Ra.x, Ra.y, ha - 0.01, a.s, 0], [Rb.x, Rb.y, hb - 0.01, b.s, 0], [Rb.x, Rb.y, hb + z0, b.s, z0], [Ra.x, Ra.y, ha + z0, a.s, z0]], [dy, -dx, 0], c, WALL.plain, 1)
          quad([[Lb.x, Lb.y, hb - 0.01, b.s, 0], [La.x, La.y, ha - 0.01, a.s, 0], [La.x, La.y, ha + z0, a.s, z0], [Lb.x, Lb.y, hb + z0, b.s, z0]], [-dy, dx, 0], c, WALL.plain, 1)
        }
        if (spec.tiles) {
          // The foot of rough stone, the white lines, and tiles down both sides from a ridge.
          const { overM, riseM, footM, lines } = spec.tiles, slab = (o: number, s: 1 | -1, lo: number, hi: number, c: C, p: number, fromTop: boolean): void => {
            const [p0, p1] = [at(a, o * s), at(b, o * s)], z = fromTop ? [ha, hb] : [base[i - 1], base[i]], n: C = s > 0 ? [-dy, dx, 0] : [dy, -dx, 0]
            const v = [[p0.x, p0.y, z[0] + lo, a.s, 0], [p1.x, p1.y, z[1] + lo, b.s, 0], [p1.x, p1.y, z[1] + hi, b.s, hi - lo], [p0.x, p0.y, z[0] + hi, a.s, hi - lo]] as const
            quad(s > 0 ? [v[1], v[0], v[3], v[2]] : v, n, c, p, 1)
          }
          for (const s of [1, -1] as const) {
            slab(t + 0.05, s, -FOOT_M, footM, [0.34, 0.33, 0.30], WALL.stone, false)
            for (let k = 0; k < lines; k++) slab(t + 0.012, s, -0.34 - k * 0.25, -0.27 - k * 0.25, [0.66, 0.64, 0.58], WALL.plain, true)
            const [e0, e1, r0, r1] = [at(a, (t + overM) * s), at(b, (t + overM) * s), at(a, 0.06 * s), at(b, 0.06 * s)], q = Math.hypot(riseM, t + overM), nx = (s * riseM) / q, up: C = [-dy * nx, dx * nx, (t + overM) / q], TILE: C = [0.135, 0.143, 0.156]
            const v = [[e0.x, e0.y, ha - 0.02, a.s, 0], [e1.x, e1.y, hb - 0.02, b.s, 0], [r1.x, r1.y, hb + riseM, b.s, q], [r0.x, r0.y, ha + riseM, a.s, q]] as const
            quad(s > 0 ? [v[1], v[0], v[3], v[2]] : v, up, TILE, WALL.sheet, q)
            slab(t + overM, s, -0.09, 0.0, [0.10, 0.106, 0.116], WALL.plain, true)
            slab(0.075, s, riseM - 0.02, riseM + 0.12, [0.095, 0.10, 0.11], WALL.plain, true)
            const [w0, w1] = [at(a, t * s), at(b, t * s)], u = [[w0.x, w0.y, ha - 0.09, a.s, 0], [w1.x, w1.y, hb - 0.09, b.s, 0], [e1.x, e1.y, hb - 0.09, b.s, 1], [e0.x, e0.y, ha - 0.09, a.s, 1]] as const
            quad(s > 0 ? u : [u[1], u[0], u[3], u[2]], [0, 0, -1], [0.24, 0.18, 0.12], WALL.plain, 1)
          }
          const R = [at(a, -0.075), at(b, -0.075), at(b, 0.075), at(a, 0.075)]
          quad([[R[0].x, R[0].y, ha + riseM + 0.12, a.s, 0], [R[1].x, R[1].y, hb + riseM + 0.12, b.s, 0], [R[2].x, R[2].y, hb + riseM + 0.12, b.s, 0.15], [R[3].x, R[3].y, ha + riseM + 0.12, a.s, 0.15]], [0, 0, 1], [0.095, 0.10, 0.11], WALL.plain, 1)
          for (const [p, z, n, on] of [[a, ha, [-dx, -dy, 0], !before], [b, hb, [dx, dy, 0], !pts[i + 1]]] as const) if (on) { const l = at(p, t + overM), r = at(p, -t - overM); quad([[l.x, l.y, z - 0.09, 0, 0], [r.x, r.y, z - 0.09, 0, 0], [p.x, p.y, z + riseM, 0, 0], [p.x, p.y, z + riseM, 0, 0]], n as unknown as C, [0.5, 0.48, 0.43], WALL.plain, 1) }
        }
        // Its ends are not open.
        const end = (p: P, q: P, z: number, hi: number, n: C): void => quad([[p.x, p.y, z, 0, 0], [q.x, q.y, z, spec.thickM, 0], [q.x, q.y, hi, spec.thickM, h], [p.x, p.y, hi, 0, h]], n, tone, pat === WALL.leaves || pat === WALL.stone ? pat : WALL.plain, h)
        if (!before) end(la, ra, za, ha + z0, [-dx, -dy, 0])
        const next = pts[i + 1]
        if (!next || L.excluded(next) || L.onBridge(next)) end(rb, lb, zb, hb + z0, [dx, dy, 0])
      }
      const every = spec.merlons ? 1.7 : spec.posts?.everyM ?? 0
      if (every > 0) {
        let s = before ? carry : 0
        for (; s <= l; s += every) {
          const k = s / l, x = a.x + dx * s, y = a.y + dy * s, foot = za + (zb - za) * k, head = ha + (hb - ha) * k
          if (spec.merlons) posts.push({ x, y, z: head + 0.1, w: 0.95, h: 0.95, yaw: Math.atan2(dy, dx), tone, far: Math.hypot(x, y) - 400 })
          else posts.push({ x, y, z: foot, w: spec.posts!.wideM, h: head + spec.posts!.overM - foot, yaw: Math.atan2(dy, dx), tone: spec.posts!.tone, far: Math.hypot(x, y) - (open ? 0 : 300) })
        }
        carry = s - l
      }
      before = true
    }
    if (!drew) continue
    if (known.has(f.id)) continue
    known.add(f.id)
    count++
    const tall = top.map((z, i) => z - base[i]).sort((p, q) => p - q)
    info.push({ id: f.id, heightM: Math.round(tall[tall.length >> 1] * 10) / 10, estimated })
  }
  if (count === 0) return null
  const geo = new THREE.BufferGeometry()
  yield
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  yield
  geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); geo.setAttribute('aWall', new THREE.Float32BufferAttribute(wall, 4)); geo.setAttribute('aLevel', new THREE.Float32BufferAttribute(level, 1))
  yield
  geo.computeBoundingSphere()
  const mesh = new THREE.Mesh(geo, createWallMaterial()), group = L.group('osm-barriers')
  mesh.name = 'osm-barriers'
  group.userData.estimated = 'A height without a tag is the usual one of its kind; that of a retaining wall is read from the relief.'
  group.userData.walls = info
  group.add(mesh)
  if (posts.length > 0) {
    yield
    const near = posts.length > MOST_POSTS ? posts.sort((a, b) => a.far - b.far).slice(0, MOST_POSTS) : posts
    const box = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, 0.5), m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 0, 1), c = new THREE.Color()
    const stand = new THREE.InstancedMesh(box, new THREE.MeshStandardMaterial({ roughness: 0.7, metalness: 0.05, name: 'osm-wall-post' }), near.length)
    near.forEach((p, i) => { stand.setMatrixAt(i, m.compose(new THREE.Vector3(p.x, p.y, p.z), q.setFromAxisAngle(up, p.yaw), new THREE.Vector3(p.w, p.w, p.h))); stand.setColorAt(i, c.setRGB(p.tone[0], p.tone[1], p.tone[2])) })
    stand.name = 'osm-furniture-wall-posts'
    stand.computeBoundingSphere()
    group.add(stand)
  }
  return { object: group, count, counts: { barriers: count } }
}

/** All of it at once, for tests. */
export const buildWallLayer = (features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): FurnitureLayer | null => runToEnd(wallLayerSteps(features, opts))

/** A slice at a time; `undefined` means cancelled. */
export const buildWallLayerSliced = (features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, slice: SliceOptions = {}): Promise<FurnitureLayer | null | undefined> => runSliced(wallLayerSteps(features, opts), slice)
