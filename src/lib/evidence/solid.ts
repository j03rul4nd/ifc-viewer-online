// ─── What a photo laid over the model has before it ──────────────────────────
// Pure. The triangles of the models of a project in one place, and rays through
// them: which piece is where a photo is pressed, and which pieces a photo sees.
// Nothing is said to be sure that would change by moving the photo as much as
// it may be off. In metres of the project, z up.

import type { ReadElement, ReadFile } from '../workspace/round-clash/read'
import { axesOf, rayOf, slack, type CameraPair, type P3, type PhotoCamera, type Pose } from './camera'
import { placed, type Placing } from './fit'
import { FAR_M, GLASS, type Sight } from './sees'

/** `d`: the version it comes from. */
export type Piece = Pick<ReadElement, 'g' | 'n' | 'c' | 's' | 'z'> & { d: string }
export interface Solid {
  pieces: Piece[]
  /** Around `origin`, so that a model with the numbers of a map loses nothing. Nine for each triangle, in the order of the tree. */
  tri: Float32Array; of: Uint32Array; origin: P3
  /** Six of each box; and of each one, where its triangles begin and how many, or its second child and 0. */
  box: Float32Array; at: Uint32Array; n: Uint32Array
}

/** Triangles in a leaf. */
const LEAF = 6
export function solidOf(files: ReadonlyArray<{ d: string; file: ReadFile; move?: Placing | null }>): Solid {
  const pieces: Piece[] = [], total = files.reduce((n, f) => n + f.file.positions.length, 0) / 9, raw = new Float32Array(total * 9), own = new Uint32Array(total); let origin: P3 | null = null, k = 0
  for (const { d, file: { elements, offsets, origins, positions: p }, move } of files) for (let i = 0; i < elements.length; i++) {
    if (offsets[i + 1] <= offsets[i]) continue
    const e = elements[i], ox = origins[i * 3], oy = -origins[i * 3 + 2], oz = origins[i * 3 + 1]
    if (!origin) { const [x, y] = move ? placed(move, ox, oy) : [ox, oy]; origin = [Math.round(x), Math.round(y), 0] }
    for (let j = offsets[i]; j < offsets[i + 1]; j += 3) { let x = p[j] + ox, y = oy - p[j + 2], z = p[j + 1] + oz; if (move) { [x, y] = placed(move, x, y); z += move.dz } raw[k * 9 + (j - offsets[i]) % 9] = x - origin[0]; raw[k * 9 + (j - offsets[i]) % 9 + 1] = y - origin[1]; raw[k * 9 + (j - offsets[i]) % 9 + 2] = z; if ((j - offsets[i]) % 9 === 6) own[k++] = pieces.length }
    pieces.push({ g: e.g, n: e.n, c: e.c, s: e.s, z: e.z === null ? null : e.z + (move?.dz ?? 0), d })
  }
  // A tree of boxes, cut by the middle of its longest side.
  const order = Uint32Array.from({ length: total }, (_, i) => i), mid = new Float32Array(total * 3), box: number[] = [], at: number[] = [], n: number[] = []
  for (let i = 0; i < total; i++) for (let a = 0; a < 3; a++) mid[i * 3 + a] = (Math.min(raw[i * 9 + a], raw[i * 9 + 3 + a], raw[i * 9 + 6 + a]) + Math.max(raw[i * 9 + a], raw[i * 9 + 3 + a], raw[i * 9 + 6 + a])) / 2
  const make = (from: number, to: number): number => {
    const me = at.length, b = [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity], m = [...b]
    for (let i = from; i < to; i++) { const t = order[i]; for (let a = 0; a < 3; a++) { for (let v = 0; v < 9; v += 3) { const x = raw[t * 9 + v + a]; if (x < b[a]) b[a] = x; if (x > b[a + 3]) b[a + 3] = x } const c = mid[t * 3 + a]; if (c < m[a]) m[a] = c; if (c > m[a + 3]) m[a + 3] = c } }
    box.push(...b); at.push(from); n.push(to - from); if (to - from <= LEAF) return me
    const s = [0, 1, 2].map((a) => m[a + 3] - m[a]), a = s[0] >= s[1] && s[0] >= s[2] ? 0 : s[1] >= s[2] ? 1 : 2, half = (m[a] + m[a + 3]) / 2; let i = from, j = to - 1
    while (i <= j) if (mid[order[i] * 3 + a] < half) i++; else { const x = order[i]; order[i] = order[j]; order[j--] = x }
    // All of them in one spot: half to each side.
    const cut = i === from || i === to ? (from + to) >> 1 : i
    make(from, cut); at[me] = make(cut, to); n[me] = 0; return me
  }
  if (total) make(0, total)
  const tri = new Float32Array(total * 9), of = new Uint32Array(total); order.forEach((t, i) => { tri.set(raw.subarray(t * 9, t * 9 + 9), i * 9); of[i] = own[t] })
  return { pieces, tri, of, origin: origin ?? [0, 0, 0], box: Float32Array.from(box), at: Uint32Array.from(at), n: Uint32Array.from(n) }
}

const stack = new Uint32Array(256)
/** The first thing that a ray meets between two distances. `d`: one metre long. `skip`: pieces it goes through. */
export function firstHit(s: Solid, from: ArrayLike<number>, d: ArrayLike<number>, near = 0.02, far = Infinity, skip?: (piece: number) => boolean): { piece: number; metres: number } | null {
  if (!s.at.length) return null
  const o = [from[0] - s.origin[0], from[1] - s.origin[1], from[2] - s.origin[2]], T = s.tri; let best = far, piece = -1, top = 0; stack[top++] = 0
  while (top) {
    const b = stack[--top]; let lo = near, hi = best
    for (let a = 0; a < 3; a++) {
      const v = 1 / d[a], p = (s.box[b * 6 + a] - o[a]) * v, q = (s.box[b * 6 + 3 + a] - o[a]) * v
      // Along a face of the box there is no number, and it is inside.
      if (p !== p || q !== q) continue
      if (p < q) { if (p > lo) lo = p; if (q < hi) hi = q } else { if (q > lo) lo = q; if (p < hi) hi = p }
    }
    if (lo > hi * (1 + 1e-6) + 1e-6) continue
    if (!s.n[b]) { stack[top++] = s.at[b]; stack[top++] = b + 1; continue }
    for (let i = s.at[b], e = i + s.n[b]; i < e; i++) {
      const k = i * 9, ax = T[k], ay = T[k + 1], az = T[k + 2], ux = T[k + 3] - ax, uy = T[k + 4] - ay, uz = T[k + 5] - az, vx = T[k + 6] - ax, vy = T[k + 7] - ay, vz = T[k + 8] - az
      const px = d[1] * vz - d[2] * vy, py = d[2] * vx - d[0] * vz, pz = d[0] * vy - d[1] * vx, det = ux * px + uy * py + uz * pz; if (det > -1e-12 && det < 1e-12) continue
      const wx = o[0] - ax, wy = o[1] - ay, wz = o[2] - az, u = (wx * px + wy * py + wz * pz) / det; if (u < -1e-6 || u > 1 + 1e-6) continue
      const qx = wy * uz - wz * uy, qy = wz * ux - wx * uz, qz = wx * uy - wy * ux, v = (d[0] * qx + d[1] * qy + d[2] * qz) / det; if (v < -1e-6 || u + v > 1 + 1e-6) continue
      const t = (vx * qx + vy * qy + vz * qz) / det; if (t > near && t < best && !skip?.(s.of[i])) { best = t; piece = s.of[i] }
    }
  }
  return piece < 0 ? null : { piece, metres: best }
}

/** The photo as it is, and moved by what it may be off: as its pairs let it, or else to each side and turned each way on its own, that is more than it can be. */
export function poses(c: PhotoCamera): Pose[] {
  const l = slack(c); if (l.length) return [c, ...l]
  const { right, up, ahead } = axesOf(c), moved = (v: P3, k: number): Pose => ({ ...c, eye: [0, 1, 2].map((i) => c.eye[i] + v[i] * k * c.metres) as P3 })
  return [c, ...[right, up, ahead].flatMap((v) => [moved(v, 1), moved(v, -1)]), { ...c, look: c.look + c.degrees }, { ...c, look: c.look - c.degrees }, { ...c, tilt: c.tilt + c.degrees }, { ...c, tilt: c.tilt - c.degrees }]
}

/** What the photo meets with its camera moved by what it may be off. A wall that is behind the camera is not in the photo: moved back past it, that one would be in front of everything. */
function hitFrom(s: Solid, c: Pose, p: Pose, d: P3, near = 0.02, far = Infinity): ReturnType<typeof firstHit> {
  const { ahead } = axesOf(c)
  for (let k = 0; k < 4; k++) {
    const h = firstHit(s, p.eye, d, near, far); if (!h || p === c) return h
    if ([0, 1, 2].reduce((n, i) => n + (p.eye[i] + d[i] * h.metres - c.eye[i]) * ahead[i], 0) > 0) return h
    near = h.metres + 0.001
  }
  return null
}

export interface Pressed { piece: Piece; metres: number; /** Where on it. */ at: P3; /** What else it could be, with the photo moved by what it may be off: the likeliest first. Empty, and not `gap`: it is that one. */ or: Piece[]; /** It could be nothing of the model too. */ gap: boolean; /** It is glass: what is seen through it. */ behind: Piece | null }
/** What is where a photo is pressed. Null: nothing of the model. */
export function pressed(s: Solid, c: PhotoCamera, u: number, v: number): Pressed | null {
  const d = rayOf(c, u, v), hit = firstHit(s, c.eye, d); if (!hit) return null
  const times = new Map<number, number>(); let gap = false; for (const p of poses(c).slice(1)) { const h = hitFrom(s, c, p, rayOf(p, u, v)); if (!h) gap = true; else if (h.piece !== hit.piece) times.set(h.piece, (times.get(h.piece) ?? 0) + 1) }
  const glass = GLASS.test(s.pieces[hit.piece].c), through = glass ? firstHit(s, c.eye, d, hit.metres, Infinity, (i) => i === hit.piece || GLASS.test(s.pieces[i].c)) : null
  return { piece: s.pieces[hit.piece], metres: hit.metres, at: [0, 1, 2].map((i) => c.eye[i] + d[i] * hit.metres) as P3, or: [...times].sort((a, b) => b[1] - a[1]).map(([i]) => s.pieces[i]), gap, behind: through && s.pieces[through.piece] }
}

/** Rays across a photo; down it, as its shape asks. */
const ACROSS = 48
/** Rays that have to meet a piece to say that the photo has it. */
const ENOUGH = 4
function met(s: Solid, p: Pose, own: Pose = p): Map<number, { n: number; metres: number }> {
  const out = new Map<number, { n: number; metres: number }>(), down = Math.max(8, Math.round(ACROSS / p.shape)), glass = (i: number): boolean => GLASS.test(s.pieces[i].c)
  const add = (i: number, metres: number): void => { const h = out.get(i); if (h) { h.n++; if (metres < h.metres) h.metres = metres } else out.set(i, { n: 1, metres }) }
  for (let y = 0; y < down; y++) for (let x = 0; x < ACROSS; x++) {
    const d = rayOf(p, (x + 0.5) / ACROSS, (y + 0.5) / down); let near = 0.02
    // Through the glass, and each pane is seen too.
    for (let k = 0; k < 6; k++) { const h = hitFrom(s, own, p, d, near, FAR_M); if (!h) break; add(h.piece, h.metres); if (!glass(h.piece)) break; near = h.metres + 0.001 }
  }
  for (const [i, h] of out) if (h.n < ENOUGH) out.delete(i)
  return out
}
/** Of each piece in sight, whether it is still in it with the photo moved by what it may be off, and the metres to it. By version and GlobalId. */
export function sightIn(s: Solid, c: PhotoCamera): Array<{ d: string; g: string; sight: Extract<Sight, 'seen' | 'towards'>; metres: number }> {
  const own = met(s, c), sure = new Set(own.keys())
  for (const p of poses(c).slice(1)) { if (!sure.size) break; const l = met(s, p, c); for (const i of sure) if (!l.has(i)) sure.delete(i) }
  return [...own].flatMap(([i, h]) => { const { g, d } = s.pieces[i]; return g ? [{ d, g, sight: sure.has(i) ? 'seen' as const : 'towards' as const, metres: h.metres }] : [] })
}

/** Three faces that turn at least this much one from another make a corner; the points of an arc do not. */
const CORNER = 0.35
/** Two corners of the picture as near as this part of the reach cannot be told apart, and it matters when they are this far apart in the building. */
const ALIKE = 0.3, ALIKE_M = 0.08
export interface Corner extends CameraPair { d: string; /** There is another one on top of it, that is not the same: it has to be looked at from nearer. */ two?: true }
type Turned = readonly P3[]
const isCorner = (f: Turned): boolean => f.some((a, i) => f.some((b, j) => j > i && f.some((c, k) => k > j && Math.abs(a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) > CORNER)))
/** Which way a triangle looks. Null: it has no area. */
const facing = (T: Float32Array, k: number): P3 | null => { const a = [T[k + 3] - T[k], T[k + 4] - T[k + 1], T[k + 5] - T[k + 2]], b = [T[k + 6] - T[k], T[k + 7] - T[k + 1], T[k + 8] - T[k + 2]], n: P3 = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], l = Math.hypot(...n); return l > 1e-10 ? [n[0] / l, n[1] / l, n[2] / l] : null }

/** Points of the triangles that are looked at in one view: in a big model, the nearest ones. */
const LOOKED = 120_000, AWAY_M = 300
/** Some corners that are seen in a view, the nearest first and apart from each other: for who does not know which can be pressed. `apart`: across and down, from 0 to 1 of the view. */
export function cornersIn(s: Solid, view: Pose, apart: readonly [number, number], most = 40): Array<{ u: number; v: number }> {
  const { right, up, ahead } = axesOf(view), wide = Math.tan((view.field * Math.PI) / 360), tall = wide / view.shape, o = [0, 1, 2].map((i) => view.eye[i] - s.origin[i]), T = s.tri
  const at = (i: number): [number, number, number] | null => { const x = T[i] - o[0], y = T[i + 1] - o[1], z = T[i + 2] - o[2], far = x * ahead[0] + y * ahead[1] + z * ahead[2]; if (far < 0.05 || far > AWAY_M) return null; const u = 0.5 + (x * right[0] + y * right[1] + z * right[2]) / far / wide / 2, v = 0.5 - (x * up[0] + y * up[1] + z * up[2]) / far / tall / 2; return u > 0.02 && u < 0.98 && v > 0.02 && v < 0.98 ? [u, v, far] : null }
  // How many there are at each distance, in half metres: past the ones that fit nothing is looked at.
  const many = new Uint32Array(AWAY_M * 2 + 1); let reach = AWAY_M, n = 0
  for (let i = 0; i < T.length; i += 3) { const p = at(i); if (p) many[Math.floor(p[2] * 2)]++ }
  for (let i = 0; i < many.length; i++) { n += many[i]; if (n > LOOKED) { reach = Math.max(1, i) / 2; break } }
  const seen = new Map<string, { k: number; u: number; v: number; far: number; faces: P3[] }>()
  for (let i = 0; i < T.length; i += 3) {
    const p = at(i); if (!p || p[2] > reach) continue
    const t = Math.floor(i / 9), key = `${s.of[t]}|${Math.round(T[i] * 1000)}|${Math.round(T[i + 1] * 1000)}|${Math.round(T[i + 2] * 1000)}`, c = seen.get(key) ?? { k: i, u: p[0], v: p[1], far: p[2], faces: [] }, f = facing(T, t * 9)
    seen.set(key, c); if (f && c.faces.length < 24) c.faces.push(f)
  }
  const out: Array<{ u: number; v: number }> = []; let rays = 0
  const all = [...seen.values()].sort((a, b) => a.far - b.far), inSight = (c: { k: number }): boolean => { const d = [0, 1, 2].map((i) => T[c.k + i] - o[i]), l = Math.hypot(...d); rays++; return !firstHit(s, view.eye, d.map((x) => x / l), 0.02, l - 0.02, (i) => GLASS.test(s.pieces[i].c)) }
  for (const c of all) {
    if (out.length >= most || rays > 600) break
    if (out.some((x) => ((x.u - c.u) / apart[0]) ** 2 + ((x.v - c.v) / apart[1]) ** 2 < 1) || !isCorner(c.faces)) continue
    if (!inSight(c)) continue
    // Two together that are not the same one are not taken when they are pressed: neither is shown.
    if (!all.some((x) => x !== c && ((x.u - c.u) / apart[0]) ** 2 + ((x.v - c.v) / apart[1]) ** 2 < ALIKE ** 2 && Math.hypot(...[0, 1, 2].map((i) => T[x.k + i] - T[c.k + i])) > ALIKE_M && isCorner(x.faces) && inSight(x))) out.push({ u: c.u, v: c.v })
  }
  return out
}

/** The corner of something that is nearest to a point of a view of the model, and that is seen from it. `reach`: how far it may be, across and down, from 0 to 1 of the view. */
export function cornerNear(s: Solid, view: Pose, u: number, v: number, reach: readonly [number, number]): Corner | null {
  const { right, up, ahead } = axesOf(view), wide = Math.tan((view.field * Math.PI) / 360), tall = wide / view.shape, o = [0, 1, 2].map((i) => view.eye[i] - s.origin[i]), T = s.tri, near = new Map<string, { k: number; far: number; off: number; u: number; v: number; faces: P3[] }>()
  for (let i = 0; i < T.length; i += 3) {
    const x = T[i] - o[0], y = T[i + 1] - o[1], z = T[i + 2] - o[2], far = x * ahead[0] + y * ahead[1] + z * ahead[2]; if (far < 0.05) continue
    const pu = 0.5 + (x * right[0] + y * right[1] + z * right[2]) / far / wide / 2, du = (pu - u) / reach[0]; if (du > 1 || du < -1) continue
    const pv = 0.5 - (x * up[0] + y * up[1] + z * up[2]) / far / tall / 2, dv = (pv - v) / reach[1], off = du * du + dv * dv; if (off > 1) continue
    const t = Math.floor(i / 9), k = t * 9, key = `${s.of[t]}|${Math.round(T[i] * 1000)}|${Math.round(T[i + 1] * 1000)}|${Math.round(T[i + 2] * 1000)}`, n = facing(T, k), c = near.get(key) ?? { k: i, far, off, u: pu, v: pv, faces: [] }
    near.set(key, c); if (n && c.faces.length < 24) c.faces.push(n)
  }
  let got: (Corner & { off: number }) | null = null
  for (const c of [...near.values()].sort((a, b) => a.off - b.off)) {
    // They are looked at from near to far: the rest is too far to be mistaken for it.
    if (got && Math.sqrt(c.off) > Math.sqrt(got.off) + 2 * ALIKE) break
    if ((got && Math.hypot((c.u - got.u) / reach[0], (c.v - got.v) / reach[1]) > ALIKE) || !isCorner(c.faces)) continue
    const at: P3 = [T[c.k] + s.origin[0], T[c.k + 1] + s.origin[1], T[c.k + 2] + s.origin[2]], d = at.map((x, i) => x - view.eye[i]), l = Math.hypot(...d)
    // Something before it hides it. Through a glass it is seen.
    if (firstHit(s, view.eye, d.map((x) => x / l), 0.02, l - 0.02, (i) => GLASS.test(s.pieces[i].c))) continue
    if (got) { if (Math.hypot(...at.map((x, i) => x - got!.at[i])) > ALIKE_M) { got.two = true; break } continue }
    const p = s.pieces[s.of[Math.floor(c.k / 9)]]; got = { u: c.u, v: c.v, at, ...(p.g ? { g: p.g } : {}), d: p.d, off: c.off }
  }
  if (!got) return null
  const { off: _, ...corner } = got; return corner
}

/** A corner nearer than this to where it was is the same one: what goes through the 3D comes back with its last figures changed. */
const SAME_M = 0.02
/** The pairs whose corner is not there in these models, and how far it went; null when its piece is not there at all. */
export function moved(s: Solid, pairs: readonly CameraPair[]): Array<{ i: number; by: number | null }> {
  return pairs.flatMap((q, i) => {
    const e = q.g ? s.pieces.flatMap((p, k) => (p.g === q.g ? [k] : [])) : [], mine = new Set(e); if (q.g && !e.length) return [{ i, by: null }]
    let best = Infinity; const x = q.at[0] - s.origin[0], y = q.at[1] - s.origin[1], z = q.at[2] - s.origin[2]
    for (let t = 0; t < s.of.length && best > 1e-6; t++) { if (e.length && !mine.has(s.of[t])) continue; for (let v = t * 9; v < t * 9 + 9; v += 3) { const m = (s.tri[v] - x) ** 2 + (s.tri[v + 1] - y) ** 2 + (s.tri[v + 2] - z) ** 2; if (m < best) best = m } }
    const by = Math.sqrt(best); return by > SAME_M ? [{ i, by: Number.isFinite(by) ? by : null }] : []
  })
}
