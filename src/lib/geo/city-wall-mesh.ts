// ─── city-wall-mesh ───────────────────────────────────────────────────────────
// Town walls as built (city-wall-plan): masonry from the ground outside to the walk, a wider
// foot, the breastwork and its merlons, towers above the walk, arches the street goes through,
// ruins that end where they were broken. One mesh of masonry, and one of copies for each thing
// there are many of; those are shared out in squares and leave the picture when they are
// smaller than a pixel (city-levels).

import * as THREE from 'three'
import { localFrame, type FurnitureLayer, type StreetFurnitureOptions } from './street-furniture'
import { WALL, createWallMaterial } from './wall-material'
import { SCHOOLS, inRing, planWalls, type Arch, type Edge, type P, type School, type WallPiece, type WallSolid } from './city-wall-plan'
import { ringTester } from './pond-carve'
import { variate } from './feature-variation'
import { runSliced, type SliceOptions } from './render-scheduler'
import { runToEnd, type Steps } from './steps'
import type { RampartMaterial } from './city-wall-tags'
import type { OsmFeature } from './osm-features'

type C = readonly [number, number, number]
type V3 = readonly [number, number, number]

/** Face, the dressed stones (jambs, caps, cordons), the walk, and how the face is drawn. */
const STUFF: Readonly<Record<RampartMaterial, { face: C; dressed: C; walk: C; pattern: number }>> = {
  brick: { face: [0.50, 0.225, 0.125], dressed: [0.54, 0.27, 0.16], walk: [0.44, 0.26, 0.175], pattern: WALL.brick },
  greyBrick: { face: [0.235, 0.235, 0.228], dressed: [0.30, 0.298, 0.285], walk: [0.29, 0.285, 0.27], pattern: WALL.brick },
  granite: { face: [0.445, 0.375, 0.275], dressed: [0.475, 0.415, 0.325], walk: [0.42, 0.375, 0.30], pattern: WALL.stone },
  limestone: { face: [0.475, 0.415, 0.315], dressed: [0.53, 0.475, 0.375], walk: [0.46, 0.415, 0.335], pattern: WALL.stone },
  earth: { face: [0.46, 0.265, 0.155], dressed: [0.48, 0.29, 0.18], walk: [0.44, 0.27, 0.17], pattern: WALL.cast },
  stone: { face: [0.40, 0.365, 0.305], dressed: [0.455, 0.42, 0.355], walk: [0.40, 0.37, 0.32], pattern: WALL.stone },
}
const SLATE: C = [0.115, 0.125, 0.15], WEEDS: C = [0.155, 0.185, 0.075], WOOD: C = [0.125, 0.068, 0.036], DARK: C = [0.018, 0.016, 0.014]
const mul = (c: C, k: number): C => [c[0] * k, c[1] * k, c[2] * k]
/** Under the ground, so that no slope shows a gap. */
const FOOT_M = 0.7
/** Nothing past this from the model: the district ends there. */
const REACH_M = 1500

class Masonry {
  pos: number[] = []; nor: number[] = []; col: number[] = []; wall: number[] = []; level: number[] = []
  /** Corners run counter-clockwise seen from outside; `uv` metres along and up. */
  quad(v: readonly [V3, V3, V3, V3], uv: readonly [number, number, number, number, number, number, number, number], n: readonly [V3, V3], c: C, pattern: number, h: number, c1: C = c): void {
    for (const i of [0, 1, 2, 0, 2, 3]) {
      const p = v[i], m = i === 0 || i === 3 ? n[0] : n[1], t = i > 1 ? c1 : c
      this.pos.push(p[0], p[1], p[2]); this.nor.push(m[0], m[1], m[2]); this.col.push(t[0], t[1], t[2])
      this.wall.push(uv[i * 2], uv[i * 2 + 1], pattern, h); this.level.push(p[2])
    }
  }
  tri(a: V3, b: V3, d: V3, n: V3, c: C, pattern: number): void {
    for (const p of [a, b, d]) { this.pos.push(p[0], p[1], p[2]); this.nor.push(n[0], n[1], n[2]); this.col.push(c[0], c[1], c[2]); this.wall.push(p[0], p[1], pattern, 1); this.level.push(p[2]) }
  }
  geometry(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry()
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.col, 3)); g.setAttribute('aWall', new THREE.Float32BufferAttribute(this.wall, 4)); g.setAttribute('aLevel', new THREE.Float32BufferAttribute(this.level, 1))
    g.computeBoundingSphere()
    return g
  }
}

interface Spot { x: number; y: number; z: number; yaw: number; sx: number; sy: number; sz: number; tone: C }
interface Out { m: Masonry; merlons: Map<School['merlon'], Spot[]>; slits: Spot[]; groundM: (x: number, y: number) => number }

const UP: V3 = [0, 0, 1]
const wrap = (line: ReadonlyArray<Edge>, i: number): Edge => line[(i + line.length) % line.length]

/** A point of the outline moved `d` out of the masonry, corners mitred and never far. */
function off(line: ReadonlyArray<Edge>, i: number, d: number): P {
  const e = wrap(line, i), k = d / Math.max(0.5, e.sx * e.nx + e.sy * e.ny)
  return { x: e.x + e.sx * k, y: e.y + e.sy * k }
}

function drawSolid(s: WallSolid, out: Out): void {
  const { m } = out, S = SCHOOLS[s.school], M = STUFF[s.material], ragged = s.ruined, bare = ragged || s.plain === true
  const lift = (e: Edge): number => (bare || s.roof ? (s.roof ? S.breastM + S.merlonM : 0) : e.face === 'out' || e.face === 'cut' ? S.breastM : S.breastM * 0.55)
  /** The normals of a side: rounded over a gentle turn, the side's own at a corner. */
  const normals = (line: ReadonlyArray<Edge>, i: number): [V3, V3] => {
    const e = line[i], q = wrap(line, i + 1), f: V3 = [e.nx, e.ny, 0]
    const soft = (v: Edge): V3 => (v.sx * e.nx + v.sy * e.ny > 0.9 ? [v.sx, v.sy, 0] : f)
    return [soft(e), soft(q)]
  }
  const lines = [s.outer, ...s.holes]
  for (const line of lines) {
    const n = line.length
    const wide = S.plinthOutM * (ragged ? 0.6 : 1), high = S.plinthM
    for (let i = 0; i < n; i++) {
      const e = line[i], q = wrap(line, i + 1)
      if (e.face === 'tower') continue
      const [n0, n1] = normals(line, i), l = Math.hypot(q.x - e.x, q.y - e.y)
      if (l < 0.01) continue
      const s0 = e.s, s1 = e.s + l, za = e.walkM + lift(e), zb = q.walkM + (q.face === e.face ? lift(q) : lift(e)), h = Math.max(za - e.footM, zb - q.footM)
      const wall = (a: P, b: P, za0: number, zb0: number, za1: number, zb1: number, c: C, pat = M.pattern, a1 = a, b1 = b, nn: [V3, V3] = [n0, n1]): void =>
        m.quad([[a.x, a.y, za0], [b.x, b.y, zb0], [b1.x, b1.y, zb1], [a1.x, a1.y, za1]], [s0, za0 - e.footM, s1, zb0 - q.footM, s1, zb1 - q.footM, s0, za1 - e.footM], nn, c, pat, h)
      // Not up a bank: there the wider foot stood out as a beam that climbed the wall.
      const plinth = e.face !== 'cut' && high < h * 0.6 && Math.abs(e.footM - q.footM) < Math.max(0.5, l * 0.7)
      if (plinth) {
        const a = off(line, i, wide), b = off(line, i + 1, wide), k: V3 = [e.nx * 0.55, e.ny * 0.55, 0.83]
        wall(a, b, e.footM - FOOT_M, q.footM - FOOT_M, e.footM + high, q.footM + high, mul(M.face, 0.92))
        wall(a, b, e.footM + high, q.footM + high, e.footM + high + wide * 0.9, q.footM + high + wide * 0.9, mul(M.face, 1.06), WALL.plain, e, q, [k, k])
        wall(e, q, e.footM + high, q.footM + high, za, zb, M.face)
      } else wall(e, q, e.footM - FOOT_M, q.footM - FOOT_M, za, zb, M.face)
      if (bare) continue
      // The course under the walk.
      if (S.cordon && e.face !== 'cut' && l > 0.3) {
        const a = off(line, i, 0.11), b = off(line, i + 1, 0.11), z0 = -0.24, z1 = -0.02
        wall(a, b, e.walkM + z0, q.walkM + z0, e.walkM + z1, q.walkM + z1, M.dressed, WALL.plain)
        m.quad([[a.x, a.y, e.walkM + z1], [b.x, b.y, q.walkM + z1], [q.x, q.y, q.walkM + z1 + 0.04], [e.x, e.y, e.walkM + z1 + 0.04]], [s0, 0, s1, 0, s1, 0.1, s0, 0.1], [UP, UP], M.dressed, WALL.plain, 1)
        m.quad([[e.x, e.y, e.walkM + z0 - 0.02], [q.x, q.y, q.walkM + z0 - 0.02], [b.x, b.y, q.walkM + z0], [a.x, a.y, e.walkM + z0]], [s0, 0, s1, 0, s1, 0.1, s0, 0.1], [[0, 0, -1], [0, 0, -1]], mul(M.dressed, 0.6), WALL.plain, 1)
      }
      if (s.roof) continue
      // The breastwork's top and its back.
      const t = e.face === 'in' ? S.breastThickM * 0.7 : S.breastThickM, room = Math.min(t, e.thickM * 0.35), a = off(line, i, -room), b = off(line, i + 1, -room), c = { x: a.x, y: a.y }, d = { x: b.x, y: b.y }
      m.quad([[e.x, e.y, za], [q.x, q.y, zb], [d.x, d.y, zb], [c.x, c.y, za]], [s0, 0, s1, 0, s1, room, s0, room], [UP, UP], M.dressed, WALL.plain, 1)
      const nb: V3 = [-e.nx, -e.ny, 0]
      m.quad([[d.x, d.y, q.walkM], [c.x, c.y, e.walkM], [c.x, c.y, za], [d.x, d.y, zb]], [s1, 0, s0, 0, s0, za - e.walkM, s1, zb - q.walkM], [nb, nb], mul(M.face, 0.93), M.pattern, za - e.walkM)
    }
    if (bare || s.roof) continue
    crown(line, s, S, M, out)
  }
  // ── The walk ──
  // Behind its breastwork by a hand: the triangulation joins points in a line past each other, and the edge came out through the face.
  const behind = bare || s.roof ? 0 : -0.12
  const flat = lines.map((l) => l.map((e, i) => { const p = behind ? off(l, i, behind) : e; return new THREE.Vector2(p.x, p.y) })), all = lines.flatMap((l, k) => l.map((e, i) => ({ x: flat[k][i].x, y: flat[k][i].y, walkM: e.walkM })))
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat[0], flat.slice(1))) {
    const v = [all[a], all[b], all[c]].map((e): V3 => [e.x, e.y, e.walkM + (ragged ? 0 : 0.01)])
    const turn = (v[1][0] - v[0][0]) * (v[2][1] - v[0][1]) - (v[1][1] - v[0][1]) * (v[2][0] - v[0][0]), q = turn > 0 ? v[1] : v[2], w = turn > 0 ? v[2] : v[1]
    if (ragged) overgrown(m, v[0], q, w, M)
    else m.tri(v[0], q, w, UP, M.walk, WALL.plain)
  }
  if (s.roof) pointedRoof(s, out)
}

/** Longer than this an edge across a broken top is cut in two, metres. */
const TOP_EDGE_M = 2.2

/**
 * The top of a ruin: rubble and what grows in it, in heaps. Cut along its edges, each asked on
 * its own, so that two triangles always cut the one they share alike.
 */
function overgrown(m: Masonry, a: V3, b: V3, c: V3, M: (typeof STUFF)[RampartMaterial]): void {
  const long = (p: V3, q: V3): number => Math.hypot(p[0] - q[0], p[1] - q[1]), ab = long(a, b), bc = long(b, c), ca = long(c, a), most = Math.max(ab, bc, ca)
  if (most > TOP_EDGE_M) {
    const mid = (p: V3, q: V3): V3 => { const x = (p[0] + q[0]) / 2, y = (p[1] + q[1]) / 2; return [x, y, (p[2] + q[2]) / 2 + 0.16 * Math.sin(x * 0.9 + y * 0.35) + 0.13 * Math.sin(y * 1.3 - x * 0.5) + 0.05] }
    if (most === ab) { const p = mid(a, b); overgrown(m, a, p, c, M); overgrown(m, p, b, c, M) }
    else if (most === bc) { const p = mid(b, c); overgrown(m, a, b, p, M); overgrown(m, a, p, c, M) }
    else { const p = mid(c, a); overgrown(m, a, b, p, M); overgrown(m, p, b, c, M) }
    return
  }
  const n = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]).cross(new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2])).normalize()
  const weeds = (p: V3): number => Math.max(0, Math.min(1, 0.72 + 0.45 * Math.sin(p[0] * 0.55 + 1.4 * Math.sin(p[1] * 0.37)) + 0.35 * Math.sin(p[1] * 0.83 - p[0] * 0.21)))
  const at = [a, b, c], k = at.map(weeds), green = k[0] + k[1] + k[2] > 1.5
  at.forEach((p, i) => {
    m.pos.push(p[0], p[1], p[2]); m.nor.push(n.x, n.y, Math.max(0.3, n.z)); m.level.push(p[2])
    for (let j = 0; j < 3; j++) m.col.push(M.walk[j] * 0.9 * (1 - k[i]) + WEEDS[j] * k[i])
    m.wall.push(p[0], p[1], green ? WALL.leaves : WALL.plain, 1)
  })
}

/** Merlons along what looks out, whole ones only, and slits below them. */
function crown(line: Edge[], s: WallSolid, S: School, M: (typeof STUFF)[RampartMaterial], out: Out): void {
  const n = line.length, starts = (i: number): boolean => line[i].face === 'out' && (wrap(line, i - 1).face !== 'out' || corner(line, i))
  let first = 0
  while (first < n && !starts(first)) first++
  if (first === n) first = 0
  const list = out.merlons.get(S.merlon) ?? []
  out.merlons.set(S.merlon, list)
  for (let k = 0; k < n;) {
    const i0 = (first + k) % n
    if (line[i0].face !== 'out') { k++; continue }
    // One straight or gently bent run of the outline.
    const run: Array<{ a: P; b: P; za: number; zb: number; l: number; e: Edge }> = []
    let long = 0
    do {
      const i = (first + k) % n, e = line[i], q = wrap(line, i + 1), back = -Math.min(S.breastThickM, e.thickM * 0.35) / 2, a = off(line, i, back), b = off(line, i + 1, back), l = Math.hypot(b.x - a.x, b.y - a.y)
      run.push({ a, b, za: e.walkM + S.breastM, zb: q.walkM + S.breastM, l, e }); long += l; k++
    } while (k < n && !starts((first + k) % n) && line[(first + k) % n].face === 'out')
    const pitch = S.merlonWideM + S.gapM
    if (long < S.merlonWideM + 0.2) continue
    const count = Math.max(1, Math.floor((long + S.gapM) / pitch)), step = count > 1 ? (long - S.merlonWideM) / (count - 1) : 0
    const tower = s.part !== 'curtain'
    let at = 0, seen = 0
    const place = (d: number): { x: number; y: number; z: number; yaw: number; e: Edge; f: number } => {
      while (at < run.length - 1 && d > seen + run[at].l) { seen += run[at].l; at++ }
      const r = run[at], f = r.l ? Math.max(0, Math.min(1, (d - seen) / r.l)) : 0
      return { x: r.a.x + (r.b.x - r.a.x) * f, y: r.a.y + (r.b.y - r.a.y) * f, z: r.za + (r.zb - r.za) * f, yaw: Math.atan2(r.b.y - r.a.y, r.b.x - r.a.x), e: r.e, f }
    }
    for (let j = 0; j < count; j++) {
      const p = place(count > 1 ? S.merlonWideM / 2 + j * step : long / 2), v = variate(`${s.id}:${Math.round(p.x * 2)}:${Math.round(p.y * 2)}`, 8)
      list.push({ x: p.x, y: p.y, z: p.z - 0.02, yaw: p.yaw, sx: S.merlonWideM, sy: Math.min(S.breastThickM, p.e.thickM * 0.35), sz: S.merlonM * (0.97 + 0.05 * v), tone: mul(M.face, 0.93 + 0.16 * v) })
    }
    at = 0; seen = 0
    // Arrow slits: every few metres of a tower, few in a curtain.
    if (s.school === 'lanna' || s.school === 'maghreb') continue
    const every = tower ? 4.2 : 19, high = s.heightM
    for (let d = every / 2; d < long && high > 5; d += every) {
      const p = place(d), z = p.e.walkM - (tower ? 2.1 : 1.9)
      if (z - p.e.footM < 2.2) continue
      const half = Math.min(S.breastThickM, p.e.thickM * 0.35) / 2
      out.slits.push({ x: p.x + p.e.nx * half, y: p.y + p.e.ny * half, z, yaw: p.yaw, sx: 1, sy: 1, sz: 1, tone: M.dressed })
    }
  }
}
const corner = (line: ReadonlyArray<Edge>, i: number): boolean => { const a = wrap(line, i - 1), b = line[i]; return a.nx * b.nx + a.ny * b.ny < 0.8 }

/** Slates laid round a cone, course by course, its edge past the wall. */
function pointedRoof(s: WallSolid, out: Out): void {
  const { at, riseM } = s.roof!, line = s.outer, S = SCHOOLS[s.school], z = Math.max(...line.map((e) => e.walkM)) + S.breastM + S.merlonM - 0.15
  const eave = line.map((_, i) => off(line, i, 0.45)), rows = 7
  for (let i = 0; i < line.length; i++) {
    const a = eave[i], b = eave[(i + 1) % eave.length], l = Math.hypot(b.x - a.x, b.y - a.y)
    const nn = (p: P): V3 => { const dx = p.x - at.x, dy = p.y - at.y, r = Math.hypot(dx, dy) || 1, k = Math.hypot(riseM, r); return [(dx / r) * (riseM / k), (dy / r) * (riseM / k), r / k] }
    for (let r = 0; r < rows; r++) {
      const f = r / rows, g = (r + 1) / rows, p = (v: P, k: number): V3 => [v.x + (at.x - v.x) * k, v.y + (at.y - v.y) * k, z + riseM * k]
      const tone = mul(SLATE, 0.86 + 0.3 * variate(`${s.id}:${i}:${r}`, 4))
      if (r === rows - 1) { const n = nn(a); out.m.tri(p(a, f), p(b, f), [at.x, at.y, z + riseM], n, tone, WALL.plain) } else out.m.quad([p(a, f), p(b, f), p(b, g), p(a, g)], [0, f, l, f, l, g, 0, g], [nn(a), nn(b)], tone, WALL.plain, 1)
    }
    const e = line[i], q = wrap(line, i + 1)
    out.m.quad([[e.x, e.y, z], [q.x, q.y, z], [b.x, b.y, z], [a.x, a.y, z]], [0, 0, l, 0, l, 0.4, 0, 0.4], [[0, 0, -1], [0, 0, -1]], mul(SLATE, 0.5), WALL.plain, 1)
  }
}

/** What stands over a street: two faces with their ring of voussoirs, and the vault between them. */
function drawArch(a: Arch, out: Out): void {
  const { m } = out, S = SCHOOLS[a.school], M = STUFF[a.material], C = a.columns, n = C.length, top = a.walkM + S.breastM, g = a.groundM
  const u = (k: number): number => (a.widthM * k) / (n - 1)
  const side = (which: 'front' | 'back'): void => {
    const sign = which === 'front' ? -1 : 1, nn: V3 = [a.dir.x * sign, a.dir.y * sign, 0], order = which === 'front' ? [1, 0] : [0, 1]
    const at = (k: number, z: number, d: number): V3 => [C[k][which].x + a.dir.x * d * sign, C[k][which].y + a.dir.y * d * sign, z]
    for (let k = 0; k + 1 < n; k++) {
      const [i, j] = [k + order[0], k + order[1]], ring = 0.5
      const zi = g + C[i].rise, zj = g + C[j].rise
      m.quad([at(i, zi, 0), at(j, zj, 0), at(j, top, 0), at(i, top, 0)], [u(i), C[i].rise, u(j), C[j].rise, u(j), top - g, u(i), top - g], [nn, nn], M.face, M.pattern, top - g)
      // The ring of the arch, proud of the wall.
      const tone = mul(M.dressed, k % 2 ? 1.04 : 0.93)
      m.quad([at(i, zi - 0.01, 0.07), at(j, zj - 0.01, 0.07), at(j, zj + ring, 0.07), at(i, zi + ring, 0.07)], [0, 0, 1, 0, 1, 1, 0, 1], [nn, nn], tone, WALL.plain, 1)
      m.quad([at(i, zi + ring, 0.07), at(j, zj + ring, 0.07), at(j, zj + ring, 0), at(i, zi + ring, 0)], [0, 0, 1, 0, 1, 0.1, 0, 0.1], [UP, UP], tone, WALL.plain, 1)
      m.quad([at(j, zj - 0.01, 0.07), at(i, zi - 0.01, 0.07), at(i, zi - 0.01, -0.3), at(j, zj - 0.01, -0.3)], [0, 0, 1, 0, 1, 0.1, 0, 0.1], [[0, 0, -1], [0, 0, -1]], mul(tone, 0.8), WALL.plain, 1)
    }
    // Merlons over it, on the side they look from.
    if (a.out === sign || a.out === 0) {
      const list = out.merlons.get(S.merlon) ?? [], p = C[0][which], q = C[n - 1][which], l = Math.hypot(q.x - p.x, q.y - p.y), count = Math.max(1, Math.round((l + S.gapM) / (S.merlonWideM + S.gapM)))
      out.merlons.set(S.merlon, list)
      for (let k = 0; k < count; k++) { const f = (k + 0.5) / count; list.push({ x: p.x + (q.x - p.x) * f - a.dir.x * sign * S.breastThickM * 0.5, y: p.y + (q.y - p.y) * f - a.dir.y * sign * S.breastThickM * 0.5, z: top - 0.02, yaw: Math.atan2(q.y - p.y, q.x - p.x), sx: S.merlonWideM, sy: S.breastThickM, sz: S.merlonM, tone: M.face }) }
    }
  }
  side('front'); side('back')
  for (let k = 0; k + 1 < n; k++) {
    const p = C[k], q = C[k + 1], z0 = g + p.rise, z1 = g + q.rise
    m.quad([[p.front.x, p.front.y, z0], [p.back.x, p.back.y, z0], [q.back.x, q.back.y, z1], [q.front.x, q.front.y, z1]], [0, u(k), 4, u(k), 4, u(k + 1), 0, u(k + 1)], [[0, 0, -1], [0, 0, -1]], mul(M.face, 0.62), M.pattern, 6)
    // Breastworks front and back, and the walk between them, as one top.
    m.quad([[p.front.x, p.front.y, a.walkM + 0.012], [q.front.x, q.front.y, a.walkM + 0.012], [q.back.x, q.back.y, a.walkM + 0.012], [p.back.x, p.back.y, a.walkM + 0.012]], [u(k), 0, u(k + 1), 0, u(k + 1), 2, u(k), 2], [UP, UP], M.walk, WALL.plain, 1)
  }
  for (const which of ['front', 'back'] as const) {
    const sign = which === 'front' ? 1 : -1, t = S.breastThickM * sign, p = C[0][which], q = C[n - 1][which], i = { x: p.x + a.dir.x * t, y: p.y + a.dir.y * t }, j = { x: q.x + a.dir.x * t, y: q.y + a.dir.y * t }, nb: V3 = [a.dir.x * sign, a.dir.y * sign, 0]
    m.quad([[p.x, p.y, top], [q.x, q.y, top], [j.x, j.y, top], [i.x, i.y, top]], [0, 0, a.widthM, 0, a.widthM, 0.5, 0, 0.5], [UP, UP], M.dressed, WALL.plain, 1)
    m.quad([[i.x, i.y, a.walkM], [j.x, j.y, a.walkM], [j.x, j.y, top], [i.x, i.y, top]], [0, 0, a.widthM, 0, a.widthM, S.breastM, 0, S.breastM], [nb, nb], mul(M.face, 0.93), M.pattern, S.breastM)
  }
  // The jambs: dressed blocks, long and short, a hand proud of the wall.
  for (const which of ['front', 'back'] as const) for (const k of [0, n - 1]) {
    const sign = which === 'front' ? -1 : 1, p = C[k][which], e = k === 0 ? 1 : -1, across = { x: -a.dir.y * e, y: a.dir.x * e }
    for (let z = 0, i = 0; z < a.springM; z += 0.45, i++) {
      const w = i % 2 ? 0.62 : 0.38, h = Math.min(0.43, a.springM - z), tone = mul(M.dressed, 0.94 + 0.12 * variate(`${a.id}:${k}:${i}`, 2)), o = (s: number, d: number, zz: number): V3 => [p.x - across.x * s + a.dir.x * sign * d, p.y - across.y * s + a.dir.y * sign * d, g + zz], nn: V3 = [a.dir.x * sign, a.dir.y * sign, 0]
      m.quad([o(0, 0.07, z), o(w, 0.07, z), o(w, 0.07, z + h), o(0, 0.07, z + h)], [0, 0, w, 0, w, h, 0, h], [nn, nn], tone, WALL.plain, 1)
      m.quad([o(w, 0.07, z), o(w, 0, z), o(w, 0, z + h), o(w, 0.07, z + h)], [0, 0, w, 0, w, h, 0, h], [[-across.x, -across.y, 0], [-across.x, -across.y, 0]], mul(tone, 0.85), WALL.plain, 1)
      m.quad([o(0, 0.07, z), o(0, -0.4, z), o(0, -0.4, z + h), o(0, 0.07, z + h)], [0, 0, w, 0, w, h, 0, h], [[across.x, across.y, 0], [across.x, across.y, 0]], mul(tone, 0.9), WALL.plain, 1)
    }
  }
}

/** The doors of a gate that stands in a gap: two leaves of planks, folded back against its ends. */
function drawDoors(a: P, b: P, material: RampartMaterial, out: Out): void {
  const { m } = out, M = STUFF[material], l = Math.hypot(b.x - a.x, b.y - a.y), d = { x: (b.x - a.x) / l, y: (b.y - a.y) / l }, n = { x: -d.y, y: d.x }, g = out.groundM((a.x + b.x) / 2, (a.y + b.y) / 2), h = 4.1, half = Math.min(2.6, l / 2 - 0.3)
  const box = (c: P, u: P, hu: number, hv: number, z0: number, z1: number, tone: C, pattern: number): void => {
    const v = { x: -u.y, y: u.x }, at = (i: number, j: number): P => ({ x: c.x + u.x * hu * i + v.x * hv * j, y: c.y + u.y * hu * i + v.y * hv * j }), r = [at(-1, -1), at(1, -1), at(1, 1), at(-1, 1)]
    for (let i = 0; i < 4; i++) { const p = r[i], q = r[(i + 1) % 4], w = Math.hypot(q.x - p.x, q.y - p.y), nn: V3 = [(q.y - p.y) / w, -(q.x - p.x) / w, 0]; m.quad([[p.x, p.y, z0], [q.x, q.y, z0], [q.x, q.y, z1], [p.x, p.y, z1]], [0, 0, w, 0, w, z1 - z0, 0, z1 - z0], [nn, nn], tone, pattern, z1 - z0) }
    m.quad([[r[0].x, r[0].y, z1], [r[1].x, r[1].y, z1], [r[2].x, r[2].y, z1], [r[3].x, r[3].y, z1]], [0, 0, 1, 0, 1, 1, 0, 1], [UP, UP], tone, WALL.plain, 1)
  }
  for (const [p, s] of [[a, 1], [b, -1]] as const) {
    // The pier the leaf hangs from, a little higher than the wall.
    box({ x: p.x + d.x * 0.25 * s, y: p.y + d.y * 0.25 * s }, d, 0.45, 2.35, g - FOOT_M, g + 5.6, M.face, M.pattern)
    box({ x: p.x + d.x * 0.25 * s, y: p.y + d.y * 0.25 * s }, d, 0.6, 2.5, g + 5.6, g + 5.85, M.dressed, WALL.plain)
    // Its leaf, open inwards at 75 degrees.
    const c = Math.cos(1.3), k = Math.sin(1.3), u = { x: d.x * c * s + n.x * k, y: d.y * c * s + n.y * k }, hinge = { x: p.x + d.x * 0.75 * s, y: p.y + d.y * 0.75 * s }
    box({ x: hinge.x + u.x * half * 0.5, y: hinge.y + u.y * half * 0.5 }, u, half * 0.5, 0.07, g + 0.06, g + h, WOOD, WALL.boards)
    for (const z of [0.5, h / 2, h - 0.6]) box({ x: hinge.x + u.x * half * 0.5, y: hinge.y + u.y * half * 0.5 }, u, half * 0.49, 0.1, g + z, g + z + 0.22, mul(WOOD, 0.75), WALL.plain)
  }
}

/** One merlon, a metre each way, standing on its foot. Its thickness is its own +Y and -Y. */
function merlonShape(kind: School['merlon'], pattern: number): THREE.BufferGeometry {
  const m = new Masonry(), W: C = [1, 1, 1]
  const profile: Array<readonly [number, number]> = kind === 'leaf' ? [[0.5, 0], [0.5, 0.52], [0.36, 0.76], [0.16, 0.9], [0, 1], [-0.16, 0.9], [-0.36, 0.76], [-0.5, 0.52], [-0.5, 0]]
    : kind === 'step' ? [[0.5, 0], [0.5, 0.45], [0.3, 0.45], [0.3, 0.75], [0.12, 0.75], [0.12, 1], [-0.12, 1], [-0.12, 0.75], [-0.3, 0.75], [-0.3, 0.45], [-0.5, 0.45], [-0.5, 0]]
      : kind === 'cap' ? [[0.5, 0], [0.5, 0.74], [-0.5, 0.74], [-0.5, 0]] : [[0.5, 0], [0.5, 0.92], [-0.5, 0.92], [-0.5, 0]]
  const tris = THREE.ShapeUtils.triangulateShape(profile.map(([x, z]) => new THREE.Vector2(x, z)), [])
  for (const y of [-0.5, 0.5]) for (const t of tris) {
    const v = t.map((i): V3 => [profile[i][0], y, profile[i][1]]), n: V3 = [0, Math.sign(y), 0]
    const turn = (v[1][0] - v[0][0]) * (v[2][2] - v[0][2]) - (v[1][2] - v[0][2]) * (v[2][0] - v[0][0])
    m.tri(v[0], turn > 0 === y < 0 ? v[1] : v[2], turn > 0 === y < 0 ? v[2] : v[1], n, W, pattern)
  }
  for (let i = 0; i + 1 < profile.length; i++) {
    const [x0, z0] = profile[i], [x1, z1] = profile[i + 1], l = Math.hypot(x1 - x0, z1 - z0) || 1, n: V3 = [(z1 - z0) / l, 0, -(x1 - x0) / l]
    m.quad([[x0, -0.5, z0], [x0, 0.5, z0], [x1, 0.5, z1], [x1, -0.5, z1]], [0, z0, 1, z0, 1, z1, 0, z1], [n, n], n[2] > 0.3 ? [1.12, 1.12, 1.12] : W, n[2] > 0.3 ? WALL.plain : pattern, 1)
  }
  if (kind === 'cap' || kind === 'plain') {
    // A slab that sheds the rain: four slopes on Castile's, a flat one with an edge on the rest.
    const z = kind === 'cap' ? 0.74 : 0.92, e = 0.56, L: C = [1.12, 1.12, 1.12], r: V3[] = [[-e, -e, z], [e, -e, z], [e, e, z], [-e, e, z]]
    if (kind === 'cap') for (let i = 0; i < 4; i++) { const p = r[i], q = r[(i + 1) % 4], n: V3 = [((p[0] + q[0]) / 2) * 0.9, ((p[1] + q[1]) / 2) * 0.9, 0.86]; m.tri(p, q, [0, 0, 1], n, L, WALL.plain) }
    else { for (let i = 0; i < 4; i++) { const p = r[i], q = r[(i + 1) % 4], n: V3 = [Math.sign(Math.round(p[0] + q[0])), Math.sign(Math.round(p[1] + q[1])), 0]; m.quad([p, q, [q[0], q[1], 1], [p[0], p[1], 1]], [0, 0, 1, 0, 1, 0.1, 0, 0.1], [n, n], L, WALL.plain, 1) } m.quad([[-e, -e, 1], [e, -e, 1], [e, e, 1], [-e, e, 1]], [0, 0, 1, 0, 1, 1, 0, 1], [UP, UP], L, WALL.plain, 1) }
  }
  return m.geometry()
}

/** A slit with its dressed stones: dark behind, framed. Looks along -Y, out of the wall. */
function slitShape(): THREE.BufferGeometry {
  const m = new Masonry(), W: C = [1.05, 1.05, 1.05], B: C = [DARK[0] / 0.45, DARK[1] / 0.45, DARK[2] / 0.45], y = -0.05, n: V3 = [0, -1, 0]
  const face = (x0: number, x1: number, z0: number, z1: number, d: number, c: C): void => m.quad([[x0, d, z0], [x1, d, z0], [x1, d, z1], [x0, d, z1]], [x0, z0, x1, z0, x1, z1, x0, z1], [n, n], c, WALL.plain, 1)
  face(-0.07, 0.07, 0, 1.15, -0.012, B)
  face(-0.3, -0.07, -0.18, 1.33, y, W); face(0.07, 0.3, -0.18, 1.33, y, W); face(-0.07, 0.07, 1.15, 1.33, y, W); face(-0.07, 0.07, -0.18, 0, y, W)
  for (const s of [-1, 1]) m.quad(s < 0 ? [[-0.07, y, 0], [-0.07, 0, 0], [-0.07, 0, 1.15], [-0.07, y, 1.15]] : [[0.07, 0, 0], [0.07, y, 0], [0.07, y, 1.15], [0.07, 0, 1.15]], [0, 0, 0.1, 0, 0.1, 1, 0, 1], [[-s, 0, 0], [-s, 0, 0]], [0.5, 0.5, 0.5], WALL.plain, 1)
  for (const s of [-1, 1]) m.quad(s > 0 ? [[0.3, y, -0.18], [0.3, 0.02, -0.18], [0.3, 0.02, 1.33], [0.3, y, 1.33]] : [[-0.3, 0.02, -0.18], [-0.3, y, -0.18], [-0.3, y, 1.33], [-0.3, 0.02, 1.33]], [0, 0, 0.1, 0, 0.1, 1, 0, 1], [[s, 0, 0], [s, 0, 0]], [0.85, 0.85, 0.85], WALL.plain, 1)
  return m.geometry()
}

function copies(shape: THREE.BufferGeometry, material: THREE.Material, spots: ReadonlyArray<Spot>, name: string): THREE.InstancedMesh {
  const mesh = new THREE.InstancedMesh(shape, material, spots.length), m = new THREE.Matrix4(), q = new THREE.Quaternion(), z = new THREE.Vector3(0, 0, 1), c = new THREE.Color(), p = new THREE.Vector3(), s = new THREE.Vector3()
  spots.forEach((o, i) => { mesh.setMatrixAt(i, m.compose(p.set(o.x, o.y, o.z), q.setFromAxisAngle(z, o.yaw), s.set(o.sx, o.sy, o.sz))); mesh.setColorAt(i, c.setRGB(o.tone[0], o.tone[1], o.tone[2])) })
  mesh.name = name
  mesh.computeBoundingSphere()
  return mesh
}

export function wallPieces(features: ReadonlyArray<OsmFeature>, toLocal: (p: { lat: number; lon: number }) => P): WallPiece[] {
  return features.filter((f) => f.style.rampart && f.ring && f.ring.length > 2).map((f) => {
    const r = f.style.rampart!
    return { id: f.id, part: r.part, school: r.school, material: r.material, ring: f.ring!.map(toLocal), heightM: r.heightM, ruined: r.ruined, plain: r.plain, leaves: r.leaves, ways: r.ways.map((w) => ({ a: toLocal(w.a), b: toLocal(w.b), widthM: w.widthM, heightM: w.heightM, open: w.open })) }
  }).filter((p) => Math.min(...p.ring.map((q) => Math.hypot(q.x, q.y))) < REACH_M)
}

export function* cityWallSteps(features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): Steps<FurnitureLayer | null> {
  if (!features.some((f) => f.style.rampart)) return null
  const L = localFrame(opts), pieces = wallPieces(features, L.toLocal)
  if (!pieces.length) return null
  const water = features.filter((f) => f.kind === 'water' && f.ring && f.ring.length > 2).map((f) => { const r = f.ring!.map(L.toLocal), on = ringTester(r), xs = r.map((p) => p.x), ys = r.map((p) => p.y); return { on, large: (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys)) > 400, x0: Math.min(...xs), x1: Math.max(...xs), y0: Math.min(...ys), y1: Math.max(...ys) } }).filter((w) => w.large)
  const groundM = (x: number, y: number): number => L.groundM({ x, y })
  const plan = yield* planWalls({ pieces, groundM, wet: water.length ? (x, y) => water.some((w) => x >= w.x0 && x <= w.x1 && y >= w.y0 && y <= w.y1 && w.on(x, y)) : undefined, excluded: L.excluded })
  const out: Out = { m: new Masonry(), merlons: new Map(), slits: [], groundM }
  for (const s of plan.solids) { yield; drawSolid(s, out) }
  for (const a of plan.arches) { yield; drawArch(a, out) }
  for (const d of plan.doors) drawDoors(d.a, d.b, d.material, out)
  if (!out.m.pos.length) return null
  yield
  const group = L.group('osm-city-walls'), body = new THREE.Mesh(out.m.geometry(), createWallMaterial())
  body.name = 'osm-barriers'
  group.add(body)
  // No copy may stand inside a gatehouse or a tower that is higher than it.
  const tall = plan.solids.filter((s) => s.part !== 'curtain').map((s) => ({ s, top: Math.max(...s.outer.map((e) => e.walkM)), x0: Math.min(...s.outer.map((e) => e.x)), x1: Math.max(...s.outer.map((e) => e.x)), y0: Math.min(...s.outer.map((e) => e.y)), y1: Math.max(...s.outer.map((e) => e.y)) }))
  const free = (o: Spot): boolean => !tall.some((t) => o.z < t.top - 0.3 && o.x > t.x0 && o.x < t.x1 && o.y > t.y0 && o.y < t.y1 && inRing(o, t.s.outer) && !t.s.outer.some((e) => Math.hypot(e.x - o.x, e.y - o.y) < 0.4))
  const pattern = STUFF[pieces[0].material].pattern
  for (const [kind, spots] of out.merlons) { yield; const mine = spots.filter(free); if (mine.length) group.add(copies(merlonShape(kind, pattern), body.material, mine, 'osm-furniture-wall-merlons')) }
  if (out.slits.length) { const mine = out.slits.filter(free); if (mine.length) group.add(copies(slitShape(), body.material, mine, 'osm-furniture-wall-slits')) }
  group.userData.estimated = 'The outline is mapped. A height without a tag, the merlons, the foot, the arches and what a tower stands above the walk are the usual ones of the region.'
  group.userData.walls = plan.solids.map((s) => ({ id: s.id, part: s.part, heightM: Math.round(s.heightM * 10) / 10, estimated: s.estimated }))
  return { object: group, count: pieces.length, counts: { barriers: pieces.length } }
}

/** All of it at once, for tests. */
export const buildCityWalls = (features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions): FurnitureLayer | null => runToEnd(cityWallSteps(features, opts))

/** A slice at a time; `undefined` means cancelled. */
export const buildCityWallsSliced = (features: ReadonlyArray<OsmFeature>, opts: StreetFurnitureOptions, slice: SliceOptions = {}): Promise<FurnitureLayer | null | undefined> => runSliced(cityWallSteps(features, opts), slice)
