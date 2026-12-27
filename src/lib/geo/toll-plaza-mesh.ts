// ─── toll-plaza-mesh ──────────────────────────────────────────────────────────
// The islands, booths, barriers and the roof of a toll, from its plan (toll-plaza).
// Booths, barriers and cushions are copies; islands and roofs are one body for all the
// tolls of a district, so a plaza costs six draws however wide it is.

import * as THREE from 'three'
import { ShapeBuilder } from './port-shapes'
import { localFrame, type StreetFurnitureOptions } from './street-furniture'
import { copies, metalPaint, type Placed } from './infra-kit'
import type { OsmFeature } from './osm-features'
import type { Steps } from './steps'

type C = readonly [number, number, number]
const WHITE: C = [0.78, 0.79, 0.79], PANEL: C = [0.66, 0.67, 0.66], BAND: C = [0.10, 0.25, 0.24], GLASS: C = [0.10, 0.135, 0.155], DARK: C = [0.07, 0.075, 0.08], STEEL: C = [0.45, 0.47, 0.48], KERB: C = [0.52, 0.515, 0.49], WALK: C = [0.40, 0.395, 0.38]
const RED: C = [0.55, 0.035, 0.03], YELLOW: C = [0.82, 0.55, 0.03], LAMP: C = [1, 0.95, 0.82], GO: C = [0.05, 0.75, 0.25], WOOD: C = [0.36, 0.25, 0.155], ROOF: C = [0.30, 0.32, 0.34]
const ISLAND_M = 0.2

/** A cabin for one, 2.6 by 1.2 m: it looks to +Y, its driver comes from -X. Foot at 0. */
export function boothShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder(), L = 1.3, W = 0.6, H = 2.5
  b.box(-L, -W, 0, L, W, 0.12, KERB)
  for (const [x0, y0, x1, y1] of [[-L, -W, L, -W + 0.05], [-L, W - 0.05, L, W], [-L, -W, -L + 0.05, W], [L - 0.05, -W, L, W]] as const) { b.box(x0, y0, 0.12, x1, y1, 0.98, PANEL); b.box(x0 - 0.008, y0 - 0.008, 0.62, x1 + 0.008, y1 + 0.008, 0.8, BAND) }
  // Glass all round, set back in its posts, dark as a cabin is by day.
  b.box(-L + 0.05, -W + 0.05, 0.98, L - 0.05, W - 0.05, H - 0.15, GLASS)
  for (const x of [-L, -0.45, 0.45, L - 0.07]) for (const y of [-W, W - 0.07]) b.box(x, y, 0.98, x + 0.07, y + 0.07, H - 0.15, DARK)
  for (const y of [-W, W - 0.06]) b.box(-L, y, 0.98, L, y + 0.06, 1.04, DARK)
  b.box(-0.35, W - 0.05, 1.0, 0.4, W + 0.16, 1.03, STEEL)
  b.box(-L - 0.2, -W - 0.25, H - 0.15, L + 0.2, W + 0.25, H + 0.03, BAND, true); b.box(-0.6, -0.12, H - 0.165, 0.6, 0.12, H - 0.15, LAMP, true)
  b.box(0.2, -0.28, H + 0.03, 1.0, 0.28, H + 0.38, WHITE)
  // The column to pay at without anybody, a car before the cabin, for cars and for lorries.
  b.box(-3.9, -0.18, 0, -3.4, 0.2, 2.3, WHITE); b.box(-3.92, -0.2, 2.02, -3.38, 0.215, 2.32, BAND)
  for (const z of [0.75, 1.6]) { b.box(-3.82, 0.2, z + 0.2, -3.48, 0.212, z + 0.42, GLASS); b.box(-3.8, 0.2, z, -3.6, 0.215, z + 0.12, DARK) }
  return b.geometry()
}

/** A shape seen in a mirror along X, its faces still outwards. */
function otherHand(g: THREE.BufferGeometry): THREE.BufferGeometry {
  for (const name of ['position', 'normal', 'color']) {
    const a = g.getAttribute(name) as THREE.BufferAttribute, v = a.array as Float32Array
    if (name !== 'color') for (let i = 1; i < v.length; i += 3) v[i] = -v[i]
    for (let t = 0; t + 8 < v.length; t += 9) for (let k = 0; k < 3; k++) [v[t + 3 + k], v[t + 6 + k]] = [v[t + 6 + k], v[t + 3 + k]]
  }
  return g
}

/** The housing of a barrier and the light of its lane; +Y is the lane, -X who comes. */
function housingShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  b.box(-0.17, -0.15, 0, 0.17, 0.15, 0.95, WHITE); b.box(-0.175, -0.155, 0.55, 0.175, 0.155, 0.72, BAND); b.box(-0.18, -0.16, 0.95, 0.18, 0.16, 1.0, DARK)
  b.round(1.7, 0, [[0.05, 0], [0.05, 2.3]], 8, STEEL); b.box(1.6, -0.13, 1.55, 1.78, 0.13, 2.25, DARK); b.box(1.585, -0.08, 1.66, 1.6, 0.08, 1.82, GO); b.box(1.585, -0.08, 1.96, 1.6, 0.08, 2.12, [0.12, 0.02, 0.02])
  return b.geometry()
}

/** The arm, a metre long along +Y from its pivot. */
function armShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  for (let i = 0; i < 7; i++) b.box(-0.03, i / 7, -0.05, 0.03, (i + 1) / 7, 0.05, i % 2 ? WHITE : RED, true)
  return b.geometry()
}

/** What stops who misses the lane: yellow drums and a striped nose; traffic comes from -X. */
function cushionShape(): THREE.BufferGeometry {
  const b = new ShapeBuilder()
  for (let i = 0; i < 4; i++) { b.box(-0.7 * i - 0.62, -0.34, 0.12, -0.7 * i, 0.34, 0.92, i % 2 ? [0.30, 0.31, 0.32] : [0.36, 0.37, 0.38]); for (const y of [-0.38, 0.34]) b.box(-0.7 * i - 0.7, y, 0.42, -0.7 * i + 0.04, y + 0.04, 0.72, STEEL) }
  b.round(-2.85, 0, [[0.4, 0.05], [0.4, 0.98]], 12, YELLOW); for (const z of [0.3, 0.65]) b.round(-2.85, 0, [[0.408, z], [0.408, z + 0.14]], 12, DARK, DARK)
  return b.geometry()
}

export function* tollPlazaSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<THREE.Group | null> {
  const mine = features.filter((f) => f.style.infra?.toll && f.point)
  if (mine.length === 0) return null
  const L = localFrame(opts), body = new ShapeBuilder(), roofs = new ShapeBuilder()
  const booths: [Placed[], Placed[]] = [[], []], housings: Placed[] = [], arms: Array<Placed & { up: boolean }> = [], cushions: Placed[] = []
  for (const f of mine) {
    const t = f.style.infra!.toll!, at = L.toLocal(f.point!)
    if (L.excluded(at)) continue
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), P = (x: number, y: number): { x: number; y: number } => ({ x: at.x + x * c - y * s, y: at.y + x * s + y * c })
    const ground = (x: number, y: number): number => L.groundM(P(x, y))
    if (!Number.isFinite(ground(0, 0))) continue
    const V = (x: number, y: number, z: number): C => { const p = P(x, y); return [p.x, p.y, z] }
    // A box in the plaza's own axes, its foot following the road from end to end.
    const slab = (b: ShapeBuilder, x0: number, y0: number, x1: number, y1: number, za: number, zb: number, h: number, side: C, top: C, deep = 0.5): void => {
      const a = [V(x0, y0, za + h), V(x1, y0, zb + h), V(x1, y1, zb + h), V(x0, y1, za + h)], d = [V(x0, y0, za - deep), V(x1, y0, zb - deep), V(x1, y1, zb - deep), V(x0, y1, za - deep)]
      b.quad(a[0], a[1], a[2], a[3], top)
      for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; b.quad(d[i], d[j], a[j], a[i], side) }
    }
    for (const q of t.islands) {
      const z = [-q.half, 0, q.half].map((x) => Math.max(ground(q.x + x, q.y - q.w / 2), ground(q.x + x, q.y + q.w / 2)))
      for (const [i, x0, x1] of [[0, -q.half, 0], [1, 0, q.half]] as const) {
        slab(body, q.x + x0, q.y - q.w / 2, q.x + x1, q.y + q.w / 2, z[i], z[i + 1], ISLAND_M - 0.004, KERB, KERB)
        slab(body, q.x + x0 + (i ? 0 : 0.15), q.y - q.w / 2 + 0.15, q.x + x1 - (i ? 0.15 : 0), q.y + q.w / 2 - 0.15, z[i], z[i + 1], ISLAND_M, WALK, WALK, 0)
      }
      // Noses: a half round, yellow, and the cushion before it.
      for (const e of [-1, 1] as const) {
        const met = q.noses.includes(e), x = q.x + e * q.half, zz = z[e < 0 ? 0 : 2], r = q.w / 2, tone = met ? YELLOW : KERB
        for (let i = 0; i < 6; i++) {
          const a = -Math.PI / 2 + (Math.PI * i) / 6, b = a + Math.PI / 6, p0 = V(x + e * Math.cos(a) * r, q.y + e * Math.sin(a) * r, zz + ISLAND_M), p1 = V(x + e * Math.cos(b) * r, q.y + e * Math.sin(b) * r, zz + ISLAND_M)
          body.tri(V(x, q.y, zz + ISLAND_M), p0, p1, tone); body.quad([p0[0], p0[1], zz - 0.5], [p1[0], p1[1], zz - 0.5], p1, p0, tone)
        }
        if (met && q.w > 0.85) { const o = P(x + e * (r + 0.1), q.y); cushions.push({ ...o, z: ground(q.x + e * (q.half + r + 1.5), q.y), yaw: t.yaw + (e < 0 ? 0 : Math.PI), sy: Math.min(1.25, q.w / 1.3), sx: 1, sz: 1 }) }
        const o = P(q.x + e * (q.half - 2.2), q.y), pz = ground(q.x + e * (q.half - 2.2), q.y) + ISLAND_M
        for (let i = 0; i < 4; i++) body.round(o.x, o.y, [[0.09, pz + i * 0.24], [0.09, pz + i * 0.24 + 0.24]], 8, i % 2 ? DARK : YELLOW)
      }
    }
    // The shape of a booth looks to its left as its driver comes; the other hand is a shape of its own.
    const heading = (dir: 1 | -1): number => t.yaw + (dir === 1 ? 0 : Math.PI)
    for (const q of t.booths) booths[q.side * q.dir === 1 ? 0 : 1].push({ ...P(q.x, q.y), z: ground(q.x, q.y) + ISLAND_M, yaw: heading(q.dir), id: f.id })
    for (const q of t.barriers) {
      const z = ground(q.x, q.y) + ISLAND_M
      housings.push({ ...P(q.x, q.y), z, yaw: heading(q.dir) }); arms.push({ ...P(q.x + q.dir * 0.24, q.y), z: z + 0.82, yaw: t.yaw + (q.side === 1 ? 0 : Math.PI), sy: q.armM, up: q.up })
    }
    yield
    if (t.gantry) frame(body, V, ground, t.gantry.y0, t.gantry.y1)
    if (t.roof) {
      const r = t.roof.ring, area = r.reduce((a, p, i) => { const q = r[(i + 1) % r.length]; return a + p.x * q.y - q.x * p.y }, 0), ring = area > 0 ? r : [...r].reverse()
      // Level, and clear of the highest of the lanes under it.
      const foot = Math.max(...t.lanes.flatMap((l) => [ground(l.x - 6, l.y), ground(l.x, l.y), ground(l.x + 6, l.y)])), z0 = foot + t.roof.clearM, z1 = z0 + 0.75
      const flat = THREE.ShapeUtils.triangulateShape(ring.map((p) => new THREE.Vector2(p.x, p.y)), [])
      for (const [a, b, d] of flat) { roofs.tri(V(ring[a].x, ring[a].y, z1 - 0.06), V(ring[b].x, ring[b].y, z1 - 0.06), V(ring[d].x, ring[d].y, z1 - 0.06), ROOF); roofs.tri(V(ring[a].x, ring[a].y, z0 + 0.1), V(ring[d].x, ring[d].y, z0 + 0.1), V(ring[b].x, ring[b].y, z0 + 0.1), WOOD) }
      ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length], l = Math.hypot(q.x - p.x, q.y - p.y)
        if (l < 0.02) return
        // A fascia with a dark lip under it and a rim on top.
        for (const [a, b, tone] of [[z0, z0 + 0.1, DARK], [z0 + 0.1, z1 - 0.1, WHITE], [z1 - 0.1, z1, BAND]] as const) roofs.quad(V(p.x, p.y, a), V(q.x, q.y, a), V(q.x, q.y, b), V(p.x, p.y, b), tone)
        roofs.quad(V(p.x, p.y, z0 + 0.1), V(q.x, q.y, z0 + 0.1), V(q.x, q.y, z0), V(p.x, p.y, z0), DARK)
      })
      for (const p of t.roof.columns) {
        const g = ground(p.x, p.y), o = P(p.x, p.y)
        roofs.round(o.x, o.y, [[0.34, g - 0.4], [0.34, g + 0.55]], 12, KERB); roofs.round(o.x, o.y, [[0.19, g + 0.5], [0.19, z0 - 0.7], [0.34, z0 + 0.1]], 14, WHITE)
      }
      // Beams from side to side over the columns, lamps over each lane, and its light at the edge it is entered by.
      const ys = ring.map((p) => p.y), lo = Math.min(...ys) + 0.6, hi = Math.max(...ys) - 0.6, xs = ring.map((p) => p.x)
      if (t.roof.columns.length > 1) for (const x of [-4.6, 4.6]) if (insideAll(ring, x, lo, hi)) slab(roofs, x - 0.14, lo, x + 0.14, hi, z0 - 0.22, z0 - 0.22, 0.32, WHITE, WHITE, 0)
      for (const l of t.lanes) {
        for (const x of [-3, 3]) slab(roofs, l.x + x - 0.6, l.y - 0.1, l.x + x + 0.6, l.y + 0.1, z0 + 0.05, z0 + 0.05, 0, LAMP, LAMP, 0.02)
        const e = edgeAt(ring, l.y, l.dir === 1 ? -1 : 1) ?? (l.dir === 1 ? Math.min(...xs) : Math.max(...xs)), x = e - l.dir * 0.12
        slab(roofs, Math.min(x, x + l.dir * 0.1), l.y - 0.42, Math.max(x, x + l.dir * 0.1), l.y + 0.42, z0 + 0.02, z0 + 0.02, 0.8, DARK, DARK, 0)
        const u = x - l.dir * 0.012
        // An arrow down, over every lane alike: which are open today nobody has said.
        const A = (y: number, z: number): C => V(u, l.y + y, z0 + 0.42 + z), wind = (a: C, b: C, d: C): void => { if (l.dir === 1) roofs.tri(a, d, b, GO); else roofs.tri(a, b, d, GO) }
        wind(A(-0.26, -0.02), A(0, -0.3), A(0.26, -0.02)); wind(A(-0.08, -0.02), A(0.08, -0.02), A(0.08, 0.28)); wind(A(-0.08, -0.02), A(0.08, 0.28), A(-0.08, 0.28))
      }
    }
  }
  if (body.triangles + roofs.triangles === 0) return null
  yield
  const group = L.group('osm-toll-plazas'), paint = metalPaint('osm-toll', 0.6, 0.05)
  group.userData.estimated = 'Islands, booths, barriers, height of the roof and its columns are the usual ones: only where the booths, the lanes and the outline of the roof are is mapped.'
  for (const [b, name] of [[body, 'islands'], [roofs, 'roofs']] as const) {
    if (b.triangles === 0) continue
    const mesh = new THREE.Mesh(b.geometry(), paint); mesh.name = `osm-furniture-toll-${name}`; mesh.castShadow = mesh.receiveShadow = true; group.add(mesh)
  }
  for (const o of [copies('toll-booths', boothShape(), booths[0], paint), copies('toll-booths-left', otherHand(boothShape()), booths[1], paint), copies('toll-housings', housingShape(), housings, paint), copies('toll-cushions', cushionShape(), cushions, paint)]) if (o) { o.castShadow = o.receiveShadow = true; group.add(o) }
  if (arms.length > 0) {
    const mesh = new THREE.InstancedMesh(armShape(), paint, arms.length), m = new THREE.Matrix4(), turn = new THREE.Matrix4(), up = new THREE.Vector3(0, 0, 1), side = new THREE.Vector3(1, 0, 0)
    arms.forEach((a, i) => {
      m.compose(new THREE.Vector3(a.x, a.y, a.z), new THREE.Quaternion().setFromAxisAngle(up, a.yaw ?? 0), new THREE.Vector3(1, 1, 1))
      mesh.setMatrixAt(i, m.multiply(turn.makeRotationAxis(side, a.up ? 1.35 : 0)).multiply(turn.makeScale(1, a.sy!, 1)))
    })
    mesh.name = 'osm-furniture-toll-arms'; mesh.computeBoundingSphere(); mesh.castShadow = true; group.add(mesh)
  }
  return group
}

/** Does the roof reach both ends of a beam at `x`? */
function insideAll(ring: ReadonlyArray<{ x: number; y: number }>, x: number, y0: number, y1: number): boolean {
  let hits = 0
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a.x > x) !== (b.x > x)) { const y = a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x); if (y > y0 + 1.5 && y < y1 - 1.5) hits++ } })
  return hits === 0
}

/** Where the outline is crossed at `y`: its nearest (-1) or farthest (1) edge along the road. */
function edgeAt(ring: ReadonlyArray<{ x: number; y: number }>, y: number, end: 1 | -1): number | null {
  const xs: number[] = []
  ring.forEach((a, i) => { const b = ring[(i + 1) % ring.length]; if ((a.y > y) !== (b.y > y)) xs.push(a.x + ((b.x - a.x) * (y - a.y)) / (b.y - a.y)) })
  return xs.length === 0 ? null : end < 0 ? Math.min(...xs) : Math.max(...xs)
}

/** A frame over the road with a reader of tags over it. */
function frame(b: ShapeBuilder, V: (x: number, y: number, z: number) => C, ground: (x: number, y: number) => number, y0: number, y1: number): void {
  const z = Math.max(ground(0, y0), ground(0, (y0 + y1) / 2), ground(0, y1)) + 5.7
  for (const y of [y0, y1]) for (const x of [-0.4, 0.4]) b.beam(V(x, y, ground(0, y) - 0.3), V(x, y, z + 0.9), 0.18, STEEL)
  for (const x of [-0.4, 0.4]) for (const h of [0, 0.9]) b.beam(V(x, y0, z + h), V(x, y1, z + h), 0.1, STEEL)
  const n = Math.max(3, Math.round((y1 - y0) / 1.4))
  for (let i = 0; i < n; i++) for (const x of [-0.4, 0.4]) b.beam(V(x, y0 + ((y1 - y0) * i) / n, z + (i % 2 ? 0 : 0.9)), V(x, y0 + ((y1 - y0) * (i + 1)) / n, z + (i % 2 ? 0.9 : 0)), 0.05, STEEL)
  for (let y = y0 + 1.8; y < y1 - 1; y += 1.8) b.beam(V(-0.75, y, z - 0.15), V(-0.55, y, z + 0.15), 0.4, WHITE)
}
